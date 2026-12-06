import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  FastForward,
  Pause,
  Play,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { DEFENSIVE_PLAYBOOK, OFFENSIVE_PLAYBOOK } from '../data/playbook';
import {
  DefensivePlay,
  Difficulty,
  GameResultPayload,
  LiveGameBoxEntry,
  OffensivePlay,
  Player,
  QuarterLength,
  SavedLiveGameState,
  ScheduledGame,
  Team,
} from '../types/nfl';
import { audioEngine } from '../utils/audioEngine';
import { getTeamRoster } from '../utils/franchiseEngine';

interface LiveGameCanvasProps {
  game: ScheduledGame;
  homeTeam: Team;
  awayTeam: Team;
  userTeamId: string;
  allPlayers: Player[];
  initialDifficulty: Difficulty;
  savedState?: SavedLiveGameState | null;
  initialResumePrompt?: boolean;
  onSaveLiveState?: (snapshot: SavedLiveGameState) => void;
  onDiscardSavedState?: () => void;
  onDifficultyChange: (d: Difficulty) => void;
  onGameComplete: (result: GameResultPayload) => void;
  onExitGame: () => void;
}

type Phase =
  | 'PRE_GAME'
  | 'PLAY_CALL'
  | 'PRE_SNAP'
  | 'LIVE_PLAY'
  | 'PLAY_RESULT'
  | 'PAT_CHOICE'
  | 'KICK_METER'
  | 'HALFTIME'
  | 'GAME_OVER';

type ControlMode = 'PLAYER' | 'COACH';

interface FieldEntity {
  id: string;
  role: string;
  jersey: number;
  name: string;
  playerId: string;
  team: 'off' | 'def';
  x: number; // 0..120 yards (0-10 left endzone, 10-110 field, 110-120 right endzone)
  y: number; // 0..53.3 yards width
  vx: number;
  vy: number;
  spd: number;
  ovr: number;
  routeIndex?: number; // 0..3 for pass targets
  routeKey?: string;
  waypoints?: { x: number; y: number }[];
  waypointIdx?: number;
  hasBall?: boolean;
  isBlocker?: boolean;
  isRusher?: boolean;
  assignedTargetId?: string;
  zonePos?: { x: number; y: number };
}

interface BallState {
  x: number;
  y: number;
  z: number; // height for arc
  inAir: boolean;
  isKick: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  targetEntityId?: string;
  passerId?: string;
  kickGood?: boolean;
}

const FIELD_LEN = 120;
const FIELD_WID = 53.3;

const DIFFICULTY_TUNING: Record<
  Difficulty,
  {
    label: string;
    rushMult: number;
    covTightness: number;
    intChance: number;
    cpuOffBoost: number;
    runPursuitMult: number;
    runBlockHold: number;
    tackleRadius: number;
    carrierBurst: number;
    brokenTackleChance: number;
    dbRunDelay: number;
  }
> = {
  ROOKIE: {
    label: 'Rookie',
    rushMult: 0.75,
    covTightness: 0.72,
    intChance: 0.03,
    cpuOffBoost: 0.85,
    runPursuitMult: 0.62,
    runBlockHold: 0.08,
    tackleRadius: 1.04,
    carrierBurst: 1.15,
    brokenTackleChance: 0.44,
    dbRunDelay: 0.48,
  },
  PRO: {
    label: 'Pro',
    rushMult: 0.90,
    covTightness: 0.88,
    intChance: 0.06,
    cpuOffBoost: 0.96,
    runPursuitMult: 0.78,
    runBlockHold: 0.15,
    tackleRadius: 1.2,
    carrierBurst: 1.07,
    brokenTackleChance: 0.25,
    dbRunDelay: 0.28,
  },
  ALL_PRO: {
    label: 'All-Pro',
    rushMult: 1.05,
    covTightness: 1.02,
    intChance: 0.09,
    cpuOffBoost: 1.06,
    runPursuitMult: 1.04,
    runBlockHold: 0.28,
    tackleRadius: 1.38,
    carrierBurst: 0.98,
    brokenTackleChance: 0.1,
    dbRunDelay: 0.1,
  },
  ALL_MADDEN: {
    label: 'All-Madden',
    rushMult: 1.24,
    covTightness: 1.18,
    intChance: 0.14,
    cpuOffBoost: 1.18,
    runPursuitMult: 1.3,
    runBlockHold: 0.46,
    tackleRadius: 1.56,
    carrierBurst: 0.9,
    brokenTackleChance: 0.03,
    dbRunDelay: 0,
  },
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function formatYardLine(ballOn: number, possAbbr: string, defAbbr: string): string {
  // ballOn is 1..99 where 0=own goal line, 100=opp goal line
  if (ballOn === 50) return '50 YD';
  if (ballOn < 50) return `${possAbbr} ${Math.round(ballOn)}`;
  return `${defAbbr} ${Math.round(100 - ballOn)}`;
}

function mirrorOffensivePlay(play: OffensivePlay): OffensivePlay {
  return {
    ...play,
    flipped: !play.flipped,
    routes: play.routes.map((r) => ({
      ...r,
      waypoints: r.waypoints.map((wp) => ({ dx: wp.dx, dy: -wp.dy })),
    })),
    runLane: play.runLane ? { dx: play.runLane.dx, dy: -play.runLane.dy } : undefined,
  };
}

function mirrorDefensivePlay(play: DefensivePlay): DefensivePlay {
  return {
    ...play,
    flipped: !play.flipped,
  };
}

// Q1 & Q3 (and odd OT): Home defends Left (0..10), Away defends Right (110..120).
// Q2 & Q4 (and even OT): Teams switch sides so both teams attack and defend both end zones.
function getFieldSides(quarter: number): { leftTeam: 'home' | 'away'; rightTeam: 'home' | 'away' } {
  const swapped = quarter % 2 === 0;
  return swapped
    ? { leftTeam: 'away', rightTeam: 'home' }
    : { leftTeam: 'home', rightTeam: 'away' };
}

function getAttackDir(possession: 'home' | 'away', quarter: number): 1 | -1 {
  const { leftTeam } = getFieldSides(quarter);
  return possession === leftTeam ? 1 : -1;
}

function ballOnToFieldX(ballOn: number, dir: 1 | -1): number {
  return dir === 1 ? 10 + ballOn : 110 - ballOn;
}

function fieldXToBallOn(x: number, dir: 1 | -1): number {
  return dir === 1 ? x - 10 : 110 - x;
}

function clampFieldX(x: number): number {
  return Math.max(2, Math.min(118, x));
}

export const LiveGameCanvas: React.FC<LiveGameCanvasProps> = ({
  game,
  homeTeam,
  awayTeam,
  userTeamId,
  allPlayers,
  initialDifficulty,
  savedState,
  initialResumePrompt = false,
  onSaveLiveState,
  onDiscardSavedState,
  onDifficultyChange,
  onGameComplete,
  onExitGame,
}) => {
  const resumeData = savedState && savedState.gameId === game.id ? savedState : null;
  const isUserInGame = homeTeam.id === userTeamId || awayTeam.id === userTeamId;
  const userSide: 'home' | 'away' = awayTeam.id === userTeamId ? 'away' : 'home';

  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [quarterLength, setQuarterLength] = useState<QuarterLength>(resumeData?.quarterLength ?? 3);
  const [controlMode, setControlMode] = useState<ControlMode>(resumeData?.controlMode ?? 'PLAYER');
  const [muted, setMuted] = useState(audioEngine.muted);
  const [showResumePrompt, setShowResumePrompt] = useState<boolean>(Boolean(resumeData && initialResumePrompt));

  const [phase, setPhase] = useState<Phase>(resumeData?.phase ?? 'PRE_GAME');
  const [quarter, setQuarter] = useState<number>(resumeData?.quarter ?? 1); // 5 = OT, 6 = 2OT...
  const [clockSeconds, setClockSeconds] = useState<number>(resumeData?.clockSeconds ?? 3 * 60);
  const [playClock, setPlayClock] = useState<number>(resumeData?.playClock ?? 25);
  const [twoMinWarnedQ2, setTwoMinWarnedQ2] = useState(resumeData?.twoMinWarnedQ2 ?? false);
  const [twoMinWarnedQ4, setTwoMinWarnedQ4] = useState(resumeData?.twoMinWarnedQ4 ?? false);

  const [homeScore, setHomeScore] = useState(resumeData?.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState(resumeData?.awayScore ?? 0);
  const [quarterScores, setQuarterScores] = useState<{ home: number[]; away: number[] }>(
    resumeData?.quarterScores ?? {
      home: [0, 0, 0, 0],
      away: [0, 0, 0, 0],
    }
  );

  const [possession, setPossession] = useState<'home' | 'away'>(resumeData?.possession ?? 'away');
  const [ballOn, setBallOn] = useState<number>(resumeData?.ballOn ?? 25); // 1..99 from possessing team's own goal line
  const [down, setDown] = useState<number>(resumeData?.down ?? 1);
  const [toGo, setToGo] = useState<number>(resumeData?.toGo ?? 10);
  const [homeTimeouts, setHomeTimeouts] = useState<number>(resumeData?.homeTimeouts ?? 3);
  const [awayTimeouts, setAwayTimeouts] = useState<number>(resumeData?.awayTimeouts ?? 3);

  // Overtime NFL state
  const [otFirstTeam, setOtFirstTeam] = useState<'home' | 'away' | null>(resumeData?.otFirstTeam ?? null);
  const [otPossessionsDone, setOtPossessionsDone] = useState<number>(resumeData?.otPossessionsDone ?? 0);

  const defaultOffPlay = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'pass_slants') ?? OFFENSIVE_PLAYBOOK[0];
  const [selectedOffPlay, setSelectedOffPlay] = useState<OffensivePlay>(
    () => OFFENSIVE_PLAYBOOK.find((p) => p.id === resumeData?.selectedOffPlayId) ?? defaultOffPlay
  );
  const [selectedDefPlay, setSelectedDefPlay] = useState<DefensivePlay>(
    () => DEFENSIVE_PLAYBOOK.find((p) => p.id === resumeData?.selectedDefPlayId) ?? DEFENSIVE_PLAYBOOK[0]
  );
  const [playCatFilter, setPlayCatFilter] = useState<'ALL' | 'RUN' | 'SHORT_PASS' | 'DEEP_PASS' | 'SPECIAL_TEAMS'>('ALL');
  const [defCatFilter, setDefCatFilter] = useState<'ALL' | 'ZONE' | 'MAN' | 'BLITZ' | 'GOAL_ST'>('ALL');
  const [playFlipped, setPlayFlipped] = useState<boolean>(false);

  const [bannerText, setBannerText] = useState<string | null>(null);
  const [playLog, setPlayLog] = useState<string[]>(
    resumeData?.playLog?.length
      ? resumeData.playLog
      : [`Welcome to ${homeTeam.stadium.name} in ${homeTeam.city} for ${awayTeam.city} at ${homeTeam.city}!`]
  );
  const [showBoxScore, setShowBoxScore] = useState(false);

  // Kick meter state
  const [kickType, setKickType] = useState<'FG' | 'PAT'>(resumeData?.kickType ?? 'FG');
  const [kickCursor, setKickCursor] = useState(50);
  const kickDirRef = useRef(1);

  // Box score stats tracked per player
  const boxScoreRef = useRef<Record<string, LiveGameBoxEntry>>(resumeData?.boxScore ?? {});

  // Active eligible rosters (excluding suspended players!)
  const homeActive = useMemo(() => getTeamRoster(homeTeam.id, allPlayers, false), [homeTeam.id, allPlayers]);
  const awayActive = useMemo(() => getTeamRoster(awayTeam.id, allPlayers, false), [awayTeam.id, allPlayers]);
  const suspendedInGame = useMemo(
    () =>
      allPlayers.filter(
        (p) => (p.teamId === homeTeam.id || p.teamId === awayTeam.id) && p.suspensionWeeks > 0
      ),
    [allPlayers, homeTeam.id, awayTeam.id]
  );

  // Initialize / merge box score map (preserves resumed stats & includes any newly signed players)
  useEffect(() => {
    const existing = boxScoreRef.current;
    const map: Record<string, LiveGameBoxEntry> = { ...existing };
    [...homeActive, ...awayActive].forEach((p) => {
      if (!map[p.id]) {
        map[p.id] = {
          playerId: p.id,
          name: p.name,
          pos: p.position,
          passYds: 0,
          passTD: 0,
          intThrown: 0,
          rushYds: 0,
          rushTD: 0,
          rec: 0,
          recYds: 0,
          recTD: 0,
          tackles: 0,
          sacks: 0,
          defInt: 0,
        };
      }
    });
    boxScoreRef.current = map;
  }, [homeActive, awayActive]);

  // Canvas & simulation mutable refs for crisp 60fps loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fieldWrapRef = useRef<HTMLDivElement | null>(null);
  const [canvasBox, setCanvasBox] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = fieldWrapRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const aspect = 1080 / 480;
      const nextW = rect.width / rect.height > aspect ? Math.floor(Math.floor(rect.height) * aspect) : Math.floor(rect.width);
      const nextH = rect.width / rect.height > aspect ? Math.floor(rect.height) : Math.floor(nextW / aspect);
      setCanvasBox((prev) => (prev && prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const entitiesRef = useRef<FieldEntity[]>([]);
  const ballRef = useRef<BallState>({
    x: 35,
    y: FIELD_WID / 2,
    z: 0,
    inAir: false,
    isKick: false,
    startX: 35,
    startY: FIELD_WID / 2,
    targetX: 35,
    targetY: FIELD_WID / 2,
    progress: 0,
    duration: 0.6,
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const playStartBallOnRef = useRef<number>(25);
  const playDirRef = useRef<1 | -1>(getAttackDir(possession, quarter));
  const playElapsedRef = useRef<number>(0);
  const passThrownRef = useRef<boolean>(false);
  const handoffDoneRef = useRef<boolean>(false);
  const tackleImmunityUntilRef = useRef<number>(0);
  const animFrameRef = useRef<number>(0);
  const dirtyCanvasRef = useRef<boolean>(true);
  const timersRef = useRef<number[]>([]);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  const setPhaseSynced = useCallback((next: Phase | ((prev: Phase) => Phase)) => {
    dirtyCanvasRef.current = true;
    setPhase((prev) => {
      const resolved = typeof next === 'function' ? (next as (p: Phase) => Phase)(prev) : next;
      phaseRef.current = resolved;
      return resolved;
    });
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const offTeam = possession === 'home' ? homeTeam : awayTeam;
  const defTeam = possession === 'home' ? awayTeam : homeTeam;
  const userOnOffense = !isUserInGame ? true : possession === userSide;

  const addLog = useCallback((msg: string) => {
    setPlayLog((prev) => [msg, ...prev].slice(0, 35));
  }, []);

  const flashBanner = useCallback((text: string, duration = 1800) => {
    setBannerText(text);
    setTimeout(() => {
      setBannerText((cur) => (cur === text ? null : cur));
    }, duration);
  }, []);

  const addPoints = useCallback(
    (side: 'home' | 'away', pts: number, qtr: number) => {
      if (side === 'home') {
        setHomeScore((s) => s + pts);
      } else {
        setAwayScore((s) => s + pts);
      }
      setQuarterScores((prev) => {
        const idx = qtr - 1;
        const h = [...prev.home];
        const a = [...prev.away];
        while (h.length <= idx) h.push(0);
        while (a.length <= idx) a.push(0);
        if (side === 'home') h[idx] += pts;
        else a[idx] += pts;
        return { home: h, away: a };
      });
    },
    []
  );

  // Pick starters by position from active roster
  const pickOffStarters = useCallback((roster: Player[]) => {
    const byPos = (pos: string, fallbackPos?: string) =>
      roster.filter((p) => p.position === pos || (fallbackPos && p.position === fallbackPos));
    const qb = byPos('QB')[0] ?? roster[0];
    const rb =
      byPos('RB')[0] ??
      roster.find((p) => p.position !== 'QB' && p.position !== 'K' && p.position !== 'P') ??
      roster[1];
    const wrs = byPos('WR');
    const wr1 = wrs[0] ?? roster[2];
    const wr2 = wrs[1] ?? wrs[0] ?? roster[3];
    const te = byPos('TE')[0] ?? wrs[2] ?? roster[4];
    const ols = byPos('OL');
    const k = byPos('K')[0] ?? roster[roster.length - 1];
    return { qb, rb, wr1, wr2, te, ols, k };
  }, []);

  const pickDefStarters = useCallback((roster: Player[]) => {
    const dls = roster.filter((p) => p.position === 'DL');
    const lbs = roster.filter((p) => p.position === 'LB');
    const cbs = roster.filter((p) => p.position === 'CB');
    const ss = roster.filter((p) => p.position === 'S');
    return { dls, lbs, cbs, ss, fallback: roster };
  }, []);

  // Build 11v11 entities on the field at current ballOn facing opponent's end zone
  const setupFormation = useCallback(
    (
      offPlay: OffensivePlay,
      defPlay: DefensivePlay,
      currentBallOn: number,
      overrides?: { possession?: 'home' | 'away'; quarter?: number }
    ) => {
      const effPoss = overrides?.possession ?? possession;
      const effQuarter = overrides?.quarter ?? quarter;
      const dir = getAttackDir(effPoss, effQuarter);
      playDirRef.current = dir;
      const losX = ballOnToFieldX(currentBallOn, dir);
      const offRoster = effPoss === 'home' ? homeActive : awayActive;
      const defRoster = effPoss === 'home' ? awayActive : homeActive;

      const off = pickOffStarters(offRoster);
      const def = pickDefStarters(defRoster);
      const midY = FIELD_WID / 2;

      const entities: FieldEntity[] = [];

      // 5 Offensive Linemen
      [-4, -2, 0, 2, 4].forEach((dy, idx) => {
        const ol = off.ols[idx % Math.max(1, off.ols.length)] ?? offRoster[idx % offRoster.length];
        entities.push({
          id: `ol_${idx}`,
          role: 'OL',
          jersey: ol?.jersey ?? 70 + idx,
          name: ol?.name ?? 'OL',
          playerId: ol?.id ?? `ol_${idx}`,
          team: 'off',
          x: losX - 1.1 * dir,
          y: midY + dy,
          vx: 0,
          vy: 0,
          spd: 5.2,
          ovr: ol?.ovr ?? 78,
          isBlocker: true,
        });
      });

      // QB (Shotgun or Under Center)
      const isShotgun = offPlay.formation.includes('Shotgun') || offPlay.category === 'DEEP_PASS';
      const qbX = losX - (isShotgun ? 5.2 : 2.1) * dir;
      entities.push({
        id: 'qb',
        role: 'QB',
        jersey: off.qb?.jersey ?? 12,
        name: off.qb?.name ?? 'QB',
        playerId: off.qb?.id ?? 'qb',
        team: 'off',
        x: qbX,
        y: midY,
        vx: 0,
        vy: 0,
        spd: 5.5 + ((off.qb?.spd ?? 75) - 65) * 0.08,
        ovr: off.qb?.ovr ?? 82,
        hasBall: true,
      });

      const offDir = (offPlay.flipped ? -1 : 1) * dir;
      const defDir = (defPlay.flipped ? -1 : 1) * dir;

      // Skill targets: index 0=WR1, 1=WR2, 2=TE, 3=RB (mirrored cleanly when offPlay.flipped is true)
      const skillSpecs = [
        { id: 'wr1', role: 'WR', player: off.wr1, x: losX - 1.2 * dir, y: midY - 16 * offDir, idx: 0 },
        { id: 'wr2', role: 'WR', player: off.wr2, x: losX - 1.4 * dir, y: midY + 16 * offDir, idx: 1 },
        { id: 'te', role: 'TE', player: off.te, x: losX - 1.5 * dir, y: midY + 6.5 * offDir, idx: 2 },
        {
          id: 'rb',
          role: 'RB',
          player: off.rb,
          x: isShotgun ? qbX : losX - 6.5 * dir,
          y: isShotgun ? midY - 2.6 * offDir : midY,
          idx: 3,
        },
      ];

      skillSpecs.forEach((sp) => {
        const route = offPlay.routes.find((r) => r.targetIndex === sp.idx);
        const wps = route
          ? route.waypoints.map((w) => ({
              x: clampFieldX(sp.x + w.dx * dir),
              y: Math.max(2, Math.min(FIELD_WID - 2, sp.y + w.dy * dir)),
            }))
          : undefined;
        entities.push({
          id: sp.id,
          role: sp.role,
          jersey: sp.player?.jersey ?? 80,
          name: sp.player?.name ?? sp.role,
          playerId: sp.player?.id ?? sp.id,
          team: 'off',
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          spd: 6.2 + ((sp.player?.spd ?? 85) - 70) * 0.09,
          ovr: sp.player?.ovr ?? 80,
          routeIndex: sp.idx,
          routeKey: route?.key,
          waypoints: wps,
          waypointIdx: 0,
        });
      });

      // Slot WR / FB (11th offensive player)
      const wr3 = offRoster.find((p) => p.position === 'WR' && p.id !== off.wr1?.id && p.id !== off.wr2?.id) ?? off.wr2;
      entities.push({
        id: 'wr3',
        role: 'WR',
        jersey: wr3?.jersey ?? 19,
        name: wr3?.name ?? 'WR3',
        playerId: wr3?.id ?? 'wr3',
        team: 'off',
        x: losX - 2.2 * dir,
        y: midY - 10 * offDir,
        vx: 0,
        vy: 0,
        spd: 7.4,
        ovr: wr3?.ovr ?? 78,
        waypoints: [{ x: clampFieldX(losX + 14 * dir), y: midY - 6 * offDir }],
        waypointIdx: 0,
      });

      // 11 Defensive Players aligned according to DefensivePlay
      const getDefPlayer = (list: Player[], idx: number) =>
        list[idx % Math.max(1, list.length)] ?? def.fallback[idx % def.fallback.length];

      // 4 D-Line
      [-4.2, -1.5, 1.5, 4.2].forEach((dy, idx) => {
        const dp = getDefPlayer(def.dls, idx);
        entities.push({
          id: `dl_${idx}`,
          role: 'DL',
          jersey: dp?.jersey ?? 90 + idx,
          name: dp?.name ?? 'DL',
          playerId: dp?.id ?? `dl_${idx}`,
          team: 'def',
          x: clampFieldX(losX + 1.2 * dir),
          y: midY + dy,
          vx: 0,
          vy: 0,
          spd: 5.7 + ((dp?.spd ?? 75) - 70) * 0.07,
          ovr: dp?.ovr ?? 80,
          isRusher: true,
        });
      });

      // 3 Linebackers
      const isManCoverage =
        defPlay.idType === 'MAN_BLITZ' || defPlay.idType === 'COVER_1' || defPlay.idType === 'ZERO_BLITZ';
      [-5.5, 0, 5.5].forEach((dy, idx) => {
        const lb = getDefPlayer(def.lbs, idx);
        const blitz =
          (defPlay.idType === 'MAN_BLITZ' && idx !== 1) ||
          (defPlay.idType === 'ZERO_BLITZ') ||
          (defPlay.idType === 'ZONE_BLITZ' && idx === 0);
        const lbZoneX =
          defPlay.idType === 'TAMPA_2' && idx === 1
            ? clampFieldX(losX + 16 * dir)
            : defPlay.idType === 'PREVENT'
              ? clampFieldX(losX + 12 * dir)
              : clampFieldX(losX + 8 * dir);
        entities.push({
          id: `lb_${idx}`,
          role: 'LB',
          jersey: lb?.jersey ?? 50 + idx,
          name: lb?.name ?? 'LB',
          playerId: lb?.id ?? `lb_${idx}`,
          team: 'def',
          x: clampFieldX(losX + (defPlay.idType === 'GOAL_LINE' ? 3.2 : defPlay.idType === 'PREVENT' ? 7.5 : 4.8) * dir),
          y: midY + dy * defDir,
          vx: 0,
          vy: 0,
          spd: 6.4 + ((lb?.spd ?? 82) - 72) * 0.08,
          ovr: lb?.ovr ?? 80,
          isRusher: blitz,
          assignedTargetId:
            !blitz && isManCoverage
              ? idx === 0
                ? 'rb'
                : idx === 2
                  ? 'te'
                  : undefined
              : idx === 0
                ? 'rb'
                : idx === 2
                  ? 'te'
                  : undefined,
          zonePos: { x: lbZoneX, y: midY + dy * 1.3 * defDir },
        });
      });

      // 2 Cornerbacks + 2 Safeties
      const cb1 = getDefPlayer(def.cbs, 0);
      const cb2 = getDefPlayer(def.cbs, 1);
      const s1 = getDefPlayer(def.ss, 0);
      const s2 = getDefPlayer(def.ss, 1);

      const cushion =
        defPlay.idType === 'PREVENT'
          ? 12.5
          : defPlay.idType === 'COVER_4' || defPlay.idType === 'COVER_6'
            ? 8.5
            : isManCoverage
              ? 2.5
              : 5.0;
      const cbDeepX =
        defPlay.idType === 'PREVENT'
          ? clampFieldX(losX + 24 * dir)
          : defPlay.idType === 'COVER_4'
            ? clampFieldX(losX + 18 * dir)
            : defPlay.idType === 'COVER_6'
              ? clampFieldX(losX + 17 * dir)
              : clampFieldX(losX + 11 * dir);

      entities.push(
        {
          id: 'cb1',
          role: 'CB',
          jersey: cb1?.jersey ?? 21,
          name: cb1?.name ?? 'CB1',
          playerId: cb1?.id ?? 'cb1',
          team: 'def',
          x: clampFieldX(losX + cushion * dir),
          y: midY - 16 * defDir,
          vx: 0,
          vy: 0,
          spd: 7.4 + ((cb1?.spd ?? 90) - 80) * 0.09,
          ovr: cb1?.ovr ?? 83,
          assignedTargetId: isManCoverage ? 'wr1' : undefined,
          zonePos: { x: cbDeepX, y: midY - 16 * defDir },
        },
        {
          id: 'cb2',
          role: 'CB',
          jersey: cb2?.jersey ?? 24,
          name: cb2?.name ?? 'CB2',
          playerId: cb2?.id ?? 'cb2',
          team: 'def',
          x: clampFieldX(losX + cushion * dir),
          y: midY + 16 * defDir,
          vx: 0,
          vy: 0,
          spd: 7.4 + ((cb2?.spd ?? 90) - 80) * 0.09,
          ovr: cb2?.ovr ?? 82,
          assignedTargetId: isManCoverage ? 'wr2' : undefined,
          zonePos: {
            x: defPlay.idType === 'COVER_6' ? clampFieldX(losX + 10 * dir) : cbDeepX,
            y: midY + 16 * defDir,
          },
        },
        {
          id: 's1',
          role: 'S',
          jersey: s1?.jersey ?? 20,
          name: s1?.name ?? 'FS',
          playerId: s1?.id ?? 's1',
          team: 'def',
          x: clampFieldX(losX + (defPlay.idType === 'GOAL_LINE' ? 6 : defPlay.idType === 'PREVENT' ? 19 : 13) * dir),
          y: defPlay.idType === 'COVER_1' ? midY : midY - 8 * defDir,
          vx: 0,
          vy: 0,
          spd: 7.2 + ((s1?.spd ?? 88) - 80) * 0.08,
          ovr: s1?.ovr ?? 83,
          isRusher: defPlay.idType === 'ZERO_BLITZ',
          zonePos: {
            x: clampFieldX(losX + (defPlay.idType === 'PREVENT' ? 27 : 20) * dir),
            y: defPlay.idType === 'COVER_1' ? midY : midY - 10 * defDir,
          },
        },
        {
          id: 's2',
          role: 'S',
          jersey: s2?.jersey ?? 32,
          name: s2?.name ?? 'SS',
          playerId: s2?.id ?? 's2',
          team: 'def',
          x: clampFieldX(
            losX +
              (defPlay.idType === 'GOAL_LINE'
                ? 6
                : defPlay.idType === 'COVER_1' || defPlay.idType === 'ZERO_BLITZ'
                  ? 7.5
                  : defPlay.idType === 'PREVENT'
                    ? 18
                    : 12) *
                dir
          ),
          y: midY + 8 * defDir,
          vx: 0,
          vy: 0,
          spd: 7.1 + ((s2?.spd ?? 87) - 80) * 0.08,
          ovr: s2?.ovr ?? 82,
          isRusher: defPlay.idType === 'ZERO_BLITZ',
          assignedTargetId: defPlay.idType === 'COVER_1' ? 'te' : undefined,
          zonePos: {
            x: clampFieldX(losX + (defPlay.idType === 'PREVENT' ? 26 : 18) * dir),
            y: midY + 10 * defDir,
          },
        }
      );

      entitiesRef.current = entities;
      ballRef.current = {
        x: qbX,
        y: midY,
        z: 0,
        inAir: false,
        isKick: false,
        startX: qbX,
        startY: midY,
        targetX: qbX,
        targetY: midY,
        progress: 0,
        duration: 0.5,
      };
      passThrownRef.current = false;
      handoffDoneRef.current = false;
      tackleImmunityUntilRef.current = 0;
      playStartBallOnRef.current = currentBallOn;
      playElapsedRef.current = 0;
      dirtyCanvasRef.current = true;
    },
    [possession, quarter, homeActive, awayActive, pickOffStarters, pickDefStarters]
  );

  // Switch possession & flip field spot
  const flipPossession = useCallback(
    (newSpotFromNewPossOwnGoal: number) => {
      const clamped = Math.max(1, Math.min(99, Math.round(newSpotFromNewPossOwnGoal)));
      setPossession((prev) => (prev === 'home' ? 'away' : 'home'));
      setBallOn(clamped);
      setDown(1);
      setToGo(Math.min(10, 100 - clamped));
    },
    []
  );

  // Conclude game helper
  const finishMatch = useCallback(
    (finalHome: number, finalAway: number, qScores: { home: number[]; away: number[] }, wasOt: boolean) => {
      clearAllTimers();
      phaseRef.current = 'GAME_OVER';
      setPhaseSynced('GAME_OVER');
      audioEngine.playWhistle(false);

      // Determine Game MVP
      const entries = Object.values(boxScoreRef.current);
      let best = entries[0];
      let bestScore = -1;
      for (const e of entries) {
        const sc = e.passYds * 0.05 + e.passTD * 6 + e.rushYds * 0.1 + e.rushTD * 6 + e.recYds * 0.1 + e.recTD * 6 + e.defInt * 8 + e.sacks * 4;
        if (sc > bestScore) {
          bestScore = sc;
          best = e;
        }
      }
      const mvpName = best ? best.name : homeActive[0]?.name ?? 'Team MVP';
      const mvpLine = best
        ? best.passYds > 0
          ? `${best.passYds} PASS YDS, ${best.passTD} TD`
          : best.rushYds > best.recYds
            ? `${best.rushYds} RUSH YDS, ${best.rushTD} TD`
            : `${best.rec} REC, ${best.recYds} YDS`
        : 'Championship Performance';

      onGameComplete({
        gameId: game.id,
        homeScore: finalHome,
        awayScore: finalAway,
        quarterScores: qScores,
        overtime: wasOt,
        boxScore: boxScoreRef.current,
        mvpName,
        mvpLine,
      });
    },
    [clearAllTimers, game.id, homeActive, onGameComplete, setPhaseSynced]
  );

  // Advance quarter / handle OT transitions cleanly
  const advanceClockAndQuarter = useCallback(
    (secondsUsed: number, curHome: number, curAway: number, curQScores: { home: number[]; away: number[] }) => {
      const nextClock = Math.max(0, clockSeconds - secondsUsed);

      // Two-Minute Warning check in Q2 and Q4
      if (quarterLength >= 3) {
        const warnThreshold = quarterLength === 15 ? 120 : 60;
        if (quarter === 2 && !twoMinWarnedQ2 && clockSeconds > warnThreshold && nextClock <= warnThreshold) {
          setTwoMinWarnedQ2(true);
          setClockSeconds(warnThreshold);
          flashBanner('TWO-MINUTE WARNING', 2000);
          addLog('Official Timeout: Two-Minute Warning in the 2nd Quarter.');
          audioEngine.playWhistle(true);
          return;
        }
        if (quarter === 4 && !twoMinWarnedQ4 && clockSeconds > warnThreshold && nextClock <= warnThreshold) {
          setTwoMinWarnedQ4(true);
          setClockSeconds(warnThreshold);
          flashBanner('TWO-MINUTE WARNING', 2000);
          addLog('Official Timeout: Two-Minute Warning in the 4th Quarter.');
          audioEngine.playWhistle(true);
          return;
        }
      }

      if (nextClock > 0) {
        setClockSeconds(nextClock);
        return;
      }

      // End of current quarter
      audioEngine.playWhistle(false);
      if (quarter === 1) {
        setQuarter(2);
        setClockSeconds(quarterLength * 60);
        flashBanner('END OF Q1 · SWITCH SIDES', 1800);
        addLog('End of Q1 — Teams switch end zones.');
      } else if (quarter === 2) {
        setQuarter(3);
        setClockSeconds(quarterLength * 60);
        setHomeTimeouts(3);
        setAwayTimeouts(3);
        setPossession('home');
        setBallOn(25);
        setDown(1);
        setToGo(10);
        setPhaseSynced('HALFTIME');
        addLog('HALFTIME! Second half kickoff goes to the Home team.');
      } else if (quarter === 3) {
        setQuarter(4);
        setClockSeconds(quarterLength * 60);
        flashBanner('Q4 · SWITCH SIDES', 1800);
        addLog('End of Q3 — Teams switch end zones for the 4th Quarter.');
      } else if (quarter === 4) {
        if (curHome !== curAway) {
          finishMatch(curHome, curAway, curQScores, false);
        } else {
          // Enter NFL OVERTIME!
          const firstOtSide: 'home' | 'away' = Math.random() > 0.5 ? 'away' : 'home';
          setQuarter(5);
          setClockSeconds(Math.min(10 * 60, quarterLength * 60));
          setHomeTimeouts(2);
          setAwayTimeouts(2);
          setPossession(firstOtSide);
          setOtFirstTeam(firstOtSide);
          setOtPossessionsDone(0);
          setBallOn(25);
          setDown(1);
          setToGo(10);
          flashBanner('OVERTIME!', 2500);
          addLog(`OVERTIME! ${firstOtSide === 'home' ? homeTeam.abbr : awayTeam.abbr} wins the coin toss and receives.`);
          setPhaseSynced('PLAY_CALL');
        }
      } else {
        // End of an Overtime period (quarter >= 5)
        if (curHome !== curAway) {
          finishMatch(curHome, curAway, curQScores, true);
        } else if (game.isPlayoff) {
          // Playoff OT continues until winner!
          setQuarter((q) => q + 1);
          setClockSeconds(quarterLength * 60);
          flashBanner(`OVERTIME PERIOD ${quarter - 3}`, 2200);
          addLog('Playoff Overtime continues — sudden death!');
        } else {
          // Regular season tie
          flashBanner('FINAL — TIE GAME', 2500);
          addLog('Overtime clock expired. Game ends in an official NFL tie.');
          finishMatch(curHome, curAway, curQScores, true);
        }
      }
    },
    [
      clockSeconds,
      quarter,
      quarterLength,
      twoMinWarnedQ2,
      twoMinWarnedQ4,
      flashBanner,
      addLog,
      finishMatch,
      homeTeam.abbr,
      awayTeam.abbr,
      game.isPlayoff,
    ]
  );

  // Resolve end of play (tackle, incomplete, touchdown, interception)
  const resolvePlayOutcome = useCallback(
    (outcome: {
      type: 'TACKLE' | 'INCOMPLETE' | 'TOUCHDOWN' | 'INTERCEPTION' | 'SAFETY';
      newBallOn: number; // 0..100 from offense perspective
      yardsGained: number;
      description: string;
      passerId?: string;
      receiverId?: string;
      runnerId?: string;
      tacklerId?: string;
      interceptorId?: string;
      isSack?: boolean;
    }) => {
      if (phaseRef.current !== 'LIVE_PLAY') return;
      phaseRef.current = 'PLAY_RESULT';
      dirtyCanvasRef.current = true;

      // Update Box Score
      const box = boxScoreRef.current;
      if (outcome.passerId && box[outcome.passerId]) {
        if (outcome.type === 'INTERCEPTION') box[outcome.passerId].intThrown += 1;
        else if (outcome.type !== 'INCOMPLETE' && !outcome.isSack) {
          box[outcome.passerId].passYds += outcome.yardsGained;
          if (outcome.type === 'TOUCHDOWN') box[outcome.passerId].passTD += 1;
        }
      }
      if (outcome.receiverId && box[outcome.receiverId] && outcome.type !== 'INCOMPLETE' && outcome.type !== 'INTERCEPTION') {
        box[outcome.receiverId].rec += 1;
        box[outcome.receiverId].recYds += outcome.yardsGained;
        if (outcome.type === 'TOUCHDOWN') box[outcome.receiverId].recTD += 1;
      }
      if (outcome.runnerId && box[outcome.runnerId]) {
        box[outcome.runnerId].rushYds += outcome.yardsGained;
        if (outcome.type === 'TOUCHDOWN') box[outcome.runnerId].rushTD += 1;
      }
      if (outcome.tacklerId && box[outcome.tacklerId]) {
        box[outcome.tacklerId].tackles += 1;
        if (outcome.isSack) box[outcome.tacklerId].sacks += 1;
      }
      if (outcome.interceptorId && box[outcome.interceptorId]) {
        box[outcome.interceptorId].defInt += 1;
      }

      addLog(outcome.description);
      setPhaseSynced('PLAY_RESULT');

      const timeBurned = outcome.type === 'INCOMPLETE' ? 6 : 16 + Math.floor(Math.random() * 14);
      let projectedHome = homeScore;
      let projectedAway = awayScore;

      if (outcome.type === 'TOUCHDOWN') {
        audioEngine.playTouchdownHorn();
        flashBanner(`TOUCHDOWN ${offTeam.abbr}!`, 2400);
        if (possession === 'home') projectedHome += 6;
        else projectedAway += 6;
        addPoints(possession, 6, quarter);

        // Check NFL OT walk-off win on TD!
        if (quarter >= 5) {
          if (otPossessionsDone >= 1 && projectedHome !== projectedAway) {
            scheduleTimer(() => {
              finishMatch(projectedHome, projectedAway, quarterScores, true);
            }, 1400);
            return;
          }
        }

        scheduleTimer(() => {
          setPhaseSynced('PAT_CHOICE');
        }, 1200);
        return;
      }

      if (outcome.type === 'SAFETY') {
        audioEngine.playWhistle(false);
        flashBanner(`SAFETY! +2 ${defTeam.abbr}`, 2200);
        const defSide = possession === 'home' ? 'away' : 'home';
        if (defSide === 'home') projectedHome += 2;
        else projectedAway += 2;
        addPoints(defSide, 2, quarter);

        if (quarter >= 5) {
          scheduleTimer(() => finishMatch(projectedHome, projectedAway, quarterScores, true), 1200);
          return;
        }
        flipPossession(35);
        scheduleTimer(() => {
          advanceClockAndQuarter(timeBurned, projectedHome, projectedAway, quarterScores);
          setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' ? p : 'PLAY_CALL'));
        }, 1200);
        return;
      }

      if (outcome.type === 'INTERCEPTION') {
        audioEngine.playTurnoverAlert();
        flashBanner(`INTERCEPTED BY ${defTeam.abbr}!`, 2100);
        const newSpot = 100 - Math.max(5, Math.min(95, outcome.newBallOn));
        if (quarter >= 5) {
          const nextOtDone = otPossessionsDone + 1;
          setOtPossessionsDone(nextOtDone);
          if (nextOtDone >= 2 && projectedHome !== projectedAway) {
            scheduleTimer(() => finishMatch(projectedHome, projectedAway, quarterScores, true), 1200);
            return;
          }
        }
        flipPossession(newSpot);
        scheduleTimer(() => {
          advanceClockAndQuarter(timeBurned, projectedHome, projectedAway, quarterScores);
          setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' ? p : 'PLAY_CALL'));
        }, 1200);
        return;
      }

      // Tackle or Incomplete
      if (outcome.type === 'INCOMPLETE') {
        audioEngine.playWhistle(true);
        flashBanner('INCOMPLETE PASS', 1100);
      } else {
        audioEngine.playTackle();
        audioEngine.playWhistle(true);
      }

      const spot = Math.max(1, Math.min(99, outcome.newBallOn));
      const gained = outcome.type === 'INCOMPLETE' ? 0 : spot - playStartBallOnRef.current;

      if (gained >= toGo) {
        flashBanner('FIRST DOWN!', 1200);
        setBallOn(spot);
        setDown(1);
        setToGo(Math.min(10, 100 - spot));
      } else if (down >= 4) {
        flashBanner('TURNOVER ON DOWNS!', 1600);
        if (quarter >= 5) {
          const nextOtDone = otPossessionsDone + 1;
          setOtPossessionsDone(nextOtDone);
          if (nextOtDone >= 2 && projectedHome !== projectedAway) {
            scheduleTimer(() => finishMatch(projectedHome, projectedAway, quarterScores, true), 1200);
            return;
          }
        }
        flipPossession(100 - spot);
      } else {
        setBallOn(spot);
        setDown((d) => d + 1);
        setToGo((tg) => Math.max(1, tg - gained));
      }

      scheduleTimer(() => {
        advanceClockAndQuarter(timeBurned, projectedHome, projectedAway, quarterScores);
        setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' ? p : 'PLAY_CALL'));
      }, 1000);
    },
    [
      addLog,
      homeScore,
      awayScore,
      offTeam.abbr,
      defTeam.abbr,
      possession,
      quarter,
      addPoints,
      otPossessionsDone,
      quarterScores,
      finishMatch,
      flipPossession,
      advanceClockAndQuarter,
      toGo,
      down,
      flashBanner,
      scheduleTimer,
      setPhaseSynced,
    ]
  );

  // Start a chosen play on the field
  const initiatePlay = useCallback(
    (offPlay: OffensivePlay, defPlay: DefensivePlay) => {
      setSelectedOffPlay(offPlay);
      setSelectedDefPlay(defPlay);

      if (offPlay.id === 'st_punt') {
        audioEngine.playKick();
        const net = 38 + Math.floor(Math.random() * 14);
        const oppSpot = Math.max(20, 100 - Math.min(98, ballOn + net));
        addLog(`${offTeam.abbr} punts ${net} yards. ${defTeam.abbr} takes over at their ${oppSpot}.`);
        flashBanner(`PUNT · ${net} YDS`, 1300);
        if (quarter >= 5) {
          const nextOt = otPossessionsDone + 1;
          setOtPossessionsDone(nextOt);
          if (nextOt >= 2 && homeScore !== awayScore) {
            finishMatch(homeScore, awayScore, quarterScores, true);
            return;
          }
        }
        flipPossession(oppSpot);
        advanceClockAndQuarter(10, homeScore, awayScore, quarterScores);
        return;
      }

      if (offPlay.id === 'st_field_goal') {
        setKickType('FG');
        if (userOnOffense && controlMode === 'PLAYER') {
          setPhaseSynced('KICK_METER');
          setKickCursor(10);
        } else {
          // Auto-execute FG
          const dist = 100 - ballOn + 17;
          const makeProb = Math.max(0.25, Math.min(0.96, 1.15 - dist * 0.011));
          const good = Math.random() < makeProb;
          executeKickResult('FG', good, dist);
        }
        return;
      }

      setupFormation(offPlay, defPlay, ballOn);
      setPlayClock(25);
      setPhaseSynced('PRE_SNAP');

      // Auto-snap in Coach mode or when user is on Defense
      if (controlMode === 'COACH' || !userOnOffense) {
        scheduleTimer(() => {
          if (phaseRef.current === 'PRE_SNAP') {
            audioEngine.playSnap();
            setPhaseSynced('LIVE_PLAY');
          }
        }, 700);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ballOn, offTeam.abbr, defTeam.abbr, userOnOffense, controlMode, setupFormation, quarter, otPossessionsDone, homeScore, awayScore, scheduleTimer, setPhaseSynced]
  );

  const executeKickResult = useCallback(
    (type: 'FG' | 'PAT', good: boolean, distance: number) => {
      audioEngine.playKick();
      const pts = type === 'PAT' ? 1 : 3;
      let nextHome = homeScore;
      let nextAway = awayScore;

      if (good) {
        if (possession === 'home') nextHome += pts;
        else nextAway += pts;
        addPoints(possession, pts, quarter);
        flashBanner(type === 'PAT' ? 'EXTRA POINT GOOD!' : `FIELD GOAL GOOD (${distance} YDS)!`, 1900);
        addLog(`${offTeam.abbr} converts the ${distance}-yard ${type === 'PAT' ? 'PAT' : 'Field Goal'} (+${pts}).`);
      } else {
        flashBanner(type === 'PAT' ? 'PAT NO GOOD!' : `WIDE RIGHT! (${distance} YDS)`, 1900);
        addLog(`${offTeam.abbr} misses the ${distance}-yard ${type === 'PAT' ? 'PAT' : 'Field Goal'}.`);
      }

      if (quarter >= 5) {
        const nextOt = otPossessionsDone + 1;
        setOtPossessionsDone(nextOt);
        // In OT: if 2nd team finished possessing and score isn't tied, game over!
        if (nextOt >= 2 && nextHome !== nextAway) {
          scheduleTimer(() => finishMatch(nextHome, nextAway, quarterScores, true), 1200);
          return;
        }
        // If 1st team scored TD earlier and 2nd team just failed PAT or scored FG, handled above
        if (type === 'PAT' && otFirstTeam && possession !== otFirstTeam && nextHome !== nextAway) {
          scheduleTimer(() => finishMatch(nextHome, nextAway, quarterScores, true), 1200);
          return;
        }
      }

      flipPossession(25);
      scheduleTimer(() => {
        advanceClockAndQuarter(type === 'PAT' ? 0 : 8, nextHome, nextAway, quarterScores);
        setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' ? p : 'PLAY_CALL'));
      }, 1100);
    },
    [
      homeScore,
      awayScore,
      possession,
      addPoints,
      quarter,
      flashBanner,
      addLog,
      offTeam.abbr,
      otPossessionsDone,
      otFirstTeam,
      quarterScores,
      finishMatch,
      flipPossession,
      advanceClockAndQuarter,
      scheduleTimer,
      setPhaseSynced,
    ]
  );

  // CPU play caller for defense or when CPU has possession
  const callPlayWithCpu = useCallback(
    (userOff?: OffensivePlay, userDef?: DefensivePlay) => {
      const tuning = DIFFICULTY_TUNING[difficulty];
      if (userOff) {
        // CPU picks defense from expanded defensive playbook
        const nonStDefs = DEFENSIVE_PLAYBOOK.filter((d) => d.idType !== 'FG_BLOCK');
        const zoneDefs = nonStDefs.filter((d) => d.category === 'ZONE' || d.category === 'MAN');
        const blitzDefs = nonStDefs.filter((d) => d.category === 'BLITZ');
        const goalLineDef = DEFENSIVE_PLAYBOOK.find((d) => d.idType === 'GOAL_LINE') ?? nonStDefs[0];
        const preventDef = DEFENSIVE_PLAYBOOK.find((d) => d.idType === 'PREVENT') ?? nonStDefs[0];
        const cover4Def = DEFENSIVE_PLAYBOOK.find((d) => d.idType === 'COVER_4') ?? nonStDefs[0];

        let defChoice = zoneDefs[Math.floor(Math.random() * zoneDefs.length)] ?? nonStDefs[0];
        if (ballOn >= 93 || toGo <= 2) {
          defChoice = goalLineDef;
        } else if (clockSeconds <= 35 && (quarter === 2 || quarter >= 4) && toGo >= 10) {
          defChoice = preventDef;
        } else if (down === 3 && toGo >= 8) {
          defChoice =
            Math.random() < 0.5
              ? blitzDefs[Math.floor(Math.random() * blitzDefs.length)] ?? defChoice
              : cover4Def;
        } else if (Math.random() < 0.28) {
          defChoice = blitzDefs[Math.floor(Math.random() * blitzDefs.length)] ?? defChoice;
        }
        if (difficulty === 'ALL_MADDEN' && userOff.category === 'DEEP_PASS' && Math.random() < 0.45) {
          defChoice = Math.random() < 0.4 ? preventDef : cover4Def;
        }
        initiatePlay(userOff, defChoice);
      } else if (userDef) {
        // CPU picks offense from expanded offensive playbook
        const runPlays = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'RUN');
        const shortPasses = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'SHORT_PASS');
        const deepPasses = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'DEEP_PASS' && p.id !== 'pass_hail_mary');
        const mixedPlays = [...runPlays, ...shortPasses, ...(tuning.cpuOffBoost > 1 ? deepPasses : deepPasses.slice(0, 3))];

        let offChoice: OffensivePlay;
        const fgDist = 100 - ballOn + 17;
        if (down === 4) {
          if (fgDist <= 56 && (clockSeconds < 40 || quarter < 4 || Math.abs(homeScore - awayScore) <= 3 || toGo > 3)) {
            offChoice = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_field_goal')!;
          } else if (ballOn < 60) {
            offChoice = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_punt')!;
          } else {
            offChoice = shortPasses[Math.floor(Math.random() * shortPasses.length)] ?? OFFENSIVE_PLAYBOOK[0];
          }
        } else if (clockSeconds <= 18 && (quarter === 2 || quarter >= 4) && ballOn < 75) {
          offChoice = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'pass_hail_mary') ?? deepPasses[0];
        } else if (toGo <= 2) {
          offChoice = runPlays[Math.floor(Math.random() * runPlays.length)] ?? OFFENSIVE_PLAYBOOK[0];
        } else if (toGo >= 9) {
          const longPool = [...shortPasses, ...deepPasses];
          offChoice = longPool[Math.floor(Math.random() * longPool.length)] ?? OFFENSIVE_PLAYBOOK[0];
        } else {
          offChoice = mixedPlays[Math.floor(Math.random() * mixedPlays.length)] ?? OFFENSIVE_PLAYBOOK[0];
        }
        initiatePlay(offChoice, userDef);
      }
    },
    [difficulty, ballOn, toGo, down, clockSeconds, quarter, homeScore, awayScore, initiatePlay]
  );

  // Throw football to target receiver index (0..3)
  const throwToReceiver = useCallback((targetIndex: number) => {
    if (phaseRef.current !== 'LIVE_PLAY' || passThrownRef.current) return;
    if (selectedOffPlay.category === 'RUN') return;
    const entities = entitiesRef.current;
    const qb = entities.find((e) => e.id === 'qb');
    const receiver = entities.find((e) => e.routeIndex === targetIndex);
    if (!qb || !receiver || !qb.hasBall) return;

    qb.hasBall = false;
    passThrownRef.current = true;
    audioEngine.playPass();

    // Lead the receiver slightly along velocity
    const leadX = clampFieldX(receiver.x + receiver.vx * 0.48);
    const leadY = Math.max(2, Math.min(FIELD_WID - 2, receiver.y + receiver.vy * 0.48));
    const dist = Math.hypot(leadX - qb.x, leadY - qb.y);

    ballRef.current = {
      x: qb.x,
      y: qb.y,
      z: 0,
      inAir: true,
      isKick: false,
      startX: qb.x,
      startY: qb.y,
      targetX: leadX,
      targetY: leadY,
      progress: 0,
      duration: Math.max(0.28, Math.min(0.95, dist / 34)),
      targetEntityId: receiver.id,
      passerId: qb.playerId,
    };
  }, [selectedOffPlay.category]);

  // Snap ball from PRE_SNAP
  const snapBall = useCallback(() => {
    if (phaseRef.current !== 'PRE_SNAP') return;
    audioEngine.playSnap();
    setPhaseSynced('LIVE_PLAY');
  }, [setPhaseSynced]);

  // Reverse / Flip Play Left-to-Right (works in Playbook Call AND Pre-Snap!)
  const toggleFlipPlay = useCallback(() => {
    const cur = phaseRef.current;
    if (cur === 'PLAY_CALL') {
      setPlayFlipped((v) => !v);
    } else if (cur === 'PRE_SNAP' && controlMode === 'PLAYER') {
      if (userOnOffense) {
        const nextOff = mirrorOffensivePlay(selectedOffPlay);
        setSelectedOffPlay(nextOff);
        setPlayFlipped(Boolean(nextOff.flipped));
        setupFormation(nextOff, selectedDefPlay, ballOn);
      } else {
        const nextDef = mirrorDefensivePlay(selectedDefPlay);
        setSelectedDefPlay(nextDef);
        setPlayFlipped(Boolean(nextDef.flipped));
        setupFormation(selectedOffPlay, nextDef, ballOn);
      }
      dirtyCanvasRef.current = true;
    }
  }, [controlMode, userOnOffense, selectedOffPlay, selectedDefPlay, ballOn, setupFormation]);

  // Mutable ref keeping latest simulation config so keyboard and rAF loops never tear down mid-game
  const simCfgRef = useRef({
    difficulty,
    controlMode,
    userOnOffense,
    selectedOffPlay,
    selectedDefPlay,
    ballOn,
    toGo,
    possession,
    quarter,
    offTeam,
    defTeam,
    homeTeam,
    awayTeam,
    kickType,
    kickCursor,
    snapBall,
    toggleFlipPlay,
    throwToReceiver,
    executeKickResult,
    resolvePlayOutcome,
    flashBanner,
  });
  simCfgRef.current = {
    difficulty,
    controlMode,
    userOnOffense,
    selectedOffPlay,
    selectedDefPlay,
    ballOn,
    toGo,
    possession,
    quarter,
    offTeam,
    defTeam,
    homeTeam,
    awayTeam,
    kickType,
    kickCursor,
    snapBall,
    toggleFlipPlay,
    throwToReceiver,
    executeKickResult,
    resolvePlayOutcome,
    flashBanner,
  };

  useEffect(() => {
    dirtyCanvasRef.current = true;
  }, [phase, ballOn, toGo, selectedOffPlay, selectedDefPlay, possession, quarter, canvasBox]);

  // Keyboard listener for Play Mode (mounted once, reads simCfgRef)
  useEffect(() => {
    const downHandler = (e: KeyboardEvent) => {
      const cfg = simCfgRef.current;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (phaseRef.current === 'PRE_SNAP' || phaseRef.current === 'LIVE_PLAY' || phaseRef.current === 'KICK_METER') {
          e.preventDefault();
        }
      }
      keysRef.current[e.code] = true;

      if (e.code === 'Space') {
        if (phaseRef.current === 'PRE_SNAP') cfg.snapBall();
        else if (phaseRef.current === 'KICK_METER') {
          const dist = cfg.kickType === 'PAT' ? 33 : 100 - cfg.ballOn + 17;
          const accuracyError = Math.abs(cfg.kickCursor - 50);
          const good = accuracyError <= (cfg.difficulty === 'ALL_MADDEN' ? 14 : 22) && dist <= 62;
          cfg.executeKickResult(cfg.kickType, good, dist);
        }
      }
      if (e.code === 'KeyF' && (phaseRef.current === 'PLAY_CALL' || phaseRef.current === 'PRE_SNAP')) {
        e.preventDefault();
        cfg.toggleFlipPlay();
      }
      if (phaseRef.current === 'LIVE_PLAY' && cfg.userOnOffense && cfg.controlMode === 'PLAYER') {
        if (e.key === '1') cfg.throwToReceiver(0);
        if (e.key === '2') cfg.throwToReceiver(1);
        if (e.key === '3') cfg.throwToReceiver(2);
        if (e.key === '4') cfg.throwToReceiver(3);
      }
    };
    const upHandler = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', downHandler);
    window.addEventListener('keyup', upHandler);
    return () => {
      window.removeEventListener('keydown', downHandler);
      window.removeEventListener('keyup', upHandler);
    };
  }, []);

  // Kick meter oscillation loop
  useEffect(() => {
    if (phase !== 'KICK_METER') return;
    const speed = difficulty === 'ALL_MADDEN' ? 3.4 : difficulty === 'ALL_PRO' ? 2.6 : 1.9;
    const id = setInterval(() => {
      setKickCursor((prev) => {
        let next = prev + kickDirRef.current * speed;
        if (next >= 96) {
          next = 96;
          kickDirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          kickDirRef.current = 1;
        }
        return next;
      });
    }, 16);
    return () => clearInterval(id);
  }, [phase, difficulty]);

  // Main 60FPS Physics & Canvas Render Loop (single persistent loop, idle canvas gated)
  useEffect(() => {
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const cfg = simCfgRef.current;
      const curPhase = phaseRef.current;
      const entities = entitiesRef.current;
      const ball = ballRef.current;
      const tuning = DIFFICULTY_TUNING[cfg.difficulty];

      if (curPhase === 'LIVE_PLAY' && entities.length > 0) {
        dirtyCanvasRef.current = true;
        playElapsedRef.current += dt;
        const dir = playDirRef.current;
        const losX = ballOnToFieldX(playStartBallOnRef.current, dir);
        const qb = entities.find((e) => e.id === 'qb');
        const rb = entities.find((e) => e.id === 'rb');
        const isQbRunPlay = Boolean(cfg.selectedOffPlay.qbKeeper || cfg.selectedOffPlay.id === 'run_qb_draw');
        const isRbRunPlay = cfg.selectedOffPlay.category === 'RUN' && !isQbRunPlay;

        // 1. Handle Run Handoff (RB runs hand off to RB cleanly; QB run plays stay with QB)
        if (cfg.selectedOffPlay.category === 'RUN' && !handoffDoneRef.current && qb && rb) {
          if (isQbRunPlay) {
            handoffDoneRef.current = true;
          } else {
            // Immediately remove ball from QB so user WASD never drives QB upfield on an RB run
            qb.hasBall = false;
            const handoffDur = 0.1;
            const p = Math.min(1, playElapsedRef.current / handoffDur);
            ball.x = qb.x + (rb.x - qb.x) * p;
            ball.y = qb.y + (rb.y - qb.y) * p;
            if (playElapsedRef.current >= handoffDur) {
              rb.hasBall = true;
              handoffDoneRef.current = true;
            }
          }
        }

        const carrier = entities.find((e) => e.hasBall);

        // 2. Move Offensive Players (zero heap allocations)
        for (let i = 0; i < entities.length; i++) {
          const ent = entities[i];
          if (ent.team !== 'off') continue;

          const isRbReceivingHandoff = isRbRunPlay && !handoffDoneRef.current && ent.id === 'rb';

          if (ent.hasBall || isRbReceivingHandoff) {
            const userControlsThis =
              cfg.controlMode === 'PLAYER' && cfg.userOnOffense && (ent.id === 'qb' || ent.id === 'rb' || ball.inAir === false);
            if (userControlsThis) {
              let mx = 0;
              let my = 0;
              if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) mx += 1;
              if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) mx -= 1;
              if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) my -= 1;
              if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) my += 1;

              if (mx === 0 && my === 0) {
                if (ent.id === 'qb' && cfg.selectedOffPlay.category !== 'RUN' && playElapsedRef.current < 0.85) {
                  mx = -0.65 * dir;
                } else if (ent.id === 'rb' && isRbRunPlay && playElapsedRef.current < 0.18) {
                  mx = 0.85 * dir;
                  my = cfg.selectedOffPlay.runLane ? Math.sign(cfg.selectedOffPlay.runLane.dy) * dir * 0.3 : 0;
                }
              }
              const sprint = keysRef.current['Space'] ? 1.15 : 1.0;
              const runSpeedMult = cfg.selectedOffPlay.category === 'RUN' ? tuning.carrierBurst : 1.0;
              const mag = Math.hypot(mx, my) || 1;
              ent.vx = mx === 0 && my === 0 ? 0 : (mx / mag) * ent.spd * sprint * runSpeedMult;
              ent.vy = mx === 0 && my === 0 ? 0 : (my / mag) * ent.spd * sprint * runSpeedMult;
            } else if (ent.id === 'qb' && cfg.selectedOffPlay.category !== 'RUN' && !passThrownRef.current) {
              if (playElapsedRef.current < 0.7) {
                ent.vx = -4.2 * dir;
                ent.vy = 0;
              } else {
                ent.vx = 0;
                ent.vy = 0;
              }
              if (playElapsedRef.current > (cfg.selectedOffPlay.category === 'DEEP_PASS' ? 1.85 : 1.25)) {
                const targets: FieldEntity[] = [];
                for (let j = 0; j < entities.length; j++) {
                  if (entities[j].team === 'off' && entities[j].routeIndex !== undefined) targets.push(entities[j]);
                }
                const chosen = targets[Math.floor(Math.random() * targets.length)];
                if (chosen && chosen.routeIndex !== undefined) {
                  cfg.throwToReceiver(chosen.routeIndex);
                }
              }
            } else {
              let nearestDef: FieldEntity | null = null;
              let bestD = Infinity;
              for (let j = 0; j < entities.length; j++) {
                const d = entities[j];
                if (d.team !== 'def') continue;
                const dist = Math.hypot(d.x - ent.x, d.y - ent.y);
                if (dist < bestD) {
                  bestD = dist;
                  nearestDef = d;
                }
              }
              let steerY =
                cfg.selectedOffPlay.runLane && playElapsedRef.current < 1.1
                  ? cfg.selectedOffPlay.runLane.dy * dir * 0.35
                  : 0;
              if (nearestDef && bestD < 5) {
                steerY += ent.y > nearestDef.y ? 2.5 : -2.5;
              }
              ent.vx = ent.spd * 0.96 * dir;
              ent.vy = Math.max(-ent.spd * 0.7, Math.min(ent.spd * 0.7, steerY));
            }
            ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
            ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
            if (ent.hasBall) {
              ball.x = ent.x;
              ball.y = ent.y;
            }
          } else if (ent.id === 'qb' && isRbRunPlay) {
            // QB executes a quick handoff/fake step back out of the RB's rushing lane
            if (playElapsedRef.current < 0.35) {
              ent.vx = -2.0 * dir;
              ent.vy = 0;
              ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
            } else {
              ent.vx = 0;
              ent.vy = 0;
            }
          } else if (ent.isBlocker) {
            let target: FieldEntity | null = null;
            let bestD = Infinity;
            for (let j = 0; j < entities.length; j++) {
              const d = entities[j];
              if (d.team !== 'def' || !d.isRusher) continue;
              const dist = Math.hypot(d.x - ent.x, d.y - ent.y);
              if (dist < bestD) {
                bestD = dist;
                target = d;
              }
            }
            if (target && bestD < 4) {
              const d = bestD || 1;
              ent.vx = ((target.x - ent.x) / d) * 1.4;
              ent.vy = ((target.y - ent.y) / d) * 1.4;
              ent.x += ent.vx * dt;
              ent.y += ent.vy * dt;
            }
          } else if (ent.waypoints && ent.waypoints.length > 0) {
            const wpIdx = ent.waypointIdx ?? 0;
            const wp = ent.waypoints[Math.min(wpIdx, ent.waypoints.length - 1)];
            const dx = wp.x - ent.x;
            const dy = wp.y - ent.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 1.2 && wpIdx < ent.waypoints.length - 1) {
              ent.waypointIdx = wpIdx + 1;
            } else if (dist > 0.4) {
              ent.vx = (dx / dist) * ent.spd;
              ent.vy = (dy / dist) * ent.spd;
              ent.x += ent.vx * dt;
              ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
            } else {
              ent.vx = 0;
              ent.vy = 0;
            }
          }
        }

        // 3. Move Defensive Players
        const blockShedBoost = playElapsedRef.current > 9.5 ? 1.35 : 1.0;
        const pursuitTarget = carrier ?? (isRbRunPlay ? rb : qb);
        for (let i = 0; i < entities.length; i++) {
          const def = entities[i];
          if (def.team !== 'def') continue;

          if (cfg.controlMode === 'PLAYER' && !cfg.userOnOffense && def.id === 'lb_1') {
            let mx = 0;
            let my = 0;
            if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) mx += 1;
            if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) mx -= 1;
            if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) my -= 1;
            if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) my += 1;
            if (mx !== 0 || my !== 0) {
              const mag = Math.hypot(mx, my);
              def.vx = (mx / mag) * def.spd * 1.08;
              def.vy = (my / mag) * def.spd * 1.08;
              def.x += def.vx * dt;
              def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
              continue;
            }
          }

          const isBallPastLos = pursuitTarget && (pursuitTarget.x - losX) * dir > 0.5;
          if (ball.inAir) {
            const dx = ball.targetX - def.x;
            const dy = ball.targetY - def.y;
            const dist = Math.hypot(dx, dy) || 1;
            def.vx = (dx / dist) * def.spd * tuning.covTightness;
            def.vy = (dy / dist) * def.spd * tuning.covTightness;
          } else if (cfg.selectedOffPlay.category === 'RUN' || isBallPastLos || passThrownRef.current || playElapsedRef.current > 9.5) {
            if (pursuitTarget) {
              const isRunAgainstUser = cfg.selectedOffPlay.category === 'RUN' && cfg.userOnOffense;
              const isDb = def.role === 'CB' || def.role === 'S';
              if (isRunAgainstUser && isDb && playElapsedRef.current < tuning.dbRunDelay) {
                def.vx = 0;
                def.vy = 0;
                def.x += def.vx * dt;
                def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
                continue;
              }

              const dx = pursuitTarget.x - def.x;
              const dy = pursuitTarget.y - def.y;
              const dist = Math.hypot(dx, dy) || 1;
              let blocked = false;
              if (playElapsedRef.current <= 9.5) {
                const blockDist = isRunAgainstUser && cfg.difficulty === 'ROOKIE' ? 2.0 : isRunAgainstUser && cfg.difficulty === 'PRO' ? 1.8 : 1.65;
                for (let j = 0; j < entities.length; j++) {
                  const ol = entities[j];
                  if (ol.team === 'off' && ol.isBlocker && Math.hypot(ol.x - def.x, ol.y - def.y) < blockDist) {
                    blocked = true;
                    break;
                  }
                }
              }
              const pursuitMult = isRunAgainstUser
                ? tuning.runPursuitMult + Math.max(-0.04, cfg.selectedDefPlay.runStopBonus * 0.012)
                : tuning.rushMult;
              const holdFactor = isRunAgainstUser ? tuning.runBlockHold : 0.24 * tuning.rushMult;
              const blockFactor = blocked ? holdFactor : 1.0 * blockShedBoost;
              def.vx = (dx / dist) * def.spd * blockFactor * pursuitMult;
              def.vy = (dy / dist) * def.spd * blockFactor * pursuitMult;
            }
          } else if (def.isRusher && pursuitTarget) {
            const dx = pursuitTarget.x - def.x;
            const dy = pursuitTarget.y - def.y;
            const dist = Math.hypot(dx, dy) || 1;
            let blocked = false;
            for (let j = 0; j < entities.length; j++) {
              const ol = entities[j];
              if (ol.team === 'off' && ol.isBlocker && Math.hypot(ol.x - def.x, ol.y - def.y) < 1.75) {
                blocked = true;
                break;
              }
            }
            const rushFactor = blocked ? 0.18 * tuning.rushMult : 1.02 * tuning.rushMult;
            def.vx = (dx / dist) * def.spd * rushFactor;
            def.vy = (dy / dist) * def.spd * rushFactor;
          } else if (def.assignedTargetId) {
            const tgt = entities.find((o) => o.id === def.assignedTargetId);
            if (tgt) {
              const dx = tgt.x + 1.1 * dir - def.x;
              const dy = tgt.y - def.y;
              const dist = Math.hypot(dx, dy) || 1;
              def.vx = (dx / dist) * def.spd * tuning.covTightness;
              def.vy = (dy / dist) * def.spd * tuning.covTightness;
            }
          } else if (def.zonePos) {
            const dx = def.zonePos.x - def.x;
            const dy = def.zonePos.y - def.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.8) {
              def.vx = (dx / dist) * def.spd * 0.85;
              def.vy = (dy / dist) * def.spd * 0.85;
            } else {
              def.vx = 0;
              def.vy = 0;
            }
          }

          def.x += def.vx * dt;
          def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
        }

        // 4. Handle Ball in Air (Pass Arrival)
        if (ball.inAir && !ball.isKick && phaseRef.current === 'LIVE_PLAY') {
          ball.progress += dt / ball.duration;
          const p = Math.min(1, ball.progress);
          ball.x = ball.startX + (ball.targetX - ball.startX) * p;
          ball.y = ball.startY + (ball.targetY - ball.startY) * p;
          ball.z = Math.sin(p * Math.PI) * 6.5;

          if (p >= 1) {
            ball.inAir = false;
            ball.z = 0;
            const target = entities.find((e) => e.id === ball.targetEntityId);
            let nearestDef: FieldEntity | null = null;
            let defDist = 99;
            for (let j = 0; j < entities.length; j++) {
              const d = entities[j];
              if (d.team !== 'def') continue;
              const dist = Math.hypot(d.x - ball.targetX, d.y - ball.targetY);
              if (dist < defDist) {
                defDist = dist;
                nearestDef = d;
              }
            }

            const recDist = target ? Math.hypot(target.x - ball.targetX, target.y - ball.targetY) : 99;
            const defContest = defDist < 2.2 ? (2.2 - defDist) * 0.18 * tuning.covTightness : 0;
            const intProb = defDist < 1.6 && nearestDef ? tuning.intChance + (nearestDef.ovr - 80) * 0.004 : 0.01;

            if (Math.random() < intProb && nearestDef) {
              const spot = Math.round(fieldXToBallOn(ball.targetX, dir));
              cfg.resolvePlayOutcome({
                type: 'INTERCEPTION',
                newBallOn: spot,
                yardsGained: 0,
                description: `INTERCEPTED! ${nearestDef.name} picks off the pass at the ${Math.max(1, Math.min(99, spot))}-yard line!`,
                passerId: ball.passerId,
                interceptorId: nearestDef.playerId,
              });
            } else if (recDist < 3.6 && Math.random() > defContest && target) {
              target.hasBall = true;
              const passTd = dir === 1 ? target.x >= 110 : target.x <= 10;
              if (passTd) {
                const yds = Math.round(100 - playStartBallOnRef.current);
                cfg.resolvePlayOutcome({
                  type: 'TOUCHDOWN',
                  newBallOn: 100,
                  yardsGained: yds,
                  description: `TOUCHDOWN! ${target.name} hauls in a ${yds}-yard TD pass!`,
                  passerId: ball.passerId,
                  receiverId: target.playerId,
                });
              }
            } else {
              cfg.resolvePlayOutcome({
                type: 'INCOMPLETE',
                newBallOn: playStartBallOnRef.current,
                yardsGained: 0,
                description: `Pass intended for ${target?.name ?? 'receiver'} falls incomplete.`,
                passerId: ball.passerId,
              });
            }
          }
        }

        // 5. Check Touchdown, Safety, or Tackle for Ball Carrier
        const activeCarrier = entities.find((e) => e.hasBall);
        if (activeCarrier && phaseRef.current === 'LIVE_PLAY') {
          const inOppEndzone = dir === 1 ? activeCarrier.x >= 110 : activeCarrier.x <= 10;
          if (inOppEndzone) {
            const yds = Math.round(100 - playStartBallOnRef.current);
            const isPass = passThrownRef.current;
            cfg.resolvePlayOutcome({
              type: 'TOUCHDOWN',
              newBallOn: 100,
              yardsGained: yds,
              description: isPass
                ? `TOUCHDOWN! ${qb?.name ?? 'QB'} hits ${activeCarrier.name} for a ${yds}-yard score!`
                : `TOUCHDOWN! ${activeCarrier.name} bursts into the endzone from ${yds} yards out!`,
              passerId: isPass ? qb?.playerId : undefined,
              receiverId: isPass ? activeCarrier.playerId : undefined,
              runnerId: !isPass ? activeCarrier.playerId : undefined,
            });
          } else {
            const isUserRun = cfg.selectedOffPlay.category === 'RUN' && cfg.userOnOffense && !passThrownRef.current;
            const tackleRad = isUserRun ? tuning.tackleRadius : 1.35;
            let tackler: FieldEntity | undefined;
            if (playElapsedRef.current >= tackleImmunityUntilRef.current) {
              for (let j = 0; j < entities.length; j++) {
                const d = entities[j];
                if (d.team === 'def' && Math.hypot(d.x - activeCarrier.x, d.y - activeCarrier.y) < tackleRad) {
                  tackler = d;
                  break;
                }
              }
            }
            if (tackler && isUserRun) {
              const ovrEdge = (activeCarrier.ovr - tackler.ovr) * 0.005;
              const breakOdds = Math.max(0.01, Math.min(0.65, tuning.brokenTackleChance + ovrEdge));
              if (Math.random() < breakOdds) {
                tackler.x = Math.max(1, Math.min(119, tackler.x - 1.8 * dir));
                tackleImmunityUntilRef.current = playElapsedRef.current + 0.65;
                cfg.flashBanner('BROKEN TACKLE!', 900);
                tackler = undefined;
              }
            }
            if (tackler) {
              const spot = Math.round(fieldXToBallOn(activeCarrier.x, dir));
              if (spot <= 0) {
                cfg.resolvePlayOutcome({
                  type: 'SAFETY',
                  newBallOn: 0,
                  yardsGained: -playStartBallOnRef.current,
                  description: `SAFETY! ${tackler.name} drops ${activeCarrier.name} in the endzone!`,
                  tacklerId: tackler.playerId,
                });
              } else {
                const yds = spot - playStartBallOnRef.current;
                const isSack = activeCarrier.id === 'qb' && cfg.selectedOffPlay.category !== 'RUN' && yds < 0;
                const isPass = passThrownRef.current;
                cfg.resolvePlayOutcome({
                  type: 'TACKLE',
                  newBallOn: spot,
                  yardsGained: yds,
                  isSack,
                  description: isSack
                    ? `SACK! ${tackler.name} brings down ${activeCarrier.name} for a loss of ${Math.abs(yds)} yards.`
                    : isPass
                      ? `${activeCarrier.name} catches the pass for ${yds} yards, tackled by ${tackler.name}.`
                      : `${activeCarrier.name} rushes for ${yds >= 0 ? `+${yds}` : yds} yards, stopped by ${tackler.name}.`,
                  passerId: isPass ? qb?.playerId : undefined,
                  receiverId: isPass ? activeCarrier.playerId : undefined,
                  runnerId: !isPass && !isSack ? activeCarrier.playerId : undefined,
                  tacklerId: tackler.playerId,
                });
              }
            }
          }
        }
      }

      // ================= RENDER CANVAS (only when live or dirty) =================
      const canvas = canvasRef.current;
      if (canvas && (curPhase === 'LIVE_PLAY' || dirtyCanvasRef.current)) {
        dirtyCanvasRef.current = false;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const scaleX = W / FIELD_LEN;
          const scaleY = H / FIELD_WID;

          // Turf alternating 5-yard stripes
          for (let yd = 0; yd < 100; yd += 5) {
            ctx.fillStyle = (yd / 5) % 2 === 0 ? '#14532D' : '#166534';
            ctx.fillRect((10 + yd) * scaleX, 0, 5 * scaleX + 0.5, H);
          }

          // Team Endzones (each team owns an endzone, switching sides at Q2 & Q4)
          const sides = getFieldSides(cfg.quarter);
          const leftEndTeam = sides.leftTeam === 'home' ? cfg.homeTeam : cfg.awayTeam;
          const rightEndTeam = sides.rightTeam === 'home' ? cfg.homeTeam : cfg.awayTeam;
          ctx.fillStyle = leftEndTeam.primaryColor;
          ctx.fillRect(0, 0, 10 * scaleX, H);
          ctx.fillStyle = rightEndTeam.primaryColor;
          ctx.fillRect(110 * scaleX, 0, 10 * scaleX, H);

          // Endzone Text
          ctx.save();
          ctx.font = '800 28px "Barlow Condensed", sans-serif';
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.translate(5 * scaleX, H / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillText(leftEndTeam.name.toUpperCase(), 0, 0);
          ctx.restore();

          ctx.save();
          ctx.font = '800 28px "Barlow Condensed", sans-serif';
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.translate(115 * scaleX, H / 2);
          ctx.rotate(Math.PI / 2);
          ctx.fillText(rightEndTeam.name.toUpperCase(), 0, 0);
          ctx.restore();

          // Sideline & Endzone boundary lines
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 3;
          ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

          // Yard lines & Numbers
          ctx.lineWidth = 1.5;
          for (let yd = 0; yd <= 100; yd += 5) {
            const x = (10 + yd) * scaleX;
            ctx.strokeStyle = yd === 0 || yd === 100 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
            ctx.stroke();

            if (yd >= 10 && yd <= 90 && yd % 10 === 0) {
              const label = yd <= 50 ? String(yd) : String(100 - yd);
              ctx.font = '700 18px "Barlow Condensed", sans-serif';
              ctx.fillStyle = 'rgba(255,255,255,0.55)';
              ctx.textAlign = 'center';
              ctx.fillText(label, x, 28);
              ctx.fillText(label, x, H - 16);
            }
          }

          // Hash marks
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let yd = 1; yd < 100; yd++) {
            const x = (10 + yd) * scaleX;
            ctx.moveTo(x, H * 0.37);
            ctx.lineTo(x, H * 0.39);
            ctx.moveTo(x, H * 0.61);
            ctx.lineTo(x, H * 0.63);
          }
          ctx.stroke();

          // Midfield Logo Circle
          ctx.save();
          ctx.beginPath();
          ctx.arc(60 * scaleX, H / 2, 26, 0, Math.PI * 2);
          ctx.fillStyle = cfg.homeTeam.primaryColor;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = cfg.homeTeam.secondaryColor;
          ctx.stroke();
          ctx.font = '800 15px "Barlow Condensed", sans-serif';
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cfg.homeTeam.abbr, 60 * scaleX, H / 2);
          ctx.restore();

          // Goalposts
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(4, H / 2 - 22, 5, 44);
          ctx.fillRect(W - 9, H / 2 - 22, 5, 44);

          // Line of Scrimmage (Blue) & 1st Down Line (Yellow) + Drive Direction Chevrons
          const drawDir = getAttackDir(cfg.possession, cfg.quarter);
          const losX = ballOnToFieldX(cfg.ballOn, drawDir) * scaleX;
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(losX, 0);
          ctx.lineTo(losX, H);
          ctx.stroke();

          // Subtle attack direction arrows beside LOS
          ctx.fillStyle = 'rgba(56,189,248,0.85)';
          [H * 0.16, H * 0.84].forEach((cy) => {
            ctx.beginPath();
            ctx.moveTo(losX + drawDir * 13, cy);
            ctx.lineTo(losX + drawDir * 5, cy - 5);
            ctx.lineTo(losX + drawDir * 5, cy + 5);
            ctx.closePath();
            ctx.fill();
          });

          if (cfg.ballOn + cfg.toGo < 100) {
            const fdX = ballOnToFieldX(cfg.ballOn + cfg.toGo, drawDir) * scaleX;
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(fdX, 0);
            ctx.lineTo(fdX, H);
            ctx.stroke();
          }

          // Pre-Snap Play Art Route Preview
          if (curPhase === 'PRE_SNAP' || curPhase === 'PLAY_CALL') {
            for (let i = 0; i < entities.length; i++) {
              const ent = entities[i];
              if (ent.team !== 'off' || !ent.waypoints || ent.waypoints.length === 0) continue;
              ctx.save();
              ctx.strokeStyle = ent.routeKey ? '#FACC15' : 'rgba(255,255,255,0.45)';
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(ent.x * scaleX, ent.y * scaleY);
              ent.waypoints.forEach((wp) => {
                ctx.lineTo(wp.x * scaleX, wp.y * scaleY);
              });
              ctx.stroke();
              ctx.restore();
            }
          }

          // Draw 22 Players
          for (let i = 0; i < entities.length; i++) {
            const ent = entities[i];
            const px = ent.x * scaleX;
            const py = ent.y * scaleY;
            const radius = 9.5;

            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(px, py + 5, radius, radius * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();

            if (ent.hasBall) {
              ctx.strokeStyle = '#FACC15';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(px, py, radius + 4.5, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.fillStyle = ent.team === 'off' ? cfg.offTeam.primaryColor : cfg.defTeam.primaryColor;
            ctx.beginPath();
            ctx.arc(px, py, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = ent.team === 'off' ? '#FFFFFF' : cfg.defTeam.secondaryColor;
            ctx.stroke();

            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(ent.jersey), px, py + 0.5);

            if (
              curPhase === 'LIVE_PLAY' &&
              cfg.userOnOffense &&
              cfg.controlMode === 'PLAYER' &&
              cfg.selectedOffPlay.category !== 'RUN' &&
              !passThrownRef.current &&
              ent.routeKey
            ) {
              ctx.fillStyle = '#F59E0B';
              ctx.beginPath();
              ctx.arc(px, py - 15, 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = '700 9px "JetBrains Mono", monospace';
              ctx.fillStyle = '#0B0F17';
              ctx.fillText(ent.routeKey, px, py - 14.5);
            }
          }

          // Draw Football
          const bx = ball.x * scaleX;
          const by = ball.y * scaleY - ball.z * 3.2;
          if (ball.inAir) {
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(ball.x * scaleX, ball.y * scaleY + 4, 5, 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#92400E';
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(bx, by, 6 + ball.z * 0.35, 3.8 + ball.z * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      animFrameRef.current = requestAnimationFrame(step);
    };

    animFrameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, []);

  // Fast Sim Current Quarter or Remaining Game
  const simRemainingGame = () => {
    clearAllTimers();
    const hOvr = homeActive.slice(0, 11).reduce((s, p) => s + p.ovr, 0) / 11;
    const aOvr = awayActive.slice(0, 11).reduce((s, p) => s + p.ovr, 0) / 11;
    let h = homeScore;
    let a = awayScore;
    const qH = [...quarterScores.home];
    const qA = [...quarterScores.away];

    for (let q = quarter; q <= 4; q++) {
      const addH = Math.random() < 0.45 + (hOvr - aOvr) * 0.01 ? (Math.random() < 0.65 ? 7 : 3) : 0;
      const addA = Math.random() < 0.45 + (aOvr - hOvr) * 0.01 ? (Math.random() < 0.65 ? 7 : 3) : 0;
      qH[q - 1] = (qH[q - 1] || 0) + addH;
      qA[q - 1] = (qA[q - 1] || 0) + addA;
      h += addH;
      a += addA;
    }
    let wasOt = quarter >= 5;
    if (h === a) {
      wasOt = true;
      const winHome = Math.random() + (hOvr - aOvr) * 0.015 >= 0.5;
      if (winHome) {
        qH.push(3);
        qA.push(0);
        h += 3;
      } else {
        qH.push(0);
        qA.push(3);
        a += 3;
      }
    }
    setHomeScore(h);
    setAwayScore(a);
    setQuarterScores({ home: qH, away: qA });
    finishMatch(h, a, { home: qH, away: qA }, wasOt);
  };

  // Setup formation on resume so 22 players appear at saved ball spot with latest rosters
  const resumedSetupRef = useRef(false);
  useEffect(() => {
    if (resumeData && !resumedSetupRef.current) {
      resumedSetupRef.current = true;
      setupFormation(selectedOffPlay, selectedDefPlay, resumeData.ballOn, {
        possession: resumeData.possession,
        quarter: resumeData.quarter,
      });
    }
  }, [resumeData, selectedOffPlay, selectedDefPlay, setupFormation]);

  // Keep field formation synced to current yard line, possession, and quarter direction when entering PLAY_CALL
  useEffect(() => {
    if (phase === 'PLAY_CALL' && !showResumePrompt) {
      setupFormation(selectedOffPlay, selectedDefPlay, ballOn);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, possession, quarter, ballOn, showResumePrompt]);

  // Continuously persist live game progress so any game stoppage/reload/edit can resume seamlessly
  const buildSnapshot = useCallback((): SavedLiveGameState => {
    const safePhase: SavedLiveGameState['phase'] =
      phase === 'PAT_CHOICE' || phase === 'KICK_METER' || phase === 'HALFTIME' || phase === 'PRE_SNAP'
        ? phase
        : 'PLAY_CALL';
    return {
      gameId: game.id,
      quarterLength,
      controlMode,
      phase: safePhase,
      quarter,
      clockSeconds,
      playClock,
      twoMinWarnedQ2,
      twoMinWarnedQ4,
      homeScore,
      awayScore,
      quarterScores,
      possession,
      ballOn,
      down,
      toGo,
      homeTimeouts,
      awayTimeouts,
      otFirstTeam,
      otPossessionsDone,
      selectedOffPlayId: selectedOffPlay.id,
      selectedDefPlayId: selectedDefPlay.id,
      kickType,
      playLog,
      boxScore: boxScoreRef.current,
      savedAt: Date.now(),
    };
  }, [
    game.id,
    quarterLength,
    controlMode,
    phase,
    quarter,
    clockSeconds,
    playClock,
    twoMinWarnedQ2,
    twoMinWarnedQ4,
    homeScore,
    awayScore,
    quarterScores,
    possession,
    ballOn,
    down,
    toGo,
    homeTimeouts,
    awayTimeouts,
    otFirstTeam,
    otPossessionsDone,
    selectedOffPlay.id,
    selectedDefPlay.id,
    kickType,
    playLog,
  ]);

  const buildSnapshotRef = useRef<() => SavedLiveGameState>(() => buildSnapshot());
  buildSnapshotRef.current = buildSnapshot;

  useEffect(() => {
    if (!onSaveLiveState) return;
    if (phase === 'PLAY_CALL' || phase === 'PRE_SNAP' || phase === 'PAT_CHOICE' || phase === 'KICK_METER' || phase === 'HALFTIME') {
      onSaveLiveState(buildSnapshotRef.current());
    }
  }, [onSaveLiveState, phase]);

  // Start match from PRE_GAME (or restart fresh)
  const startKickoff = () => {
    clearAllTimers();
    audioEngine.playWhistle(false);
    setShowResumePrompt(false);
    setClockSeconds(quarterLength * 60);
    setQuarter(1);
    setHomeScore(0);
    setAwayScore(0);
    setQuarterScores({ home: [0, 0, 0, 0], away: [0, 0, 0, 0] });
    setHomeTimeouts(3);
    setAwayTimeouts(3);
    setOtFirstTeam(null);
    setOtPossessionsDone(0);
    setTwoMinWarnedQ2(false);
    setTwoMinWarnedQ4(false);
    setPossession('away');
    setBallOn(25);
    setDown(1);
    setToGo(10);
    setupFormation(defaultOffPlay, DEFENSIVE_PLAYBOOK[0], 25, { possession: 'away', quarter: 1 });
    setPhaseSynced('PLAY_CALL');
    addLog(`Kickoff! ${awayTeam.abbr} takes over at their own 25-yard line.`);
  };

  const attackDir = getAttackDir(possession, quarter);

  const filteredOffPlays = OFFENSIVE_PLAYBOOK.filter(
    (p) => playCatFilter === 'ALL' || p.category === playCatFilter
  );
  const filteredDefPlays = DEFENSIVE_PLAYBOOK.filter(
    (p) => defCatFilter === 'ALL' || p.category === defCatFilter
  );

  // On-screen directional nudge for mouse/touch users
  const nudgeCarrier = (dx: number, dy: number) => {
    if (phase !== 'LIVE_PLAY') return;
    const carrier = entitiesRef.current.find((e) => e.hasBall);
    if (carrier) {
      carrier.x = Math.max(2, Math.min(118, carrier.x + dx * 2.2));
      carrier.y = Math.max(2, Math.min(FIELD_WID - 2, carrier.y + dy * 2.2));
    }
  };

  const boxEntries = Object.values(boxScoreRef.current).filter(
    (e) => e.passYds > 0 || e.rushYds !== 0 || e.rec > 0 || e.tackles > 0 || e.sacks > 0 || e.defInt > 0
  );

  return (
    <div className="h-full min-h-0 flex flex-col gap-2">
      {/* BROADCAST SCOREBUG */}
      <div className="shrink-0 rounded-xl bg-[#131A26] border border-white/10 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#0E141E] border-b border-white/10">
          {/* Away Team */}
          <div className="flex items-center gap-2.5 min-w-[150px]">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-extrabold text-xs text-white border border-white/15 shrink-0"
              style={{ backgroundColor: awayTeam.primaryColor }}
            >
              {awayTeam.abbr}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display font-bold text-base tracking-wide text-white leading-none">
                  {awayTeam.city} {awayTeam.name}
                </span>
                {possession === 'away' && (
                  <span className="text-[10px] font-mono-tabular text-amber-400 font-semibold">
                    {attackDir === -1 ? '← POSS' : 'POSS →'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span>{awayTeam.wins}-{awayTeam.losses}</span>
                <span aria-hidden="true">·</span>
                <span>TO: {'I'.repeat(awayTimeouts) || '0'}</span>
              </div>
            </div>
            <div className="ml-auto font-display font-extrabold text-2xl text-white tabular-nums leading-none">
              {awayScore}
            </div>
          </div>

          {/* Center Game Clock & Down/Distance */}
          <div className="flex flex-col items-center px-3 py-1 rounded-lg bg-[#0B0F17] border border-white/10 min-w-[200px]">
            <div className="flex items-center gap-2.5 text-xs font-mono-tabular font-bold">
              <span className="text-amber-400">
                {quarter <= 4 ? `Q${quarter}` : quarter === 5 ? 'OT' : `${quarter - 4}OT`}
              </span>
              <span className="text-white text-sm">{formatClock(clockSeconds)}</span>
              <span className="text-slate-400 text-[11px]">PC :{playClock.toString().padStart(2, '0')}</span>
            </div>
            <div className="text-[11px] font-mono-tabular text-slate-300">
              {down === 1 ? '1st' : down === 2 ? '2nd' : down === 3 ? '3rd' : '4th'} &amp;{' '}
              {ballOn + toGo >= 100 ? 'GOAL' : toGo}
              <span className="mx-1.5 text-slate-600">·</span>
              {formatYardLine(ballOn, offTeam.abbr, defTeam.abbr)}
            </div>
          </div>

          {/* Home Team */}
          <div className="flex items-center gap-2.5 min-w-[150px]">
            <div className="mr-auto font-display font-extrabold text-2xl text-white tabular-nums leading-none">
              {homeScore}
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5">
                {possession === 'home' && (
                  <span className="text-[10px] font-mono-tabular text-amber-400 font-semibold">
                    {attackDir === -1 ? '← POSS' : 'POSS →'}
                  </span>
                )}
                <span className="font-display font-bold text-base tracking-wide text-white leading-none">
                  {homeTeam.city} {homeTeam.name}
                </span>
              </div>
              <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-400">
                <span>TO: {'I'.repeat(homeTimeouts) || '0'}</span>
                <span aria-hidden="true">·</span>
                <span>{homeTeam.wins}-{homeTeam.losses}</span>
              </div>
            </div>
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-extrabold text-xs text-white border border-white/15 shrink-0"
              style={{ backgroundColor: homeTeam.primaryColor }}
            >
              {homeTeam.abbr}
            </div>
          </div>
        </div>

        {/* Utility Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-[#111824] text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400 hidden sm:inline">
              {game.roundName ? game.roundName : `Week ${game.week}`}
              <span className="mx-1.5">·</span>
              {homeTeam.stadium.name}
            </span>
            <div className="flex items-center gap-0.5 bg-[#0B0F17] p-0.5 rounded-md border border-white/10">
              {(['ROOKIE', 'PRO', 'ALL_PRO', 'ALL_MADDEN'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setDifficulty(d);
                    onDifficultyChange(d);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                    difficulty === d
                      ? d === 'ALL_MADDEN'
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {DIFFICULTY_TUNING[d].label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-0.5 bg-[#0B0F17] p-0.5 rounded-md border border-white/10">
              <button
                onClick={() => setControlMode('PLAYER')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                  controlMode === 'PLAYER' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Play Control
              </button>
              <button
                onClick={() => setControlMode('COACH')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                  controlMode === 'COACH' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Coach Sim
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowBoxScore((v) => !v)}
              className="px-2 py-0.5 rounded border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 whitespace-nowrap"
            >
              {showBoxScore ? 'Hide Stats' : 'Box Score'}
            </button>
            <button
              onClick={() => {
                audioEngine.muted = !muted;
                setMuted(!muted);
              }}
              className="p-1 rounded border border-white/10 text-slate-300 hover:text-white hover:bg-white/5"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {phase !== 'GAME_OVER' && phase !== 'PRE_GAME' && (
              <button
                onClick={simRemainingGame}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap"
              >
                <FastForward className="w-3 h-3" />
                Sim to End
              </button>
            )}
            <button
              onClick={() => {
                if (onSaveLiveState && phase !== 'PRE_GAME' && phase !== 'GAME_OVER') {
                  onSaveLiveState(buildSnapshot());
                }
                onExitGame();
              }}
              className="px-2 py-0.5 rounded border border-white/10 text-slate-400 hover:text-white whitespace-nowrap"
            >
              {phase !== 'PRE_GAME' && phase !== 'GAME_OVER' ? 'Save & Exit' : 'Exit Game'}
            </button>
          </div>
        </div>
      </div>

      {/* MAIN FIELD CANVAS + OVERLAYS (Dynamically sized to fit viewport) */}
      <div
        ref={fieldWrapRef}
        className="flex-1 min-h-0 relative rounded-xl overflow-hidden border border-white/10 bg-[#0A130D] flex items-center justify-center"
      >
        <canvas
          ref={canvasRef}
          width={1080}
          height={480}
          style={canvasBox ? { width: `${canvasBox.w}px`, height: `${canvasBox.h}px` } : undefined}
          className="block select-none max-w-full max-h-full"
        />

        {/* Broadcast Event Flash Banner */}
        {bannerText && (
          <div className="absolute inset-x-0 top-4 flex justify-center pointer-events-none">
            <div className="px-6 py-1.5 rounded-lg bg-slate-950/95 border border-amber-400/60 shadow-2xl">
              <span className="font-display font-extrabold text-2xl tracking-wider text-amber-400">
                {bannerText}
              </span>
            </div>
          </div>
        )}

        {/* RESUME PAUSED / STOPPED GAME OVERLAY */}
        {showResumePrompt && phase !== 'PRE_GAME' && phase !== 'GAME_OVER' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="max-w-lg w-full rounded-xl bg-[#131A26] border border-amber-500/40 p-5 space-y-4 my-auto">
              <div className="border-b border-white/10 pb-3">
                <div className="text-xs text-amber-400 font-semibold">GAME STOPPED · READY TO CONTINUE</div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  {awayTeam.city} {awayTeam.name} vs {homeTeam.city} {homeTeam.name}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Your game progress was saved when the session paused. Any franchise, roster, or difficulty changes are active.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0B0F17] border border-white/10 p-3 text-center">
                <div>
                  <div className="text-[11px] text-slate-400">Score</div>
                  <div className="font-display font-bold text-lg text-white tabular-nums">
                    {awayTeam.abbr} {awayScore} – {homeScore} {homeTeam.abbr}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Clock</div>
                  <div className="font-mono-tabular font-bold text-base text-amber-400">
                    {quarter <= 4 ? `Q${quarter}` : quarter === 5 ? 'OT' : `${quarter - 4}OT`} · {formatClock(clockSeconds)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Situation</div>
                  <div className="font-mono-tabular font-semibold text-sm text-slate-200">
                    {down === 1 ? '1st' : down === 2 ? '2nd' : down === 3 ? '3rd' : '4th'} &amp;{' '}
                    {ballOn + toGo >= 100 ? 'GOAL' : toGo}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (onSaveLiveState) onSaveLiveState(buildSnapshot());
                      onExitGame();
                    }}
                    className="px-3.5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Back to Franchise
                  </button>
                  <button
                    onClick={() => {
                      clearAllTimers();
                      if (onDiscardSavedState) onDiscardSavedState();
                      setShowResumePrompt(false);
                      setPhaseSynced('PRE_GAME');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-red-500/30 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                  >
                    Restart Fresh
                  </button>
                </div>
                <button
                  onClick={() => {
                    setupFormation(selectedOffPlay, selectedDefPlay, ballOn);
                    setShowResumePrompt(false);
                    flashBanner('GAME RESUMED', 1500);
                  }}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Continue Game
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PRE-GAME SCREEN */}
        {phase === 'PRE_GAME' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="max-w-2xl w-full rounded-xl bg-[#131A26] border border-white/15 p-4 sm:p-5 space-y-3.5 my-auto">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-amber-400 font-medium">
                    {game.roundName ? game.roundName : `Regular Season · Week ${game.week}`}
                  </p>
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-0.5">
                    {awayTeam.city} {awayTeam.name} at {homeTeam.city} {homeTeam.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {homeTeam.stadium.name} · {homeTeam.stadium.roof} · {homeTeam.stadium.turf}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-400">Difficulty</div>
                  <div className="font-display font-bold text-lg text-amber-400">
                    {DIFFICULTY_TUNING[difficulty].label}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Difficulty Setting
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['ROOKIE', 'PRO', 'ALL_PRO', 'ALL_MADDEN'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          setDifficulty(d);
                          onDifficultyChange(d);
                        }}
                        className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                          difficulty === d
                            ? d === 'ALL_MADDEN'
                              ? 'bg-red-600/20 border-red-500 text-red-300'
                              : 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {DIFFICULTY_TUNING[d].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Quarter Length (All 4 Quarters + Overtime)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([2, 3, 5, 15] as QuarterLength[]).map((len) => (
                      <button
                        key={len}
                        onClick={() => setQuarterLength(len)}
                        className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                          quarterLength === len
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {len} Min Quarters
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {suspendedInGame.length > 0 && (
                <div className="rounded-lg bg-red-950/35 border border-red-500/30 p-2.5 text-xs">
                  <div className="font-semibold text-red-300 mb-0.5">
                    League Suspension Report (Ineligible Today)
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-slate-300">
                    {suspendedInGame.map((p) => (
                      <span key={p.id}>
                        {p.name} ({p.position}) — {p.suspensionWeeks}w ({p.suspensionReason})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-xs text-slate-400">
                  Controls: WASD / Arrows to run · 1–4 to pass · Space to snap &amp; sprint
                </p>
                <button
                  onClick={startKickoff}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Kickoff Game
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PRE-SNAP PROMPT */}
        {phase === 'PRE_SNAP' && userOnOffense && controlMode === 'PLAYER' && (
          <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-2">
            <button
              onClick={toggleFlipPlay}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold shadow-xl transition-colors ${
                selectedOffPlay.flipped
                  ? 'bg-sky-500 border-sky-400 text-slate-950'
                  : 'bg-[#0B0F17]/95 border-white/20 text-white hover:border-amber-400'
              }`}
              title="Mirror play Left ↔ Right (F)"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Flip L↔R (F)
            </button>
            <button
              onClick={snapBall}
              className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl transition-transform active:scale-95"
            >
              Snap Ball (Space) · {selectedOffPlay.name}
              {selectedOffPlay.flipped ? ' (Flipped)' : ''}
            </button>
          </div>
        )}

        {/* LIVE PASS TARGETS & MOVEMENT PAD OVERLAY */}
        {phase === 'LIVE_PLAY' && controlMode === 'PLAYER' && (
          <div className="absolute bottom-2.5 inset-x-3 flex items-end justify-between pointer-events-none">
            {userOnOffense && selectedOffPlay.category !== 'RUN' && !passThrownRef.current ? (
              <div className="flex items-center gap-1.5 pointer-events-auto bg-[#0B0F17]/90 border border-white/15 rounded-lg p-1">
                <span className="text-[11px] text-slate-400 px-1">Throw:</span>
                {selectedOffPlay.routes.map((r) => (
                  <button
                    key={r.key}
                    onClick={() => throwToReceiver(r.targetIndex)}
                    className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono-tabular font-bold text-xs"
                  >
                    [{r.key}] {r.label}
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            <div className="pointer-events-auto flex items-center gap-1 bg-[#0B0F17]/85 border border-white/15 rounded-lg p-1">
              <button
                onClick={() => nudgeCarrier(-1, 0)}
                className={`px-2 py-1 rounded text-xs ${
                  attackDir === -1 ? 'bg-emerald-600 hover:bg-emerald-500 text-white font-semibold' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                {attackDir === -1 ? '← Run' : '←'}
              </button>
              <button onClick={() => nudgeCarrier(0, -1)} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs">
                ↑
              </button>
              <button onClick={() => nudgeCarrier(0, 1)} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs">
                ↓
              </button>
              <button
                onClick={() => nudgeCarrier(1, 0)}
                className={`px-2 py-1 rounded text-xs ${
                  attackDir === 1 ? 'bg-emerald-600 hover:bg-emerald-500 text-white font-semibold' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                {attackDir === 1 ? 'Run →' : '→'}
              </button>
            </div>
          </div>
        )}

        {/* PAT / 2-PT CONVERSION OVERLAY */}
        {phase === 'PAT_CHOICE' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 max-w-md w-full text-center space-y-3">
              <h3 className="font-display font-bold text-2xl text-white">
                Touchdown {offTeam.name}! Point After Attempt
              </h3>
              <p className="text-xs text-slate-400">
                Kick the extra point (1 pt) or go for a 2-point conversion from the 2-yard line.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    if (userOnOffense && controlMode === 'PLAYER') {
                      setKickType('PAT');
                      setKickCursor(10);
                      setPhaseSynced('KICK_METER');
                    } else {
                      executeKickResult('PAT', Math.random() < 0.94, 33);
                    }
                  }}
                  className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  Kick Extra Point (1 PT)
                </button>
                <button
                  onClick={() => {
                    const success = Math.random() < 0.48;
                    if (success) {
                      addPoints(possession, 2, quarter);
                      flashBanner(`2-PT CONVERSION GOOD!`, 1800);
                      addLog(`${offTeam.abbr} converts the 2-point try!`);
                    } else {
                      flashBanner(`2-PT TRY FAILED`, 1800);
                      addLog(`${offTeam.abbr} fails the 2-point conversion.`);
                    }
                    const nextH = possession === 'home' && success ? homeScore + 2 : homeScore;
                    const nextA = possession === 'away' && success ? awayScore + 2 : awayScore;
                    if (quarter >= 5) {
                      const nextOt = otPossessionsDone + 1;
                      setOtPossessionsDone(nextOt);
                      if (nextOt >= 2 && nextH !== nextA) {
                        scheduleTimer(() => finishMatch(nextH, nextA, quarterScores, true), 1100);
                        return;
                      }
                    }
                    flipPossession(25);
                    scheduleTimer(() => setPhaseSynced('PLAY_CALL'), 1000);
                  }}
                  className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-white/10"
                >
                  Go For Two (2 PTS)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* INTERACTIVE KICK METER OVERLAY */}
        {phase === 'KICK_METER' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 max-w-md w-full text-center space-y-3">
              <h3 className="font-display font-bold text-2xl text-white">
                {kickType === 'PAT' ? 'Extra Point Attempt (33 YDS)' : `Field Goal Attempt (${100 - ballOn + 17} YDS)`}
              </h3>
              <p className="text-xs text-slate-400">
                Press Space or click Kick Now when the marker enters the green sweet spot!
              </p>
              <div className="relative h-8 rounded-lg bg-[#0B0F17] border border-white/15 overflow-hidden">
                <div
                  className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400"
                  style={{
                    left: difficulty === 'ALL_MADDEN' ? '36%' : '28%',
                    right: difficulty === 'ALL_MADDEN' ? '36%' : '28%',
                  }}
                />
                <div
                  className="absolute inset-y-0 w-1.5 bg-amber-400"
                  style={{ left: `${kickCursor}%` }}
                />
              </div>
              <button
                onClick={() => {
                  const dist = kickType === 'PAT' ? 33 : 100 - ballOn + 17;
                  const err = Math.abs(kickCursor - 50);
                  const good = err <= (difficulty === 'ALL_MADDEN' ? 14 : 22) && dist <= 62;
                  executeKickResult(kickType, good, dist);
                }}
                className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                Kick Now (Space)
              </button>
            </div>
          </div>
        )}

        {/* HALFTIME OVERLAY */}
        {phase === 'HALFTIME' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 max-w-lg w-full text-center space-y-3">
              <div className="text-xs text-amber-400 font-semibold">HALFTIME REPORT</div>
              <h3 className="font-display font-extrabold text-3xl text-white">
                {awayTeam.abbr} {awayScore} — {homeTeam.abbr} {homeScore}
              </h3>
              <p className="text-xs text-slate-400">
                {homeTeam.city} receives the opening 3rd-quarter kickoff. Timeouts reset to 3 per team.
              </p>
              <button
                onClick={() => {
                  setupFormation(defaultOffPlay, DEFENSIVE_PLAYBOOK[0], 25, { possession: 'home', quarter: 3 });
                  setPhaseSynced('PLAY_CALL');
                }}
                className="px-6 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                Start 3rd Quarter
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER SUMMARY OVERLAY */}
        {phase === 'GAME_OVER' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/92 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="rounded-xl bg-[#131A26] border border-amber-500/40 p-5 max-w-xl w-full space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-amber-400 font-semibold">
                    FINAL SCORE {quarter >= 5 ? '· OVERTIME' : ''}
                  </div>
                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-0.5">
                    {homeScore > awayScore
                      ? `${homeTeam.city} ${homeTeam.name} Win!`
                      : awayScore > homeScore
                        ? `${awayTeam.city} ${awayTeam.name} Win!`
                        : 'Final — Tie Game'}
                  </h3>
                </div>
                {game.week === 22 && <Trophy className="w-10 h-10 text-amber-400" />}
              </div>

              {/* Quarter by Quarter Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono-tabular border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="text-left py-1.5">TEAM</th>
                      {quarterScores.home.map((_, i) => (
                        <th key={i} className="text-center py-1.5">
                          {i < 4 ? `Q${i + 1}` : i === 4 ? 'OT' : `${i - 3}OT`}
                        </th>
                      ))}
                      <th className="text-right py-1.5 text-white">FINAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/5">
                      <td className="py-1.5 font-semibold text-white">{awayTeam.abbr}</td>
                      {quarterScores.away.map((s, i) => (
                        <td key={i} className="text-center py-1.5 text-slate-300">
                          {s}
                        </td>
                      ))}
                      <td className="text-right py-1.5 font-bold text-amber-400">{awayScore}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-semibold text-white">{homeTeam.abbr}</td>
                      {quarterScores.home.map((s, i) => (
                        <td key={i} className="text-center py-1.5 text-slate-300">
                          {s}
                        </td>
                      ))}
                      <td className="text-right py-1.5 font-bold text-amber-400">{homeScore}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={onExitGame}
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  Save &amp; Return to Franchise
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* LOWER COMPACT DECK: PLAYBOOK CALLER + LIVE PLAY-BY-PLAY */}
      <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Playbook Selector */}
        <div className="lg:col-span-9 rounded-xl bg-[#131A26] border border-white/10 p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {userOnOffense ? (
                <Zap className="w-4 h-4 text-amber-400" />
              ) : (
                <Shield className="w-4 h-4 text-sky-400" />
              )}
              <h3 className="font-display font-bold text-base text-white leading-none">
                {phase === 'PLAY_CALL'
                  ? userOnOffense
                    ? `Call Offensive Play (${offTeam.abbr})`
                    : `Call Defensive Coverage (${defTeam.abbr})`
                  : `Active Play: ${selectedOffPlay.name}${selectedOffPlay.flipped ? ' (Flipped)' : ''} vs ${selectedDefPlay.name}${selectedDefPlay.flipped ? ' (Flipped)' : ''}`}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(phase === 'PLAY_CALL' || (phase === 'PRE_SNAP' && controlMode === 'PLAYER')) && (
                <button
                  onClick={toggleFlipPlay}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    (phase === 'PLAY_CALL' ? playFlipped : userOnOffense ? selectedOffPlay.flipped : selectedDefPlay.flipped)
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#0B0F17] border-white/15 text-slate-200 hover:border-amber-400 hover:text-white'
                  }`}
                  title="Reverse play Left ↔ Right (Shortcut: F)"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  Flip L↔R (F)
                </button>
              )}
              {phase === 'LIVE_PLAY' && (
                <button
                  onClick={() => {
                    clearAllTimers();
                    setPhaseSynced((p) => (p === 'LIVE_PLAY' ? 'PRE_SNAP' : p));
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded border border-white/10 text-[11px] text-slate-300 hover:text-white"
                >
                  <Pause className="w-3 h-3" /> Reset Snap
                </button>
              )}

              {userOnOffense ? (
                <div className="flex items-center gap-0.5 bg-[#0B0F17] p-0.5 rounded-lg border border-white/10 text-[11px]">
                  {(['ALL', 'RUN', 'SHORT_PASS', 'DEEP_PASS', 'SPECIAL_TEAMS'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setPlayCatFilter(cat)}
                      className={`px-2 py-0.5 rounded-md whitespace-nowrap transition-colors ${
                        playCatFilter === cat ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat === 'ALL'
                        ? 'All'
                        : cat === 'RUN'
                          ? 'Run'
                          : cat === 'SHORT_PASS'
                            ? 'Quick Pass'
                            : cat === 'DEEP_PASS'
                              ? 'Deep'
                              : 'Special'}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-0.5 bg-[#0B0F17] p-0.5 rounded-lg border border-white/10 text-[11px]">
                  {(['ALL', 'ZONE', 'MAN', 'BLITZ', 'GOAL_ST'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setDefCatFilter(cat)}
                      className={`px-2 py-0.5 rounded-md whitespace-nowrap transition-colors ${
                        defCatFilter === cat ? 'bg-sky-400 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat === 'ALL'
                        ? 'All'
                        : cat === 'ZONE'
                          ? 'Zone'
                          : cat === 'MAN'
                            ? 'Man'
                            : cat === 'BLITZ'
                              ? 'Blitz'
                              : 'Goal / ST'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {userOnOffense ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-[154px] overflow-y-auto pr-1">
              {filteredOffPlays.map((rawPlay) => {
                const play = playFlipped ? mirrorOffensivePlay(rawPlay) : rawPlay;
                return (
                <button
                  key={rawPlay.id}
                  disabled={phase !== 'PLAY_CALL'}
                  onClick={() => callPlayWithCpu(play, undefined)}
                  className={`text-left p-2 rounded-lg border transition-colors ${
                    phase === 'PLAY_CALL'
                      ? 'bg-[#0B0F17] border-white/10 hover:border-amber-400/70 hover:bg-[#162030]'
                      : 'bg-[#0B0F17]/60 border-white/5 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[11px] text-white truncate">{play.name}</span>
                    <span
                      className={`text-[10px] font-mono-tabular shrink-0 ${
                        play.category === 'RUN' && play.qbKeeper ? 'text-sky-400' : 'text-amber-400'
                      }`}
                    >
                      {play.category === 'RUN'
                        ? play.qbKeeper
                          ? 'QB RUN'
                          : 'RB RUN'
                        : play.category === 'SHORT_PASS'
                          ? 'PASS'
                          : play.category === 'DEEP_PASS'
                            ? 'DEEP'
                            : 'ST'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {play.formation}{playFlipped ? ' · Flip' : ''}
                  </div>
                  {/* Compact SVG Route Diagram (mirrors live when Flip L↔R is active) */}
                  <svg viewBox="0 0 80 30" className="w-full h-6 mt-1 bg-[#14532D]/50 rounded border border-white/5">
                    <line x1="0" y1="23" x2="80" y2="23" stroke="rgba(56,189,248,0.6)" strokeWidth="1" />
                    {play.routes.map((r, i) => {
                      const baseStart = 14 + i * 16;
                      const startX = playFlipped ? 80 - baseStart : baseStart;
                      let curX = startX;
                      let curY = 23;
                      const pts = [`${curX},${curY}`];
                      r.waypoints.forEach((wp) => {
                        curX = Math.max(4, Math.min(76, startX + wp.dy * 1.4));
                        curY = Math.max(3, 23 - wp.dx * 0.7);
                        pts.push(`${curX},${curY}`);
                      });
                      return (
                        <polyline
                          key={r.key}
                          fill="none"
                          stroke={play.category === 'RUN' ? '#38BDF8' : '#FACC15'}
                          strokeWidth="1.5"
                          points={pts.join(' ')}
                        />
                      );
                    })}
                    {play.runLane && (
                      <line
                        x1="40"
                        y1="26"
                        x2={40 + play.runLane.dy * 2.2}
                        y2={8}
                        stroke="#F87171"
                        strokeWidth="2.2"
                      />
                    )}
                  </svg>
                </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2 max-h-[154px] overflow-y-auto pr-1">
              {filteredDefPlays.map((rawPlay) => {
                const play = playFlipped ? mirrorDefensivePlay(rawPlay) : rawPlay;
                return (
                <button
                  key={rawPlay.id}
                  disabled={phase !== 'PLAY_CALL'}
                  onClick={() => callPlayWithCpu(undefined, play)}
                  className={`text-left p-2 rounded-lg border transition-colors ${
                    phase === 'PLAY_CALL'
                      ? 'bg-[#0B0F17] border-white/10 hover:border-sky-400/70 hover:bg-[#162030]'
                      : 'bg-[#0B0F17]/60 border-white/5 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[11px] text-white truncate">{play.name}</span>
                    <span className="text-[10px] font-mono-tabular text-sky-400 shrink-0">
                      {play.blitzCount}R
                    </span>
                  </div>
                  <div className="text-[10px] text-sky-400/90 mt-0.5 truncate">
                    {play.formation}{playFlipped ? ' · Flip' : ''}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 line-clamp-2">{play.description}</div>
                </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Play-by-Play Ticker */}
        <div className="lg:col-span-3 rounded-xl bg-[#131A26] border border-white/10 p-3 flex flex-col max-h-[195px]">
          <h3 className="font-display font-bold text-base text-white mb-1.5 leading-none shrink-0">
            Play-by-Play Feed
          </h3>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {playLog.map((entry, idx) => (
              <div
                key={idx}
                className={`text-[11px] py-1 border-b border-white/5 ${
                  idx === 0 ? 'text-white font-medium' : 'text-slate-400'
                }`}
              >
                {entry}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* LIVE BOX SCORE MODAL (No layout height shift) */}
      {showBoxScore && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-4xl w-full rounded-xl bg-[#131A26] border border-white/15 p-5 space-y-3 max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="font-display font-bold text-xl text-white">Live Game Box Score</h3>
              <button
                onClick={() => setShowBoxScore(false)}
                className="px-3 py-1 rounded border border-white/10 text-xs text-slate-300 hover:text-white"
              >
                Close
              </button>
            </div>
            {boxEntries.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">Run plays to accumulate live player box score statistics.</p>
            ) : (
              <div className="overflow-auto">
                <table className="w-full text-xs font-mono-tabular">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="text-left py-2">PLAYER</th>
                      <th className="text-left py-2">POS</th>
                      <th className="text-right py-2">PASS YDS</th>
                      <th className="text-right py-2">PASS TD</th>
                      <th className="text-right py-2">RUSH YDS</th>
                      <th className="text-right py-2">REC / YDS</th>
                      <th className="text-right py-2">TKL</th>
                      <th className="text-right py-2">SCK / INT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {boxEntries.map((b) => (
                      <tr key={b.playerId} className="border-b border-white/5 text-slate-200">
                        <td className="py-1.5 font-sans font-medium text-white">{b.name}</td>
                        <td className="py-1.5 text-slate-400">{b.pos}</td>
                        <td className="py-1.5 text-right">{b.passYds}</td>
                        <td className="py-1.5 text-right">{b.passTD}</td>
                        <td className="py-1.5 text-right">{b.rushYds}</td>
                        <td className="py-1.5 text-right">
                          {b.rec} / {b.recYds}
                        </td>
                        <td className="py-1.5 text-right">{b.tackles}</td>
                        <td className="py-1.5 text-right">
                          {b.sacks} / {b.defInt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
