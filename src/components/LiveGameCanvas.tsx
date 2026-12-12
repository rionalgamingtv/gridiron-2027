import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  FastForward,
  Flag,
  Pause,
  Play,
  Shield,
  Shuffle,
  Timer,
  Trophy,
  Users,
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
  MatchupWeather,
  OffensivePlay,
  Player,
  Position,
  QuarterLength,
  SavedLiveGameState,
  ScheduledGame,
  Team,
  WeeklyGameplan,
} from '../types/nfl';
import { LOCKER_ROOM_POSTGAME_LOSS_IMAGE, LOCKER_ROOM_POSTGAME_WIN_IMAGE } from '../data/nfl2026Teams';
import { GameBallTrophySvg } from './LockerRoomView';
import { audioEngine } from '../utils/audioEngine';
import { getDifficultyLabel, getMatchupWeather, getTeamRoster } from '../utils/franchiseEngine';

interface LiveGameCanvasProps {
  game: ScheduledGame;
  homeTeam: Team;
  awayTeam: Team;
  userTeamId: string;
  allPlayers: Player[];
  initialDifficulty: Difficulty;
  leagueMode?: 'NFL' | 'NCAA';
  teamRanks?: Record<string, number>;
  weather?: MatchupWeather;
  weeklyGameplan?: WeeklyGameplan;
  savedState?: SavedLiveGameState | null;
  initialResumePrompt?: boolean;
  updateNotice?: string | null;
  onClearUpdateNotice?: () => void;
  onSaveLiveState?: (snapshot: SavedLiveGameState) => void;
  onDiscardSavedState?: () => void;
  onDifficultyChange: (d: Difficulty) => void;
  onSetTeamStarterOverride?: (teamId: string, position: Position, playerId: string) => void;
  onGameComplete: (result: GameResultPayload) => void;
  onEnterLockerRoom?: () => void;
  onExitGame: () => void;
}

type Phase =
  | 'PRE_GAME'
  | 'KICKOFF'
  | 'PLAY_CALL'
  | 'PRE_SNAP'
  | 'LIVE_PLAY'
  | 'PLAY_RESULT'
  | 'PENALTY_CALL'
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
  engagedTargetId?: string;
  shedUntil?: number;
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

type FoulType =
  | 'DEF_PASS_INTERFERENCE'
  | 'OFF_PASS_INTERFERENCE'
  | 'ROUGHING_THE_PASSER'
  | 'ROUGHING_THE_KICKER'
  | 'RUNNING_INTO_KICKER'
  | 'FACE_MASK_DEF'
  | 'FACE_MASK_OFF'
  | 'PERSONAL_FOUL_DEF'
  | 'PERSONAL_FOUL_OFF'
  | 'OFFENSIVE_HOLDING'
  | 'DEFENSIVE_HOLDING'
  | 'FALSE_START'
  | 'DEFENSIVE_OFFSIDE';

interface RefEntity {
  id: 'ref' | 'ump' | 'bj';
  label: 'R' | 'U' | 'BJ';
  x: number;
  y: number;
}

interface ThrownFlag {
  x: number;
  y: number;
  startX: number;
  startY: number;
  progress: number;
  spotBallOn: number; // 0..100 from offense perspective
  foulSide: 'off' | 'def';
  foulType: FoulType;
  title: string;
  yards: number;
  autoFirstDown: boolean;
  isSpotFoul?: boolean;
  isDeadBall?: boolean;
  playerName: string;
  playerJersey: number;
  nflRuleNote: string;
}

interface PlayOutcomeInput {
  type: 'TACKLE' | 'INCOMPLETE' | 'TOUCHDOWN' | 'INTERCEPTION' | 'SAFETY' | 'KICK_MISS' | 'PUNT';
  newBallOn: number; // 0..100 from offense perspective
  yardsGained: number;
  description: string;
  passerId?: string;
  receiverId?: string;
  runnerId?: string;
  tacklerId?: string;
  interceptorId?: string;
  isSack?: boolean;
  wasKickoff?: boolean;
  puntOppSpot?: number;
}

interface PendingPenaltyDecision {
  flag: ThrownFlag;
  playOutcome: PlayOutcomeInput;
  livePlaySecs: number;
  projectedHome: number;
  projectedAway: number;
  decidingTeamSide: 'home' | 'away';
  recommendAccept: boolean;
  acceptSummary: string;
  declineSummary: string;
  enforcedBallOn: number;
  enforcedDown: number;
  enforcedToGo: number;
  halfDistanceApplied: boolean;
}

const FIELD_LEN = 120;
const FIELD_WID = 53.3;

// Balanced across Rookie -> All-Madden: Rookie opens wide run lanes & softer pursuit; All-Madden tightens gaps & sheds fast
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
    olRunDrive: number;
    runBlockRadius: number;
    tackleRadius: number;
    carrierBurst: number;
    brokenTackleChance: number;
    dbRunDelay: number;
    lbRunDelay: number;
    runSummary: string;
  }
> = {
  ROOKIE: {
    label: 'Rookie',
    rushMult: 0.72,
    covTightness: 0.74,
    intChance: 0.018,
    cpuOffBoost: 0.82,
    runPursuitMult: 0.56,
    runBlockHold: 0.05,
    olRunDrive: 4.4,
    runBlockRadius: 2.7,
    tackleRadius: 0.8,
    carrierBurst: 1.24,
    brokenTackleChance: 0.48,
    dbRunDelay: 0.75,
    lbRunDelay: 0.5,
    runSummary: 'Entry level. Wide rushing seams, forgiving pass rush, generous catch windows, and extra broken-tackle cushion.',
  },
  PRO: {
    label: 'Pro',
    rushMult: 0.88,
    covTightness: 0.86,
    intChance: 0.036,
    cpuOffBoost: 0.92,
    runPursuitMult: 0.76,
    runBlockHold: 0.12,
    olRunDrive: 3.35,
    runBlockRadius: 2.25,
    tackleRadius: 0.98,
    carrierBurst: 1.12,
    brokenTackleChance: 0.28,
    dbRunDelay: 0.45,
    lbRunDelay: 0.28,
    runSummary: 'Accessible arcade-sim balance with clean running lanes, fair reaction times, and rewarding deep reads.',
  },
  ALL_PRO: {
    label: 'All-Pro',
    rushMult: 1.0,
    covTightness: 0.96,
    intChance: 0.062,
    cpuOffBoost: 1.0,
    runPursuitMult: 0.92,
    runBlockHold: 0.2,
    olRunDrive: 2.75,
    runBlockRadius: 1.95,
    tackleRadius: 1.14,
    carrierBurst: 1.04,
    brokenTackleChance: 0.16,
    dbRunDelay: 0.26,
    lbRunDelay: 0.16,
    runSummary: 'Balanced Simulation Default. Authentic NFL & College physics, disciplined pursuit angles, and realistic tight coverage.',
  },
  ALL_MADDEN: {
    label: 'All-Madden',
    rushMult: 1.12,
    covTightness: 1.08,
    intChance: 0.095,
    cpuOffBoost: 1.1,
    runPursuitMult: 1.1,
    runBlockHold: 0.32,
    olRunDrive: 2.15,
    runBlockRadius: 1.72,
    tackleRadius: 1.32,
    carrierBurst: 0.98,
    brokenTackleChance: 0.08,
    dbRunDelay: 0.1,
    lbRunDelay: 0.05,
    runSummary: 'Championship test. Disciplined gap integrity, fast edge contain, smart coverage jumps, and ruthless AI playcalling.',
  },
};

const MAX_FG_DISTANCE_YDS = 65;

function getKickSweetHalf(
  type: 'FG' | 'PAT',
  dist: number,
  difficulty: Difficulty,
  wxKickMod: number
): number {
  const base =
    type === 'PAT'
      ? difficulty === 'ALL_MADDEN'
        ? 15
        : difficulty === 'ALL_PRO'
          ? 20
          : 24
      : difficulty === 'ALL_MADDEN'
        ? dist >= 52
          ? 10
          : 14
        : dist >= 52
          ? 15
          : 22;
  return Math.max(7, base - wxKickMod);
}

function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function computeNflPenaltySpot(
  prevBallOn: number,
  endBallOn: number,
  currentDown: number,
  currentToGo: number,
  flag: ThrownFlag,
  leagueMode: 'NFL' | 'NCAA' = 'NFL'
): {
  newBallOn: number;
  newDown: number;
  newToGo: number;
  halfDistance: boolean;
} {
  // Defensive Pass Interference: NFL = Spot Foul; NCAA = Max 15 yds (or spot if < 15 yds) + Auto 1st Down
  if (flag.foulType === 'DEF_PASS_INTERFERENCE') {
    const rawSpot = Math.max(prevBallOn + 1, Math.min(99, Math.round(flag.spotBallOn)));
    const spot = leagueMode === 'NCAA' ? Math.min(99, Math.min(rawSpot, prevBallOn + 15)) : rawSpot;
    return {
      newBallOn: spot,
      newDown: 1,
      newToGo: Math.min(10, 100 - spot),
      halfDistance: false,
    };
  }

  if (flag.foulSide === 'def') {
    // RTP, Def Face Mask, Def Personal Foul add onto end of run if positive gain; else from previous spot
    const addOnFromEnd =
      flag.foulType === 'ROUGHING_THE_PASSER' ||
      flag.foulType === 'FACE_MASK_DEF' ||
      flag.foulType === 'PERSONAL_FOUL_DEF';
    const base = addOnFromEnd ? Math.max(prevBallOn, Math.min(99, endBallOn)) : prevBallOn;
    const distToGoal = 100 - base;
    const halfDist = flag.yards >= distToGoal / 2 && distToGoal > 1;
    const gain = halfDist ? Math.max(1, Math.floor(distToGoal / 2)) : Math.min(flag.yards, distToGoal - 1);
    const newBallOn = Math.max(1, Math.min(99, base + gain));

    if (flag.autoFirstDown) {
      return {
        newBallOn,
        newDown: 1,
        newToGo: Math.min(10, 100 - newBallOn),
        halfDistance: halfDist,
      };
    }
    // Offside or Running Into Kicker (5 yds): 1st down only if gained >= toGo
    const gainedFromPrev = newBallOn - prevBallOn;
    if (gainedFromPrev >= currentToGo) {
      return {
        newBallOn,
        newDown: 1,
        newToGo: Math.min(10, 100 - newBallOn),
        halfDistance: halfDist,
      };
    }
    return {
      newBallOn,
      newDown: currentDown,
      newToGo: Math.max(1, currentToGo - gainedFromPrev),
      halfDistance: halfDist,
    };
  }

  // Offensive fouls (OPI 10, Holding 10, False Start 5, Off Face Mask/Personal Foul 15)
  const useSpotOfFoul =
    flag.foulType === 'FACE_MASK_OFF' || flag.foulType === 'PERSONAL_FOUL_OFF';
  const base = useSpotOfFoul
    ? Math.max(1, Math.min(prevBallOn, Math.max(1, endBallOn)))
    : prevBallOn;
  const distToOwnGoal = base;
  const halfDist = flag.yards >= distToOwnGoal / 2 && distToOwnGoal > 1;
  const loss = halfDist ? Math.max(1, Math.floor(distToOwnGoal / 2)) : Math.min(flag.yards, distToOwnGoal - 1);
  const newBallOn = Math.max(1, Math.min(99, base - loss));
  const netRetreat = prevBallOn - newBallOn;
  return {
    newBallOn,
    newDown: currentDown,
    newToGo: Math.min(99 - newBallOn + 1, Math.max(1, currentToGo + netRetreat)),
    halfDistance: halfDist,
  };
}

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
  leagueMode = 'NFL',
  teamRanks,
  weather,
  weeklyGameplan,
  savedState,
  initialResumePrompt = false,
  updateNotice = null,
  onClearUpdateNotice,
  onSaveLiveState,
  onDiscardSavedState,
  onDifficultyChange,
  onSetTeamStarterOverride,
  onGameComplete,
  onEnterLockerRoom,
  onExitGame,
}) => {
  const isNcaa = leagueMode === 'NCAA';
  const activeWeather = useMemo(
    () => weather ?? getMatchupWeather(homeTeam, game.week, leagueMode),
    [weather, homeTeam, game.week, leagueMode]
  );
  const activeGameplan = useMemo(
    () => (weeklyGameplan && weeklyGameplan.installedWeek === game.week ? weeklyGameplan : undefined),
    [weeklyGameplan, game.week]
  );
  const awayRank = isNcaa ? teamRanks?.[awayTeam.id] ?? awayTeam.apRank ?? null : null;
  const homeRank = isNcaa ? teamRanks?.[homeTeam.id] ?? homeTeam.apRank ?? null : null;
  const resumeData = savedState && savedState.gameId === game.id ? savedState : null;
  const isUserInGame = homeTeam.id === userTeamId || awayTeam.id === userTeamId;
  const userSide: 'home' | 'away' = awayTeam.id === userTeamId ? 'away' : 'home';

  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [quarterLength, setQuarterLength] = useState<QuarterLength>(resumeData?.quarterLength ?? 3);
  const [controlMode, setControlMode] = useState<ControlMode>(resumeData?.controlMode ?? 'PLAYER');
  const [muted, setMuted] = useState(audioEngine.muted);
  const [showResumePrompt, setShowResumePrompt] = useState<boolean>(Boolean(resumeData && initialResumePrompt));

  const initialPhase: Phase = resumeData
    ? resumeData.phase === 'KICKOFF' ||
      resumeData.phase === 'PAT_CHOICE' ||
      resumeData.phase === 'KICK_METER' ||
      resumeData.phase === 'HALFTIME'
      ? resumeData.phase
      : 'PLAY_CALL'
    : 'PRE_GAME';
  const [phase, setPhase] = useState<Phase>(initialPhase);
  const [kickoffContext, setKickoffContext] = useState<'OPENING' | 'HALFTIME' | 'OVERTIME' | 'AFTER_SCORE'>('OPENING');
  const [quarter, setQuarter] = useState<number>(resumeData?.quarter ?? 1); // 5 = OT, 6 = 2OT...
  const [clockSeconds, setClockSeconds] = useState<number>(resumeData?.clockSeconds ?? 3 * 60);
  const [playClock, setPlayClock] = useState<number>(resumeData?.playClock ?? 25);
  const [twoMinWarnedQ2, setTwoMinWarnedQ2] = useState(resumeData?.twoMinWarnedQ2 ?? false);
  const [twoMinWarnedQ4, setTwoMinWarnedQ4] = useState(resumeData?.twoMinWarnedQ4 ?? false);

  const [homeScore, setHomeScore] = useState(resumeData?.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState(resumeData?.awayScore ?? 0);
  const homeScoreRef = useRef<number>(homeScore);
  const awayScoreRef = useRef<number>(awayScore);
  homeScoreRef.current = homeScore;
  awayScoreRef.current = awayScore;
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
  const homeTimeoutsRef = useRef<number>(resumeData?.homeTimeouts ?? 3);
  const awayTimeoutsRef = useRef<number>(resumeData?.awayTimeouts ?? 3);
  homeTimeoutsRef.current = homeTimeouts;
  awayTimeoutsRef.current = awayTimeouts;

  const timeoutStoppedClockRef = useRef<boolean>(false);
  const timeoutUsedDeadBallRef = useRef<boolean>(false);
  const lastHuddleRunoffRef = useRef<{ quarter: number; refundSeconds: number } | null>(null);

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
  const [playCatFilter, setPlayCatFilter] = useState<'ALL' | 'RUN' | 'SHORT_PASS' | 'MEDIUM_PASS' | 'DEEP_PASS' | 'SPECIAL_TEAMS' | 'MOVIE'>('ALL');
  const [defCatFilter, setDefCatFilter] = useState<'ALL' | 'ZONE' | 'MAN' | 'BLITZ' | 'GOAL_ST'>('ALL');
  const [playFlipped, setPlayFlipped] = useState<boolean>(false);

  const [bannerText, setBannerText] = useState<string | null>(null);
  const [playLog, setPlayLog] = useState<string[]>(
    resumeData?.playLog?.length
      ? resumeData.playLog
      : [`Welcome to ${homeTeam.stadium.name} in ${homeTeam.city} for ${awayTeam.city} at ${homeTeam.city}!`]
  );
  const [showBoxScore, setShowBoxScore] = useState(false);
  const [postGameTab, setPostGameTab] = useState<'LOCKER_ROOM' | 'BOX_SCORE'>('LOCKER_ROOM');
  const [postGameImgErr, setPostGameImgErr] = useState(false);

  // Kick meter & 2-point conversion state
  const [kickType, setKickType] = useState<'FG' | 'PAT'>(resumeData?.kickType ?? 'FG');
  const [kickCursor, setKickCursor] = useState(50);
  const kickDirRef = useRef(1);
  const [isTwoPointTry, setIsTwoPointTry] = useState<boolean>(Boolean(resumeData?.isTwoPointTry));
  const isTwoPointTryRef = useRef<boolean>(isTwoPointTry);
  isTwoPointTryRef.current = isTwoPointTry;
  const scoringLockRef = useRef<boolean>(false);
  const pendingTdClockBurnRef = useRef<number>(0);

  // Box score stats tracked per player
  const boxScoreRef = useRef<Record<string, LiveGameBoxEntry>>(resumeData?.boxScore ?? {});

  // Active eligible rosters (excluding injured, IR, and suspended players!)
  const homeActive = useMemo(() => getTeamRoster(homeTeam.id, allPlayers, false), [homeTeam.id, allPlayers]);
  const awayActive = useMemo(() => getTeamRoster(awayTeam.id, allPlayers, false), [awayTeam.id, allPlayers]);
  const unavailableInGame = useMemo(
    () =>
      allPlayers.filter(
        (p) =>
          (p.teamId === homeTeam.id || p.teamId === awayTeam.id) &&
          (p.suspensionWeeks > 0 || (p.injuryWeeks ?? 0) > 0 || Boolean(p.onInjuredReserve))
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
          completions: 0,
          attempts: 0,
          intThrown: 0,
          rushYds: 0,
          rushTD: 0,
          rec: 0,
          recYds: 0,
          recTD: 0,
          tackles: 0,
          sacks: 0,
          defInt: 0,
          fumbles: 0,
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
  const isKickoffPlayRef = useRef<boolean>(false);
  const kickoffTouchbackRef = useRef<boolean>(false);
  const kickoffReturnLaneRef = useRef<'LEFT' | 'MIDDLE' | 'RIGHT'>('MIDDLE');
  const refsRef = useRef<RefEntity[]>([]);
  const activeFlagRef = useRef<ThrownFlag | null>(null);
  const passThrowTimeRef = useRef<number>(-99);
  const userDefIdRef = useRef<string>('lb_1');
  const [pendingPenalty, setPendingPenalty] = useState<PendingPenaltyDecision | null>(null);
  const animFrameRef = useRef<number>(0);
  const dirtyCanvasRef = useRef<boolean>(true);
  const timersRef = useRef<number[]>([]);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const quarterRef = useRef<number>(quarter);
  quarterRef.current = quarter;
  const possessionRef = useRef<'home' | 'away'>(possession);
  possessionRef.current = possession;

  const setPhaseSynced = useCallback((next: Phase | ((prev: Phase) => Phase)) => {
    dirtyCanvasRef.current = true;
    setPhase((prev) => {
      const resolved = typeof next === 'function' ? (next as (p: Phase) => Phase)(prev) : next;
      phaseRef.current = resolved;
      if (resolved === 'KICK_METER' || resolved === 'PAT_CHOICE' || resolved === 'PLAY_CALL') {
        scoringLockRef.current = false;
      }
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

  const quarterScoresRef = useRef<{ home: number[]; away: number[] }>(quarterScores);
  quarterScoresRef.current = quarterScores;

  const addPoints = useCallback(
    (side: 'home' | 'away', pts: number, qtr: number): { home: number[]; away: number[] } => {
      if (side === 'home') {
        homeScoreRef.current += pts;
        setHomeScore((s) => s + pts);
      } else {
        awayScoreRef.current += pts;
        setAwayScore((s) => s + pts);
      }
      const prev = quarterScoresRef.current;
      const idx = qtr - 1;
      const h = [...prev.home];
      const a = [...prev.away];
      while (h.length <= idx) h.push(0);
      while (a.length <= idx) a.push(0);
      if (side === 'home') h[idx] += pts;
      else a[idx] += pts;
      const next = { home: h, away: a };
      quarterScoresRef.current = next;
      setQuarterScores(next);
      return next;
    },
    []
  );

  const [subOverrides, setSubOverrides] = useState<Record<string, string>>({});
  const [showSubModal, setShowSubModal] = useState<boolean>(false);

  // Pick starters by position from active roster (respecting live subs or team overrides)
  const pickOffStarters = useCallback((roster: Player[], teamId: string) => {
    const teamObj = teamId === 'home' ? homeTeam : awayTeam;
    const overrides = teamObj?.starterOverrideIds ?? {};

    const byPos = (pos: string) => roster.filter((p) => p.position === pos);
    
    const findSelected = (pos: string, fallbackIdx: number) => {
      const liveId = subOverrides[`${teamId}_${pos}`];
      if (liveId) {
        const found = roster.find((p) => p.id === liveId);
        if (found) return found;
      }
      const rosterOverrideId = overrides[pos as Position];
      if (rosterOverrideId) {
        const found = roster.find((p) => p.id === rosterOverrideId);
        if (found) return found;
      }
      const candidates = byPos(pos);
      return candidates[0] ?? roster[fallbackIdx] ?? roster[0];
    };

    const qb = findSelected('QB', 0);
    const rb = findSelected('RB', 1);

    const findReceiver = (key: string, pos: string, fallbackIdx: number) => {
      const liveId = subOverrides[`${teamId}_${key}`];
      if (liveId) {
        const found = roster.find((p) => p.id === liveId);
        if (found) return found;
      }
      const rosterOverrideId = overrides[pos as Position];
      if (rosterOverrideId) {
        const found = roster.find((p) => p.id === rosterOverrideId);
        if (found) return found;
      }
      const candidates = byPos(pos);
      return candidates[fallbackIdx] ?? candidates[0] ?? roster[fallbackIdx + 2] ?? roster[0];
    };

    const wr1 = findReceiver('WR1', 'WR', 0);
    const wr2 = findReceiver('WR2', 'WR', 1);
    const te = findSelected('TE', 4);
    const ols = byPos('OL');
    const k = findSelected('K', roster.length - 1);
    return { qb, rb, wr1, wr2, te, ols, k };
  }, [subOverrides, homeTeam, awayTeam]);

  const pickDefStarters = useCallback((roster: Player[], teamId: string) => {
    const teamObj = teamId === 'home' ? homeTeam : awayTeam;
    const overrides = teamObj?.starterOverrideIds ?? {};

    const getDefGroup = (pos: string) => {
      const liveId = subOverrides[`${teamId}_${pos}`];
      const rosterOverrideId = overrides[pos as Position];
      const candidates = roster.filter((p) => p.position === pos);
      if (liveId || rosterOverrideId) {
        const overridePlayer = roster.find((p) => p.id === (liveId || rosterOverrideId));
        if (overridePlayer) {
          return [overridePlayer, ...candidates.filter((p) => p.id !== overridePlayer.id)];
        }
      }
      return candidates;
    };

    const dls = getDefGroup('DL');
    const lbs = getDefGroup('LB');
    const cbs = getDefGroup('CB');
    const ss = getDefGroup('S');
    return { dls, lbs, cbs, ss, fallback: roster };
  }, [subOverrides, homeTeam, awayTeam]);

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

      const off = pickOffStarters(offRoster, effPoss);
      const def = pickDefStarters(defRoster, effPoss === 'home' ? 'away' : 'home');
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
      const isShotgun =
        offPlay.formation.includes('Shotgun') ||
        offPlay.category === 'DEEP_PASS' ||
        offPlay.id === 'st_fake_fg_pass';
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
        const isTeRunBlocker =
          offPlay.category === 'RUN' && sp.id === 'te' && offPlay.id !== 'run_hb_draw';
        const wps =
          !isTeRunBlocker && route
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
          routeIndex: isTeRunBlocker ? undefined : sp.idx,
          routeKey: isTeRunBlocker ? undefined : route?.key,
          waypoints: wps,
          waypointIdx: 0,
          isBlocker: isTeRunBlocker ? true : undefined,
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
        defPlay.idType === 'MAN_BLITZ' ||
        defPlay.idType === 'COVER_1' ||
        defPlay.idType === 'COVER_2_MAN' ||
        defPlay.idType === 'COVER_0_MAN' ||
        defPlay.idType === 'ZERO_BLITZ';
      [-5.5, 0, 5.5].forEach((dy, idx) => {
        const lb = getDefPlayer(def.lbs, idx);
        const blitz =
          (defPlay.idType === 'MAN_BLITZ' && idx !== 1) ||
          defPlay.idType === 'ZERO_BLITZ' ||
          (defPlay.idType === 'DOUBLE_A_BLITZ' && (idx === 0 || idx === 1)) ||
          (defPlay.idType === 'BEAR_46' && (idx === 0 || idx === 2)) ||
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
          x: clampFieldX(
            losX +
              (defPlay.idType === 'GOAL_LINE'
                ? 3.2
                : defPlay.idType === 'BEAR_46'
                  ? 3.4
                  : defPlay.idType === 'DOUBLE_A_BLITZ'
                    ? 2.8
                    : defPlay.idType === 'PREVENT'
                      ? 7.5
                      : 4.8) *
                dir
          ),
          y:
            defPlay.idType === 'DOUBLE_A_BLITZ' && idx !== 2
              ? midY + (idx === 0 ? -1.8 : 1.8) * defDir
              : midY + dy * defDir,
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
          x: clampFieldX(
            losX +
              (defPlay.idType === 'GOAL_LINE'
                ? 6
                : defPlay.idType === 'COVER_0_MAN'
                  ? 9
                  : defPlay.idType === 'COVER_2_MAN'
                    ? 16
                    : defPlay.idType === 'PREVENT'
                      ? 19
                      : 13) *
                dir
          ),
          y: defPlay.idType === 'COVER_1' || defPlay.idType === 'COVER_0_MAN' || defPlay.idType === 'BEAR_46' ? midY : midY - 8 * defDir,
          vx: 0,
          vy: 0,
          spd: 7.2 + ((s1?.spd ?? 88) - 80) * 0.08,
          ovr: s1?.ovr ?? 83,
          isRusher: defPlay.idType === 'ZERO_BLITZ',
          zonePos: {
            x: clampFieldX(losX + (defPlay.idType === 'PREVENT' ? 27 : defPlay.idType === 'COVER_2_MAN' ? 22 : 20) * dir),
            y: defPlay.idType === 'COVER_1' || defPlay.idType === 'COVER_0_MAN' || defPlay.idType === 'BEAR_46' ? midY : midY - 10 * defDir,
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
              (defPlay.idType === 'GOAL_LINE' || defPlay.idType === 'BEAR_46'
                ? 6.2
                : defPlay.idType === 'NICKEL_BLITZ'
                  ? 5.8
                  : defPlay.idType === 'COVER_1' || defPlay.idType === 'ZERO_BLITZ' || defPlay.idType === 'COVER_0_MAN'
                    ? 7.5
                    : defPlay.idType === 'COVER_2_MAN'
                      ? 16
                      : defPlay.idType === 'PREVENT'
                        ? 18
                        : 12) *
                dir
          ),
          y: defPlay.idType === 'NICKEL_BLITZ' ? midY + 11 * defDir : midY + 8 * defDir,
          vx: 0,
          vy: 0,
          spd: 7.1 + ((s2?.spd ?? 87) - 80) * 0.08,
          ovr: s2?.ovr ?? 82,
          isRusher: defPlay.idType === 'ZERO_BLITZ' || defPlay.idType === 'NICKEL_BLITZ',
          assignedTargetId:
            defPlay.idType === 'COVER_1'
              ? 'te'
              : defPlay.idType === 'COVER_0_MAN'
                ? 'wr3'
                : undefined,
          zonePos: {
            x: clampFieldX(losX + (defPlay.idType === 'PREVENT' ? 26 : defPlay.idType === 'COVER_2_MAN' ? 22 : 18) * dir),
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
      passThrowTimeRef.current = -99;
      isKickoffPlayRef.current = false;
      kickoffTouchbackRef.current = false;
      activeFlagRef.current = null;
      userDefIdRef.current = 'lb_1';
      refsRef.current = [
        { id: 'ref', label: 'R', x: clampFieldX(losX - 11.5 * dir), y: midY - 5.5 * dir },
        { id: 'ump', label: 'U', x: clampFieldX(losX + 6.2 * dir), y: midY + 1.5 },
        { id: 'bj', label: 'BJ', x: clampFieldX(losX + 20 * dir), y: midY },
      ];
      dirtyCanvasRef.current = true;
    },
    [possession, quarter, homeActive, awayActive, pickOffStarters, pickDefStarters]
  );

  // Build 11v11 Kickoff Formation (team 'off' = Return Team advancing along dir; team 'def' = Coverage Team at 35)
  const setupKickoffFormation = useCallback(
    (receivingSide: 'home' | 'away', targetQuarter: number) => {
      const dir = getAttackDir(receivingSide, targetQuarter);
      playDirRef.current = dir;
      const midY = FIELD_WID / 2;

      const recRoster = receivingSide === 'home' ? homeActive : awayActive;
      const kickRoster = receivingSide === 'home' ? awayActive : homeActive;

      const returners = [...recRoster.filter((p) => p.position === 'WR' || p.position === 'RB')].sort(
        (a, b) => b.spd - a.spd
      );
      const krPlayer = returners[0] ?? recRoster[0];
      const recBlockers = recRoster.filter(
        (p) => p.id !== krPlayer?.id && (p.position === 'TE' || p.position === 'LB' || p.position === 'OL' || p.position === 'RB' || p.position === 'WR')
      );

      const kickerPlayer = kickRoster.find((p) => p.position === 'K') ?? kickRoster[kickRoster.length - 1] ?? kickRoster[0];
      const covPool = kickRoster.filter(
        (p) => p.id !== kickerPlayer?.id && (p.position === 'CB' || p.position === 'S' || p.position === 'LB' || p.position === 'WR' || p.position === 'RB')
      );

      const entities: FieldEntity[] = [];

      // Deep Kick Returner
      entities.push({
        id: 'kr',
        role: krPlayer?.position ?? 'WR',
        jersey: krPlayer?.jersey ?? 81,
        name: krPlayer?.name ?? 'Kick Returner',
        playerId: krPlayer?.id ?? 'kr',
        team: 'off',
        x: ballOnToFieldX(4, dir),
        y: midY,
        vx: 0,
        vy: 0,
        spd: 7.1 + ((krPlayer?.spd ?? 90) - 80) * 0.09,
        ovr: krPlayer?.ovr ?? 82,
        hasBall: false,
      });

      // 2 Upbacks, 3 Mid-Wedge, 5 Front Line = 10 Return Blockers
      const blockerSpots: { id: string; ballOn: number; dy: number }[] = [
        { id: 'up1', ballOn: 18, dy: -8 },
        { id: 'up2', ballOn: 18, dy: 8 },
        { id: 'wd1', ballOn: 30, dy: -12 },
        { id: 'wd2', ballOn: 30, dy: 0 },
        { id: 'wd3', ballOn: 30, dy: 12 },
        { id: 'fl1', ballOn: 45, dy: -18 },
        { id: 'fl2', ballOn: 45, dy: -9 },
        { id: 'fl3', ballOn: 45, dy: 0 },
        { id: 'fl4', ballOn: 45, dy: 9 },
        { id: 'fl5', ballOn: 45, dy: 18 },
      ];
      blockerSpots.forEach((sp, idx) => {
        const bp = recBlockers[idx % Math.max(1, recBlockers.length)] ?? recRoster[idx % recRoster.length];
        entities.push({
          id: sp.id,
          role: bp?.position ?? 'TE',
          jersey: bp?.jersey ?? 40 + idx,
          name: bp?.name ?? 'Blocker',
          playerId: bp?.id ?? sp.id,
          team: 'off',
          x: ballOnToFieldX(sp.ballOn, dir),
          y: Math.max(3, Math.min(FIELD_WID - 3, midY + sp.dy)),
          vx: 0,
          vy: 0,
          spd: 6.2 + ((bp?.spd ?? 80) - 72) * 0.08,
          ovr: bp?.ovr ?? 77,
          isBlocker: true,
        });
      });

      // Kicker at kicking team's 32-yd line (ballOn = 68)
      entities.push({
        id: 'kicker',
        role: 'K',
        jersey: kickerPlayer?.jersey ?? 7,
        name: kickerPlayer?.name ?? 'Kicker',
        playerId: kickerPlayer?.id ?? 'kicker',
        team: 'def',
        x: ballOnToFieldX(68, dir),
        y: midY,
        vx: 0,
        vy: 0,
        spd: 5.8,
        ovr: kickerPlayer?.ovr ?? 80,
        isRusher: true,
      });

      // 10 Coverage Gunners across kicking team's 35-yd line (ballOn = 65)
      [-21, -16.5, -12, -7.5, -3.5, 3.5, 7.5, 12, 16.5, 21].forEach((dy, idx) => {
        const cp = covPool[idx % Math.max(1, covPool.length)] ?? kickRoster[idx % kickRoster.length];
        entities.push({
          id: `cov_${idx}`,
          role: cp?.position ?? 'CB',
          jersey: cp?.jersey ?? 20 + idx,
          name: cp?.name ?? 'Coverage',
          playerId: cp?.id ?? `cov_${idx}`,
          team: 'def',
          x: ballOnToFieldX(65, dir),
          y: Math.max(2.5, Math.min(FIELD_WID - 2.5, midY + dy)),
          vx: 0,
          vy: 0,
          spd: 6.8 + ((cp?.spd ?? 85) - 75) * 0.08,
          ovr: cp?.ovr ?? 79,
          isRusher: true,
        });
      });

      const teeX = ballOnToFieldX(65, dir);
      entitiesRef.current = entities;
      ballRef.current = {
        x: teeX,
        y: midY,
        z: 0,
        inAir: false,
        isKick: false,
        startX: teeX,
        startY: midY,
        targetX: teeX,
        targetY: midY,
        progress: 0,
        duration: 1.8,
      };
      passThrownRef.current = false;
      handoffDoneRef.current = true;
      tackleImmunityUntilRef.current = 0;
      playStartBallOnRef.current = 4;
      playElapsedRef.current = 0;
      passThrowTimeRef.current = -99;
      isKickoffPlayRef.current = false;
      kickoffTouchbackRef.current = false;
      activeFlagRef.current = null;
      userDefIdRef.current = 'cov_4';
      refsRef.current = [
        { id: 'ref', label: 'R', x: clampFieldX(ballOnToFieldX(14, dir)), y: midY - 7 },
        { id: 'ump', label: 'U', x: clampFieldX(ballOnToFieldX(40, dir)), y: midY + 14 },
        { id: 'bj', label: 'BJ', x: clampFieldX(ballOnToFieldX(55, dir)), y: midY - 14 },
      ];
      dirtyCanvasRef.current = true;
    },
    [homeActive, awayActive]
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
        ? (best.attempts ?? 0) > 0 || best.passYds > 0
          ? `${best.completions ?? 0}/${best.attempts ?? 0} · ${best.passYds} PASS YDS, ${best.passTD} TD`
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
      // NCAA Overtime has no game clock (possessions decide periods)
      if (isNcaa && quarter >= 5) {
        return;
      }
      const nextClock = Math.max(0, clockSeconds - secondsUsed);

      // Two-Minute Warning / NCAA 2-Minute Timeout check in Q2 and Q4
      if (quarterLength >= 3) {
        const warnThreshold = quarterLength === 15 ? 120 : 60;
        if (quarter === 2 && !twoMinWarnedQ2 && clockSeconds > warnThreshold && nextClock <= warnThreshold) {
          setTwoMinWarnedQ2(true);
          setClockSeconds(warnThreshold);
          flashBanner(isNcaa ? '2-MINUTE TIMEOUT (Q2)' : 'TWO-MINUTE WARNING', 2000);
          addLog(
            isNcaa
              ? 'NCAA Rule 3-3-7: Official Two-Minute Timeout in the 2nd Quarter.'
              : 'Official Timeout: Two-Minute Warning in the 2nd Quarter.'
          );
          audioEngine.playWhistle(true);
          return;
        }
        if (quarter === 4 && !twoMinWarnedQ4 && clockSeconds > warnThreshold && nextClock <= warnThreshold) {
          setTwoMinWarnedQ4(true);
          setClockSeconds(warnThreshold);
          flashBanner(isNcaa ? '2-MINUTE TIMEOUT (Q4)' : 'TWO-MINUTE WARNING', 2000);
          addLog(
            isNcaa
              ? 'NCAA Rule 3-3-7: Official Two-Minute Timeout in the 4th Quarter.'
              : 'Official Timeout: Two-Minute Warning in the 4th Quarter.'
          );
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
      lastHuddleRunoffRef.current = null;
      timeoutStoppedClockRef.current = false;
      timeoutUsedDeadBallRef.current = false;
      if (quarter === 1) {
        quarterRef.current = 2;
        setQuarter(2);
        setClockSeconds(quarterLength * 60);
        flashBanner('END OF Q1 · SWITCH SIDES', 1800);
        addLog('End of Q1 — Teams switch end zones.');
      } else if (quarter === 2) {
        quarterRef.current = 3;
        setQuarter(3);
        setClockSeconds(quarterLength * 60);
        setHomeTimeouts(3);
        setAwayTimeouts(3);
        homeTimeoutsRef.current = 3;
        awayTimeoutsRef.current = 3;
        possessionRef.current = 'home';
        setPossession('home');
        setBallOn(65);
        setDown(1);
        setToGo(10);
        setPhaseSynced('HALFTIME');
        addLog('HALFTIME! Second half kickoff goes to the Home team. Timeouts reset to 3 per team.');
      } else if (quarter === 3) {
        quarterRef.current = 4;
        setQuarter(4);
        setClockSeconds(quarterLength * 60);
        flashBanner('Q4 · SWITCH SIDES', 1800);
        addLog('End of Q3 — Teams switch end zones for the 4th Quarter.');
      } else if (quarter === 4) {
        if (curHome !== curAway) {
          finishMatch(curHome, curAway, curQScores, false);
        } else if (isNcaa) {
          // NCAA College Overtime: Untimed matched possessions from the opponent's 25-yard line!
          const firstOtSide: 'home' | 'away' = Math.random() > 0.5 ? 'away' : 'home';
          const otScores = { home: [...curQScores.home], away: [...curQScores.away] };
          while (otScores.home.length < 5) otScores.home.push(0);
          while (otScores.away.length < 5) otScores.away.push(0);
          quarterScoresRef.current = otScores;
          setQuarterScores(otScores);

          quarterRef.current = 5;
          setQuarter(5);
          setClockSeconds(0);
          setHomeTimeouts(1);
          setAwayTimeouts(1);
          homeTimeoutsRef.current = 1;
          awayTimeoutsRef.current = 1;
          possessionRef.current = firstOtSide;
          setPossession(firstOtSide);
          setOtFirstTeam(firstOtSide);
          setOtPossessionsDone(0);
          setBallOn(75); // Opponent's 25-yard line
          setDown(1);
          setToGo(10);
          flashBanner('NCAA OVERTIME · 25-YARD LINE!', 2600);
          addLog(
            `COLLEGE OVERTIME! Tied ${curAway}-${curHome} after Q4. ${
              firstOtSide === 'home' ? homeTeam.abbr : awayTeam.abbr
            } begins 1st & 10 from the opponent's 25-yard line (matched possessions)!`
          );
          setPhaseSynced('PLAY_CALL');
        } else {
          // NFL Sudden-Death Overtime (first FG or TD wins)
          const firstOtSide: 'home' | 'away' = Math.random() > 0.5 ? 'away' : 'home';
          const otScores = {
            home: [...curQScores.home],
            away: [...curQScores.away],
          };
          while (otScores.home.length < 5) otScores.home.push(0);
          while (otScores.away.length < 5) otScores.away.push(0);
          quarterScoresRef.current = otScores;
          setQuarterScores(otScores);

          quarterRef.current = 5;
          setQuarter(5);
          setClockSeconds(Math.min(10 * 60, quarterLength * 60));
          setHomeTimeouts(2);
          setAwayTimeouts(2);
          homeTimeoutsRef.current = 2;
          awayTimeoutsRef.current = 2;
          possessionRef.current = firstOtSide;
          setPossession(firstOtSide);
          setOtFirstTeam(firstOtSide);
          setOtPossessionsDone(0);
          setBallOn(65);
          setDown(1);
          setToGo(10);
          setKickoffContext('OVERTIME');
          setupKickoffFormation(firstOtSide, 5);
          flashBanner('OVERTIME · FIRST SCORE WINS!', 2600);
          addLog(
            `SUDDEN-DEATH OVERTIME! Tied ${curAway}-${curHome} after Q4. ${firstOtSide === 'home' ? homeTeam.abbr : awayTeam.abbr} wins the toss and receives — first Field Goal or Touchdown wins!`
          );
          setPhaseSynced('KICKOFF');
        }
      } else {
        // End of an NFL Overtime period (quarter >= 5)
        if (curHome !== curAway) {
          finishMatch(curHome, curAway, curQScores, true);
        } else {
          const nextQ = quarter + 1;
          const nextOtScores = {
            home: [...curQScores.home],
            away: [...curQScores.away],
          };
          while (nextOtScores.home.length < nextQ) nextOtScores.home.push(0);
          while (nextOtScores.away.length < nextQ) nextOtScores.away.push(0);
          quarterScoresRef.current = nextOtScores;
          setQuarterScores(nextOtScores);

          quarterRef.current = nextQ;
          setQuarter(nextQ);
          setClockSeconds(Math.min(10 * 60, quarterLength * 60));
          if (nextQ % 2 === 1) {
            setHomeTimeouts(2);
            setAwayTimeouts(2);
            homeTimeoutsRef.current = 2;
            awayTimeoutsRef.current = 2;
          }
          flashBanner(`OVERTIME PERIOD ${quarter - 3} · SUDDEN DEATH`, 2200);
          addLog(`Sudden-Death Overtime continues into ${quarter - 3}OT — first Field Goal or Touchdown wins!`);
        }
      }
    },
    [
      isNcaa,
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
      setupKickoffFormation,
      setPhaseSynced,
    ]
  );

  // Enter Kickoff phase cleanly (opening game, halftime, OT, or after TD / made FG)
  const beginKickoff = useCallback(
    (
      receivingSide: 'home' | 'away',
      targetQuarter: number,
      reason: 'OPENING' | 'HALFTIME' | 'OVERTIME' | 'AFTER_SCORE'
    ) => {
      clearAllTimers();
      isKickoffPlayRef.current = false;
      kickoffTouchbackRef.current = false;
      lastHuddleRunoffRef.current = null;
      timeoutStoppedClockRef.current = false;
      timeoutUsedDeadBallRef.current = false;
      possessionRef.current = receivingSide;
      setPossession(receivingSide);
      setBallOn(65);
      setDown(1);
      setToGo(10);
      setPlayClock(25);
      setKickoffContext(reason);
      setupKickoffFormation(receivingSide, targetQuarter);
      setPhaseSynced('KICKOFF');
    },
    [clearAllTimers, setupKickoffFormation, setPhaseSynced]
  );

  // Launch the kickoff from the tee into live flight & return
  const launchKickoff = useCallback(
    (style: 'DEEP' | 'HIGH' | 'SQUIB', returnLane: 'LEFT' | 'MIDDLE' | 'RIGHT' = 'MIDDLE') => {
      if (phaseRef.current !== 'KICKOFF') return;
      clearAllTimers();
      isKickoffPlayRef.current = true;
      playElapsedRef.current = 0;
      handoffDoneRef.current = true;
      passThrownRef.current = false;
      tackleImmunityUntilRef.current = 0;
      lastHuddleRunoffRef.current = null;
      timeoutStoppedClockRef.current = false;
      timeoutUsedDeadBallRef.current = false;
      kickoffReturnLaneRef.current = returnLane;

      const curPoss = possessionRef.current;
      const curQ = quarterRef.current;
      const dir = getAttackDir(curPoss, curQ);
      const kickTeam = curPoss === 'home' ? awayTeam : homeTeam;
      const recTeam = curPoss === 'home' ? homeTeam : awayTeam;

      let targetBallOn = 2;
      let duration = 2.0;
      let targetEntityId = 'kr';
      let targetY = FIELD_WID / 2 + (Math.random() - 0.5) * 14;
      let touchback = false;

      if (style === 'SQUIB') {
        targetBallOn = 18 + Math.random() * 10;
        duration = 0.95;
        targetEntityId = 'up1';
        const up = entitiesRef.current.find((e) => e.id === 'up1');
        if (up) targetY = up.y;
      } else if (style === 'HIGH') {
        targetBallOn = 5 + Math.random() * 9;
        duration = 1.75;
      } else {
        targetBallOn = -4 + Math.random() * 12;
        duration = 2.05;
        if (targetBallOn <= -0.5 && Math.random() < 0.65) {
          touchback = true;
        }
      }

      kickoffTouchbackRef.current = touchback;
      const teeX = ballOnToFieldX(65, dir);
      const landingX = clampFieldX(ballOnToFieldX(targetBallOn, dir));
      const clampedY = Math.max(4, Math.min(FIELD_WID - 4, targetY));

      ballRef.current = {
        x: teeX,
        y: FIELD_WID / 2,
        z: 0,
        inAir: true,
        isKick: true,
        startX: teeX,
        startY: FIELD_WID / 2,
        targetX: landingX,
        targetY: clampedY,
        progress: 0,
        duration,
        targetEntityId,
      };

      audioEngine.playKick();
      setPhaseSynced('LIVE_PLAY');
      flashBanner('KICKOFF!', 1200);
      addLog(
        `${kickTeam.abbr} kicks off (${style === 'SQUIB' ? 'squib kick' : style === 'HIGH' ? 'high sky kick' : 'deep boom'}) toward ${recTeam.abbr}!`
      );
    },
    [clearAllTimers, homeTeam, awayTeam, setPhaseSynced, flashBanner, addLog]
  );

  // Complete a kickoff touchback directly to 1st & 10 at the 25
  const setTouchbackSpot = useCallback(() => {
    setBallOn(25);
    setDown(1);
    setToGo(10);
    setPhaseSynced('PLAY_CALL');
  }, [setPhaseSynced]);

  // Throw a visible yellow penalty flag from the nearest official
  const throwPenaltyFlag = useCallback(
    (spec: Omit<ThrownFlag, 'x' | 'y' | 'startX' | 'startY' | 'progress'> & { refId: 'ref' | 'ump' | 'bj'; fieldX: number; fieldY: number }) => {
      if (activeFlagRef.current) return;
      const official = refsRef.current.find((r) => r.id === spec.refId) ?? refsRef.current[0];
      const startX = official ? official.x : spec.fieldX - 6;
      const startY = official ? official.y : spec.fieldY - 4;
      activeFlagRef.current = {
        x: spec.fieldX,
        y: spec.fieldY,
        startX,
        startY,
        progress: 0,
        spotBallOn: spec.spotBallOn,
        foulSide: spec.foulSide,
        foulType: spec.foulType,
        title: spec.title,
        yards: spec.yards,
        autoFirstDown: spec.autoFirstDown,
        isSpotFoul: spec.isSpotFoul,
        isDeadBall: spec.isDeadBall,
        playerName: spec.playerName,
        playerJersey: spec.playerJersey,
        nflRuleNote: spec.nflRuleNote,
      };
      dirtyCanvasRef.current = true;
      audioEngine.playPenaltyFlag();
      flashBanner('FLAG ON THE PLAY', 1700);
    },
    [flashBanner]
  );

  // Switch controlled defender on Defense to the player closest to the ball
  const switchUserDefender = useCallback(() => {
    if (userOnOffense || controlMode !== 'PLAYER') return;
    if (phaseRef.current !== 'PRE_SNAP' && phaseRef.current !== 'LIVE_PLAY') return;
    const entities = entitiesRef.current;
    const targetRef = entities.find((e) => e.hasBall) ?? ballRef.current;
    let best: FieldEntity | null = null;
    let bestDist = Infinity;
    for (const ent of entities) {
      if (ent.team !== 'def' || ent.id === userDefIdRef.current) continue;
      const d = Math.hypot(ent.x - targetRef.x, ent.y - targetRef.y);
      if (d < bestDist) {
        bestDist = d;
        best = ent;
      }
    }
    if (best) {
      userDefIdRef.current = best.id;
      dirtyCanvasRef.current = true;
    }
  }, [userOnOffense, controlMode]);

  // Call a team timeout (3 per half, 2 per OT) — stops the clock and prevents huddle runoff
  const handleCallTimeout = useCallback(
    (side: 'home' | 'away') => {
      const curPhase = phaseRef.current;
      if (curPhase !== 'PLAY_CALL' && curPhase !== 'PRE_SNAP' && curPhase !== 'PLAY_RESULT') return;
      const avail = side === 'home' ? homeTimeoutsRef.current : awayTimeoutsRef.current;
      if (avail <= 0 || timeoutUsedDeadBallRef.current) return;

      const remaining = avail - 1;
      if (side === 'home') {
        homeTimeoutsRef.current = remaining;
        setHomeTimeouts(remaining);
      } else {
        awayTimeoutsRef.current = remaining;
        setAwayTimeouts(remaining);
      }

      timeoutUsedDeadBallRef.current = true;
      setPlayClock(25);

      if (curPhase === 'PLAY_RESULT') {
        timeoutStoppedClockRef.current = true;
      } else {
        if (lastHuddleRunoffRef.current && lastHuddleRunoffRef.current.quarter === quarter) {
          const refund = lastHuddleRunoffRef.current.refundSeconds;
          lastHuddleRunoffRef.current = null;
          setClockSeconds((c) => Math.min(quarterLength * 60, c + refund));
        }
        if (curPhase === 'PRE_SNAP' && (!userOnOffense || controlMode === 'COACH')) {
          clearAllTimers();
          setPhaseSynced('PLAY_CALL');
        }
      }

      const tTeam = side === 'home' ? homeTeam : awayTeam;
      audioEngine.playWhistle(true);
      flashBanner(`TIMEOUT · ${tTeam.abbr} (${remaining} LEFT)`, 1900);
      addLog(`${tTeam.abbr} calls Timeout (${remaining} remaining${quarter >= 5 ? ' in OT' : ' in half'}).`);
    },
    [quarter, quarterLength, userOnOffense, controlMode, clearAllTimers, setPhaseSynced, homeTeam, awayTeam, flashBanner, addLog]
  );

  // NCAA Matched-Possession Overtime handler (1OT/2OT from 25-yd line, 3OT+ alternating 2-pt shootout from 3-yd line)
  const advanceNcaaOtPossession = useCallback(
    (projH: number, projA: number, curQScores: { home: number[]; away: number[] }): boolean => {
      const nextCount = otPossessionsDone + 1;
      setOtPossessionsDone(nextCount);
      if (nextCount % 2 === 1) {
        // Second team gets matching possession
        const nextSide: 'home' | 'away' = possession === 'home' ? 'away' : 'home';
        const nextAbbr = nextSide === 'home' ? homeTeam.abbr : awayTeam.abbr;
        const spot = quarter >= 7 ? 97 : 75;
        flipPossession(spot);
        if (quarter >= 7) {
          setDown(4);
          setToGo(3);
          flashBanner(`${nextAbbr} · 2-PT SHOOTOUT TRY!`, 2100);
          addLog(`NCAA ${quarter - 4}OT Shootout: ${nextAbbr} gets one 2-pt attempt from the 3-yard line.`);
        } else {
          flashBanner(`${nextAbbr} OT DRIVE · 25-YD LINE`, 2100);
          addLog(`NCAA Overtime: ${nextAbbr} takes over 1st & 10 at the opponent's 25-yard line.`);
        }
        return false;
      }

      // Both teams finished an equal possession in this OT period
      if (projH !== projA) {
        flashBanner(`OVERTIME FINAL! ${projH > projA ? homeTeam.abbr : awayTeam.abbr} WINS!`, 2600);
        addLog(
          `NCAA Overtime Final after ${quarter === 5 ? 'OT' : `${quarter - 4}OT`}: ${awayTeam.abbr} ${projA} – ${homeTeam.abbr} ${projH}!`
        );
        scheduleTimer(() => finishMatch(projH, projA, curQScores, true), 1200);
        return true;
      }

      // Tied after matched pair -> advance to next NCAA OT period!
      const nextQ = quarter + 1;
      const nextOtScores = { home: [...curQScores.home], away: [...curQScores.away] };
      while (nextOtScores.home.length < nextQ) nextOtScores.home.push(0);
      while (nextOtScores.away.length < nextQ) nextOtScores.away.push(0);
      quarterScoresRef.current = nextOtScores;
      setQuarterScores(nextOtScores);

      quarterRef.current = nextQ;
      setQuarter(nextQ);
      setHomeTimeouts(1);
      setAwayTimeouts(1);
      homeTimeoutsRef.current = 1;
      awayTimeoutsRef.current = 1;

      const nextFirst: 'home' | 'away' = otFirstTeam === 'home' ? 'away' : 'home';
      setOtFirstTeam(nextFirst);
      possessionRef.current = nextFirst;
      setPossession(nextFirst);
      const nextSpot = nextQ >= 7 ? 97 : 75;
      setBallOn(nextSpot);
      setDown(nextQ >= 7 ? 4 : 1);
      setToGo(nextQ >= 7 ? 3 : 10);

      const firstAbbr = nextFirst === 'home' ? homeTeam.abbr : awayTeam.abbr;
      if (nextQ === 6) {
        flashBanner('2OT · MANDATORY 2-PT CONVERSIONS!', 2600);
        addLog(`Double Overtime (2OT)! Tied ${projA}-${projH}. ${firstAbbr} starts at the 25 — 2-pt try mandatory after TD!`);
      } else {
        flashBanner(`${nextQ - 4}OT · 2-PT SHOOTOUT AT 3-YD LINE!`, 2600);
        addLog(`NCAA ${nextQ - 4}OT Alternating 2-Point Shootout! ${firstAbbr} gets 1 try from the 3-yard line.`);
      }
      return false;
    },
    [
      otPossessionsDone,
      possession,
      homeTeam.abbr,
      awayTeam.abbr,
      quarter,
      otFirstTeam,
      flipPossession,
      flashBanner,
      addLog,
      scheduleTimer,
      finishMatch,
    ]
  );

  // Finalize an outcome cleanly without active flags
  const commitCleanOutcome = useCallback(
    (outcome: PlayOutcomeInput, livePlaySecs: number, allowCpuTimeout: boolean) => {
      let projectedHome = homeScore;
      let projectedAway = awayScore;

      const schedulePostPlayClockAdvance = (burnSecs: number, projH: number, projA: number, delayMs: number, allowTo: boolean) => {
        scheduleTimer(() => {
          let effectiveBurn = burnSecs;
          if (
            allowTo &&
            outcome.type !== 'INCOMPLETE' &&
            !timeoutStoppedClockRef.current &&
            !timeoutUsedDeadBallRef.current &&
            isUserInGame
          ) {
            const cpuSide: 'home' | 'away' = userSide === 'home' ? 'away' : 'home';
            const cpuAvail = cpuSide === 'home' ? homeTimeoutsRef.current : awayTimeoutsRef.current;
            const cpuPts = cpuSide === 'home' ? projH : projA;
            const usrPts = userSide === 'home' ? projH : projA;
            const cpuDiff = cpuPts - usrPts;
            const isEndHalfOrGame = quarter === 2 || quarter >= 4;
            const cpuHasBall = possession === cpuSide;
            const cpuWantsTo =
              isEndHalfOrGame &&
              cpuAvail > 0 &&
              clockSeconds <= 75 &&
              clockSeconds > livePlaySecs &&
              ((cpuHasBall && cpuDiff <= 0 && cpuDiff >= -10) ||
                (!cpuHasBall && cpuDiff < 0 && cpuDiff >= -16));
            if (cpuWantsTo) {
              handleCallTimeout(cpuSide);
            }
          }

          if (timeoutStoppedClockRef.current) {
            effectiveBurn = outcome.type === 'INCOMPLETE' ? 4 : livePlaySecs;
            lastHuddleRunoffRef.current = null;
          } else if (
            outcome.type !== 'INCOMPLETE' &&
            effectiveBurn > livePlaySecs &&
            clockSeconds - effectiveBurn > 0
          ) {
            lastHuddleRunoffRef.current = { quarter, refundSeconds: effectiveBurn - livePlaySecs };
          } else {
            lastHuddleRunoffRef.current = null;
          }
          timeoutStoppedClockRef.current = false;
          advanceClockAndQuarter(effectiveBurn, projH, projA, quarterScoresRef.current);
          setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' || p === 'KICKOFF' ? p : 'PLAY_CALL'));
        }, delayMs);
      };

      const timeBurned =
        outcome.type === 'INCOMPLETE'
          ? 6
          : clockSeconds <= 50 &&
              (quarter === 2 || quarter >= 4) &&
              (homeTimeoutsRef.current > 0 || awayTimeoutsRef.current > 0) &&
              clockSeconds > livePlaySecs + 3
            ? Math.min(16 + Math.floor(Math.random() * 14), clockSeconds - 4)
            : 16 + Math.floor(Math.random() * 14);

      if (outcome.type === 'PUNT' && outcome.puntOppSpot !== undefined) {
        if (isNcaa && quarter >= 5) {
          const ended = advanceNcaaOtPossession(projectedHome, projectedAway, quarterScoresRef.current);
          if (!ended) setPhaseSynced('PLAY_CALL');
          return;
        }
        if (quarter >= 5) {
          setOtPossessionsDone((n) => n + 1);
        }
        flipPossession(outcome.puntOppSpot);
        advanceClockAndQuarter(10, projectedHome, projectedAway, quarterScoresRef.current);
        setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' || p === 'KICKOFF' ? p : 'PLAY_CALL'));
        return;
      }

      if (outcome.type === 'KICK_MISS') {
        if (isNcaa && quarter >= 5) {
          const ended = advanceNcaaOtPossession(projectedHome, projectedAway, quarterScoresRef.current);
          if (!ended) setPhaseSynced('PLAY_CALL');
          return;
        }
        if (quarter >= 5) {
          setOtPossessionsDone((n) => n + 1);
        }
        const oppSpot = Math.max(20, Math.min(80, 100 - Math.max(20, ballOn - 7)));
        flipPossession(oppSpot);
        advanceClockAndQuarter(5, projectedHome, projectedAway, quarterScoresRef.current);
        setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' || p === 'KICKOFF' ? p : 'PLAY_CALL'));
        return;
      }

      if (outcome.type === 'TOUCHDOWN') {
        if (isTwoPointTryRef.current || (isNcaa && quarter >= 7)) {
          // Live 2-point conversion (after TD or NCAA 3OT+ shootout): always worth 2 pts, no PAT
          audioEngine.playTouchdownHorn();
          const wasRegularTwoPt = isTwoPointTryRef.current;
          isTwoPointTryRef.current = false;
          setIsTwoPointTry(false);

          if (possession === 'home') projectedHome += 2;
          else projectedAway += 2;
          const nextQScores = addPoints(possession, 2, quarter);
          flashBanner(`2-PT CONVERSION GOOD! (+2 ${offTeam.abbr})`, 2100);
          addLog(
            wasRegularTwoPt
              ? `${offTeam.abbr} converts the 2-point conversion (+2)!`
              : `${offTeam.abbr} converts the ${quarter - 4}OT 2-point shootout attempt (+2)!`
          );

          if (isNcaa && quarter >= 5) {
            scheduleTimer(() => {
              const ended = advanceNcaaOtPossession(projectedHome, projectedAway, nextQScores);
              if (!ended) setPhaseSynced('PLAY_CALL');
            }, 1150);
            return;
          }

          const receivingSide: 'home' | 'away' = possession === 'home' ? 'away' : 'home';
          const burnSecs = pendingTdClockBurnRef.current;
          pendingTdClockBurnRef.current = 0;
          scheduleTimer(() => {
            const prevQ = quarterRef.current;
            if (burnSecs > 0) {
              advanceClockAndQuarter(burnSecs, projectedHome, projectedAway, nextQScores);
            }
            const enteredOt = prevQ === 4 && quarterRef.current >= 5;
            if (phaseRef.current !== 'GAME_OVER' && phaseRef.current !== 'HALFTIME' && !enteredOt) {
              beginKickoff(receivingSide, quarterRef.current, 'AFTER_SCORE');
            }
          }, 1150);
          return;
        }

        audioEngine.playTouchdownHorn();
        if (possession === 'home') projectedHome += 6;
        else projectedAway += 6;
        const nextQScores = addPoints(possession, 6, quarter);

        if (quarter >= 5 && !isNcaa) {
          flashBanner(`WALK-OFF OVERTIME TD! ${offTeam.abbr} WINS!`, 2600);
          addLog(`${offTeam.abbr} scores a walk-off Overtime Touchdown to win ${projectedAway}–${projectedHome}!`);
          scheduleTimer(() => {
            finishMatch(projectedHome, projectedAway, nextQScores, true);
          }, 1500);
          return;
        }
        pendingTdClockBurnRef.current = livePlaySecs;
        flashBanner(`TOUCHDOWN ${offTeam.abbr}!`, 2400);
        scheduleTimer(() => {
          setPhaseSynced('PAT_CHOICE');
        }, 1200);
        return;
      }

      if (isTwoPointTryRef.current) {
        // Any failed 2-point conversion attempt (incomplete, tackle short, INT, safety) scores 0 and moves on
        isTwoPointTryRef.current = false;
        setIsTwoPointTry(false);
        audioEngine.playWhistle(true);
        flashBanner('2-PT CONVERSION FAILED! (+0)', 1900);
        addLog(`${offTeam.abbr}'s 2-point conversion attempt failed.`);

        if (isNcaa && quarter >= 5) {
          scheduleTimer(() => {
            const ended = advanceNcaaOtPossession(projectedHome, projectedAway, quarterScoresRef.current);
            if (!ended) setPhaseSynced('PLAY_CALL');
          }, 1100);
          return;
        }

        const receivingSide: 'home' | 'away' = possession === 'home' ? 'away' : 'home';
        const burnSecs = pendingTdClockBurnRef.current;
        pendingTdClockBurnRef.current = 0;
        scheduleTimer(() => {
          const prevQ = quarterRef.current;
          if (burnSecs > 0) {
            advanceClockAndQuarter(burnSecs, projectedHome, projectedAway, quarterScoresRef.current);
          }
          const enteredOt = prevQ === 4 && quarterRef.current >= 5;
          if (phaseRef.current !== 'GAME_OVER' && phaseRef.current !== 'HALFTIME' && !enteredOt) {
            beginKickoff(receivingSide, quarterRef.current, 'AFTER_SCORE');
          }
        }, 1100);
        return;
      }

      if (outcome.type === 'SAFETY') {
        audioEngine.playWhistle(false);
        const defSide = possession === 'home' ? 'away' : 'home';
        if (defSide === 'home') projectedHome += 2;
        else projectedAway += 2;
        const nextQScores = addPoints(defSide, 2, quarter);

        if (quarter >= 5 && !isNcaa) {
          flashBanner(`WALK-OFF SAFETY! ${defTeam.abbr} WINS!`, 2600);
          addLog(`${defTeam.abbr} records a walk-off Safety in Overtime to win ${projectedAway}–${projectedHome}!`);
          scheduleTimer(() => finishMatch(projectedHome, projectedAway, nextQScores, true), 1300);
          return;
        }
        flashBanner(`SAFETY! +2 ${defTeam.abbr}`, 2200);
        if (isNcaa && quarter >= 5) {
          scheduleTimer(() => {
            const ended = advanceNcaaOtPossession(projectedHome, projectedAway, nextQScores);
            if (!ended) setPhaseSynced('PLAY_CALL');
          }, 1200);
          return;
        }
        flipPossession(35);
        schedulePostPlayClockAdvance(timeBurned, projectedHome, projectedAway, 1200, false);
        return;
      }

      if (outcome.type === 'INTERCEPTION') {
        audioEngine.playTurnoverAlert();
        flashBanner(`INTERCEPTED BY ${defTeam.abbr}!`, 2100);
        const newSpot = 100 - Math.max(5, Math.min(95, outcome.newBallOn));
        if (isNcaa && quarter >= 5) {
          scheduleTimer(() => {
            const ended = advanceNcaaOtPossession(projectedHome, projectedAway, quarterScoresRef.current);
            if (!ended) setPhaseSynced('PLAY_CALL');
          }, 1200);
          return;
        }
        if (quarter >= 5) {
          setOtPossessionsDone((n) => n + 1);
        }
        flipPossession(newSpot);
        schedulePostPlayClockAdvance(timeBurned, projectedHome, projectedAway, 1200, false);
        return;
      }

      // Tackle or Incomplete
      if (outcome.type === 'INCOMPLETE') {
        audioEngine.playWhistle(true);
        flashBanner('INCOMPLETE PASS', 1100);
      } else {
        audioEngine.playTackle();
        audioEngine.playWhistle(true);
        if (outcome.isSack) {
          flashBanner(
            `SACK! ${outcome.yardsGained === 0 ? 'NO GAIN' : `${outcome.yardsGained} YDS`}`,
            1500
          );
        }
      }

      const spot = Math.max(1, Math.min(99, outcome.newBallOn));
      if (outcome.wasKickoff) {
        setBallOn(spot);
        setDown(1);
        setToGo(Math.min(10, 100 - spot));
        flashBanner(`1ST & 10 AT ${formatYardLine(spot, offTeam.abbr, defTeam.abbr)}`, 1400);
        schedulePostPlayClockAdvance(livePlaySecs, projectedHome, projectedAway, 900, false);
        return;
      }

      const gained = outcome.type === 'INCOMPLETE' ? 0 : spot - playStartBallOnRef.current;
      let ncaaFirstDownClockStop = false;

      if (gained >= toGo && !(isNcaa && quarter >= 7)) {
        flashBanner('FIRST DOWN!', 1200);
        setBallOn(spot);
        setDown(1);
        setToGo(Math.min(10, 100 - spot));
        const warnThreshold = quarterLength === 15 ? 120 : 60;
        if (isNcaa && (quarter === 2 || quarter === 4) && clockSeconds <= warnThreshold) {
          ncaaFirstDownClockStop = true;
          addLog('NCAA Rule 3-3-2: Clock stops momentarily for First Down inside 2 minutes.');
        }
      } else if (down >= 4) {
        flashBanner(isNcaa && quarter >= 7 ? '2-PT TRY STOPPED!' : 'TURNOVER ON DOWNS!', 1600);
        if (isNcaa && quarter >= 5) {
          scheduleTimer(() => {
            const ended = advanceNcaaOtPossession(projectedHome, projectedAway, quarterScoresRef.current);
            if (!ended) setPhaseSynced('PLAY_CALL');
          }, 1100);
          return;
        }
        if (quarter >= 5) {
          setOtPossessionsDone((n) => n + 1);
        }
        flipPossession(100 - spot);
      } else {
        setBallOn(spot);
        setDown((d) => d + 1);
        setToGo((tg) => Math.max(1, tg - gained));
      }

      const finalTimeBurned = ncaaFirstDownClockStop ? livePlaySecs : timeBurned;
      schedulePostPlayClockAdvance(finalTimeBurned, projectedHome, projectedAway, 1000, allowCpuTimeout);
    },
    [
      isNcaa,
      quarterLength,
      homeScore,
      awayScore,
      scheduleTimer,
      isUserInGame,
      userSide,
      quarter,
      possession,
      clockSeconds,
      handleCallTimeout,
      advanceClockAndQuarter,
      advanceNcaaOtPossession,
      finishMatch,
      flipPossession,
      ballOn,
      flashBanner,
      addLog,
      offTeam.abbr,
      addPoints,
      defTeam.abbr,
      toGo,
      down,
      setPhaseSynced,
    ]
  );

  // Accept or Decline a pending NFL penalty
  const applyPenaltyDecision = useCallback(
    (accept: boolean) => {
      if (!pendingPenalty) return;
      const { flag, playOutcome, livePlaySecs, enforcedBallOn, enforcedDown, enforcedToGo, halfDistanceApplied } =
        pendingPenalty;
      setPendingPenalty(null);
      activeFlagRef.current = null;
      dirtyCanvasRef.current = true;

      if (!accept) {
        const box = boxScoreRef.current;
        const isTwoPtPlay = isTwoPointTryRef.current || (isNcaa && quarter >= 7);
        if (!isTwoPtPlay) {
          if (playOutcome.passerId && box[playOutcome.passerId] && !playOutcome.isSack && playOutcome.type !== 'SAFETY') {
            box[playOutcome.passerId].attempts = (box[playOutcome.passerId].attempts ?? 0) + 1;
            if (playOutcome.type === 'INTERCEPTION') {
              box[playOutcome.passerId].intThrown += 1;
            } else if (playOutcome.type !== 'INCOMPLETE') {
              box[playOutcome.passerId].completions = (box[playOutcome.passerId].completions ?? 0) + 1;
              box[playOutcome.passerId].passYds += playOutcome.yardsGained;
              if (playOutcome.type === 'TOUCHDOWN') box[playOutcome.passerId].passTD += 1;
            }
          }
          if (playOutcome.receiverId && box[playOutcome.receiverId] && playOutcome.type !== 'INCOMPLETE' && playOutcome.type !== 'INTERCEPTION') {
            box[playOutcome.receiverId].rec += 1;
            box[playOutcome.receiverId].recYds += playOutcome.yardsGained;
            if (playOutcome.type === 'TOUCHDOWN') box[playOutcome.receiverId].recTD += 1;
          }
          if (playOutcome.runnerId && box[playOutcome.runnerId]) {
            box[playOutcome.runnerId].rushYds += playOutcome.yardsGained;
            if (playOutcome.type === 'TOUCHDOWN') box[playOutcome.runnerId].rushTD += 1;
            if (Math.random() < 0.01) box[playOutcome.runnerId].fumbles += 1;
          }
          if (playOutcome.tacklerId && box[playOutcome.tacklerId]) {
            box[playOutcome.tacklerId].tackles += 1;
            if (playOutcome.isSack) box[playOutcome.tacklerId].sacks += 1;
          }
          if (playOutcome.interceptorId && box[playOutcome.interceptorId]) {
            box[playOutcome.interceptorId].defInt += 1;
          }
        }
        addLog(`PENALTY DECLINED (${flag.title}) — ${playOutcome.description}`);
        flashBanner('PENALTY DECLINED', 1300);
        commitCleanOutcome(playOutcome, livePlaySecs, false);
        return;
      }

      // Penalty Accepted -> Apply official enforcement
      const isTwoPtReplay = isTwoPointTryRef.current || (isNcaa && quarter >= 7);
      const nextSpot = isTwoPtReplay
        ? flag.foulSide === 'off'
          ? Math.max(50, ballOn - flag.yards)
          : enforcedBallOn
        : enforcedBallOn;
      const nextDown = isTwoPtReplay ? 4 : enforcedDown;
      const nextToGo = isTwoPtReplay ? Math.max(1, 100 - nextSpot) : enforcedToGo;

      const offendingTeamAbbr = flag.foulSide === 'def' ? defTeam.abbr : offTeam.abbr;
      const spotText = formatYardLine(nextSpot, offTeam.abbr, defTeam.abbr);
      addLog(
        `PENALTY ACCEPTED: ${flag.title} on ${offendingTeamAbbr} (#${flag.playerJersey} ${flag.playerName}). ${
          flag.isSpotFoul
            ? `Spot foul at ${spotText}`
            : halfDistanceApplied
              ? 'Half the distance to the goal line'
              : `${flag.yards}-yard penalty`
        }${!isTwoPtReplay && flag.autoFirstDown ? ', Automatic First Down!' : '.'}`
      );
      flashBanner(
        `${flag.title.toUpperCase()} · ${flag.isSpotFoul ? 'SPOT FOUL' : `${flag.foulSide === 'def' ? '+' : '-'}${flag.yards} YDS`}`,
        1800
      );

      setBallOn(nextSpot);
      setDown(nextDown);
      setToGo(nextToGo);

      if (flag.isDeadBall || isTwoPtReplay) {
        // Pre-snap dead ball foul or untimed 2-point conversion replay stops clock (0s burned)
        setPhaseSynced('PLAY_CALL');
      } else {
        advanceClockAndQuarter(livePlaySecs, homeScore, awayScore, quarterScoresRef.current);
        setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' || p === 'KICKOFF' ? p : 'PLAY_CALL'));
      }
    },
    [
      pendingPenalty,
      ballOn,
      quarter,
      isNcaa,
      addLog,
      defTeam.abbr,
      offTeam.abbr,
      flashBanner,
      commitCleanOutcome,
      setPhaseSynced,
      advanceClockAndQuarter,
      homeScore,
      awayScore,
    ]
  );

  // Resolve end of play (tackle, incomplete, touchdown, interception, safety) + check active flags
  const resolvePlayOutcome = useCallback(
    (outcome: PlayOutcomeInput) => {
      if (phaseRef.current !== 'LIVE_PLAY') return;
      phaseRef.current = 'PLAY_RESULT';
      ballRef.current.inAir = false;
      ballRef.current.z = 0;
      dirtyCanvasRef.current = true;
      const wasKickoff = isKickoffPlayRef.current;
      isKickoffPlayRef.current = false;
      kickoffTouchbackRef.current = false;

      const flagged = activeFlagRef.current;
      const enrichedOutcome: PlayOutcomeInput = { ...outcome, wasKickoff };
      const livePlaySecs = Math.max(3, Math.min(8, Math.round(playElapsedRef.current || 4)));

      // If a penalty flag is down on the field, handle official Accept / Decline rules!
      if (flagged) {
        const enforcing = computeNflPenaltySpot(
          playStartBallOnRef.current,
          outcome.newBallOn,
          down,
          toGo,
          flagged,
          leagueMode
        );
        const decidingSide: 'home' | 'away' =
          flagged.foulSide === 'def' ? possession : possession === 'home' ? 'away' : 'home';

        const isTwoPtPlay = isTwoPointTryRef.current || (isNcaa && quarter >= 7);

        // Smart Accept/Decline recommendation
        let recommendAccept = true;
        if (flagged.foulSide === 'def') {
          if (outcome.type === 'TOUCHDOWN') recommendAccept = false; // Always keep TD or 2-PT conversion!
          else if (
            !isTwoPtPlay &&
            outcome.type === 'TACKLE' &&
            outcome.newBallOn >= enforcing.newBallOn &&
            outcome.newBallOn - playStartBallOnRef.current >= toGo
          ) {
            recommendAccept = false; // Play gained more yards & already got a 1st down!
          }
        } else {
          // Offensive foul: Defense decides
          if (isTwoPtPlay && outcome.type !== 'TOUCHDOWN') {
            recommendAccept = false; // Defense declines offensive penalty on a failed 2-pt try!
          } else if (outcome.type === 'INTERCEPTION' || outcome.type === 'SAFETY') {
            recommendAccept = false; // Defense keeps INT or Safety!
          } else if (
            (outcome.type === 'INCOMPLETE' || outcome.type === 'TACKLE') &&
            down >= 4 &&
            outcome.newBallOn - playStartBallOnRef.current < toGo
          ) {
            recommendAccept = false; // Defense takes Turnover on Downs instead of giving offense 3rd/4th down over!
          }
        }

        const spotStr = formatYardLine(enforcing.newBallOn, offTeam.abbr, defTeam.abbr);
        const acceptSummary = isTwoPtPlay
          ? `Replay 2-Pt Try at ${formatYardLine(
              flagged.foulSide === 'off' ? Math.max(50, ballOn - flagged.yards) : enforcing.newBallOn,
              offTeam.abbr,
              defTeam.abbr
            )}`
          : `${enforcing.newDown === 1 ? '1st' : enforcing.newDown === 2 ? '2nd' : enforcing.newDown === 3 ? '3rd' : '4th'} & ${
              enforcing.newBallOn + enforcing.newToGo >= 100 ? 'GOAL' : enforcing.newToGo
            } at ${spotStr}${enforcing.halfDistance ? ' (Half Distance)' : ''}`;
        const declineSummary =
          outcome.type === 'TOUCHDOWN'
            ? isTwoPtPlay
              ? `${offTeam.abbr} 2-Pt Conversion Good (+2 pts)`
              : `${offTeam.abbr} Touchdown (+6 pts)`
            : outcome.type === 'INTERCEPTION'
              ? `${defTeam.abbr} Interception`
              : outcome.description;

        const decision: PendingPenaltyDecision = {
          flag: flagged,
          playOutcome: enrichedOutcome,
          livePlaySecs,
          projectedHome: homeScore,
          projectedAway: awayScore,
          decidingTeamSide: decidingSide,
          recommendAccept,
          acceptSummary,
          declineSummary,
          enforcedBallOn: enforcing.newBallOn,
          enforcedDown: enforcing.newDown,
          enforcedToGo: enforcing.newToGo,
          halfDistanceApplied: enforcing.halfDistance,
        };

        addLog(`YELLOW FLAG: ${flagged.title} (${flagged.foulSide === 'def' ? defTeam.abbr : offTeam.abbr} #${flagged.playerJersey} ${flagged.playerName}).`);
        setPendingPenalty(decision);
        setPhaseSynced('PENALTY_CALL');
        return;
      }

      // Clean play -> Update Box Score (skip regular TD/yardage box-score stats on 2-point conversion plays)
      const isTwoPtPlay = isTwoPointTryRef.current || (isNcaa && quarter >= 7);
      const box = boxScoreRef.current;
      if (!isTwoPtPlay) {
        if (outcome.passerId && box[outcome.passerId] && !outcome.isSack && outcome.type !== 'SAFETY') {
          box[outcome.passerId].attempts = (box[outcome.passerId].attempts ?? 0) + 1;
          if (outcome.type === 'INTERCEPTION') {
            box[outcome.passerId].intThrown += 1;
          } else if (outcome.type !== 'INCOMPLETE') {
            box[outcome.passerId].completions = (box[outcome.passerId].completions ?? 0) + 1;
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
      }

      addLog(outcome.description);
      setPhaseSynced('PLAY_RESULT');
      commitCleanOutcome(enrichedOutcome, livePlaySecs, true);
    },
    [
      down,
      toGo,
      possession,
      offTeam.abbr,
      defTeam.abbr,
      homeScore,
      awayScore,
      addLog,
      setPhaseSynced,
      commitCleanOutcome,
    ]
  );

  // Auto-resolve pending penalty when CPU decides or in Coach Sim mode
  useEffect(() => {
    if (phase !== 'PENALTY_CALL' || !pendingPenalty) return;
    const isAuto =
      pendingPenalty.flag.isDeadBall
        ? controlMode === 'COACH' || !isUserInGame
        : !isUserInGame || controlMode === 'COACH' || pendingPenalty.decidingTeamSide !== userSide;
    if (!isAuto) return;
    const id = scheduleTimer(() => {
      applyPenaltyDecision(pendingPenalty.recommendAccept);
    }, 1850);
    return () => window.clearTimeout(id);
  }, [phase, pendingPenalty, controlMode, isUserInGame, userSide, scheduleTimer, applyPenaltyDecision]);

  // Start a chosen play on the field
  const initiatePlay = useCallback(
    (offPlay: OffensivePlay, defPlay: DefensivePlay) => {
      setSelectedOffPlay(offPlay);
      setSelectedDefPlay(defPlay);
      lastHuddleRunoffRef.current = null;
      timeoutStoppedClockRef.current = false;
      timeoutUsedDeadBallRef.current = false;
      activeFlagRef.current = null;

      if (offPlay.id === 'st_punt') {
        audioEngine.playKick();
        const net = 38 + Math.floor(Math.random() * 14);
        const oppSpot = Math.max(20, 100 - Math.min(98, ballOn + net));

        // Check Roughing / Running Into the Kicker on Punt!
        const rushAggro = defPlay.idType === 'FG_BLOCK' || defPlay.category === 'BLITZ' ? 0.085 : 0.032;
        if (Math.random() < rushAggro) {
          const isRoughing = Math.random() < 0.65;
          const kickerDef = entitiesRef.current.find((e) => e.team === 'def') ?? {
            name: 'Punt Rusher',
            jersey: 55,
          };
          const flag: ThrownFlag = {
            x: ballOnToFieldX(Math.max(1, ballOn - 6), playDirRef.current),
            y: FIELD_WID / 2,
            startX: ballOnToFieldX(Math.max(1, ballOn - 10), playDirRef.current),
            startY: FIELD_WID / 2 - 4,
            progress: 0,
            spotBallOn: ballOn,
            foulSide: 'def',
            foulType: isRoughing ? 'ROUGHING_THE_KICKER' : 'RUNNING_INTO_KICKER',
            title: isRoughing ? 'Roughing the Kicker' : 'Running Into the Kicker',
            yards: isRoughing ? 15 : 5,
            autoFirstDown: isRoughing,
            playerName: kickerDef.name,
            playerJersey: kickerDef.jersey,
            nflRuleNote: isRoughing
              ? 'NFL Rule 12-2-12: 15 yards from previous spot & Automatic First Down.'
              : 'NFL Rule 12-2-12: 5-yard penalty from previous spot.',
          };
          activeFlagRef.current = flag;
          audioEngine.playPenaltyFlag();
          const enf = computeNflPenaltySpot(ballOn, ballOn, down, toGo, flag, leagueMode);
          const puntOutcome: PlayOutcomeInput = {
            type: 'PUNT',
            newBallOn: ballOn,
            yardsGained: 0,
            puntOppSpot: oppSpot,
            description: `${offTeam.abbr} punts ${net} yards to ${defTeam.abbr} ${oppSpot}.`,
          };
          setPendingPenalty({
            flag,
            playOutcome: puntOutcome,
            livePlaySecs: 5,
            projectedHome: homeScore,
            projectedAway: awayScore,
            decidingTeamSide: possession,
            recommendAccept: enf.newDown === 1 || !isRoughing,
            acceptSummary: `${enf.newDown === 1 ? '1st' : `${down}th`} & ${enf.newToGo} at ${formatYardLine(enf.newBallOn, offTeam.abbr, defTeam.abbr)}`,
            declineSummary: `Accept ${net}-yd punt (${defTeam.abbr} ball at ${oppSpot})`,
            enforcedBallOn: enf.newBallOn,
            enforcedDown: enf.newDown,
            enforcedToGo: enf.newToGo,
            halfDistanceApplied: enf.halfDistance,
          });
          setPhaseSynced('PENALTY_CALL');
          return;
        }

        addLog(`${offTeam.abbr} punts ${net} yards. ${defTeam.abbr} takes over at their ${oppSpot}.`);
        flashBanner(`PUNT · ${net} YDS`, 1300);
        if (quarter >= 5) {
          setOtPossessionsDone((n) => n + 1);
        }
        flipPossession(oppSpot);
        advanceClockAndQuarter(10, homeScore, awayScore, quarterScoresRef.current);
        return;
      }

      if (offPlay.id === 'st_field_goal') {
        if (isTwoPointTryRef.current || (isNcaa && quarter >= 7)) {
          const fallbackRun = OFFENSIVE_PLAYBOOK.find((p) => p.category === 'RUN') ?? OFFENSIVE_PLAYBOOK[0];
          setSelectedOffPlay(fallbackRun);
          setupFormation(fallbackRun, defPlay, ballOn);
          setPlayClock(25);
          setPhaseSynced('PRE_SNAP');
          return;
        }
        setKickType('FG');
        if (userOnOffense && controlMode === 'PLAYER') {
          scoringLockRef.current = false;
          setPhaseSynced('KICK_METER');
          setKickCursor(10);
        } else {
          // Auto-execute FG with realistic range ceiling (65 yds) and kicker OVR adjustment
          const dist = 100 - ballOn + 17;
          const offRoster = possession === 'home' ? homeActive : awayActive;
          const kicker = offRoster.find((p) => p.position === 'K');
          const kOvr = kicker?.ovr ?? 78;
          const makeProb =
            dist > MAX_FG_DISTANCE_YDS
              ? 0
              : Math.max(
                  0.08,
                  Math.min(0.97, 1.18 - dist * 0.012 + (kOvr - 80) * 0.004 - activeWeather.kickMod * 0.01)
                );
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
            snapBall();
          }
        }, 700);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ballOn, down, toGo, possession, offTeam.abbr, defTeam.abbr, userOnOffense, controlMode, setupFormation, quarter, otPossessionsDone, homeScore, awayScore, scheduleTimer, setPhaseSynced, isNcaa, activeWeather.kickMod]
  );

  const executeKickResult = useCallback(
    (type: 'FG' | 'PAT', good: boolean, distance: number) => {
      if (scoringLockRef.current) return;
      scoringLockRef.current = true;
      setPhaseSynced('PLAY_RESULT');
      audioEngine.playKick();

      // Check Roughing / Running Into the Kicker on Missed FG!
      if (type === 'FG' && !good) {
        const rushAggro = selectedDefPlay.idType === 'FG_BLOCK' ? 0.09 : 0.045;
        if (Math.random() < rushAggro) {
          const isRoughing = Math.random() < 0.7;
          const rusher = entitiesRef.current.find((e) => e.team === 'def') ?? { name: 'Edge Rusher', jersey: 91 };
          const flag: ThrownFlag = {
            x: ballOnToFieldX(Math.max(1, ballOn - 7), playDirRef.current),
            y: FIELD_WID / 2,
            startX: ballOnToFieldX(ballOn, playDirRef.current),
            startY: FIELD_WID / 2 - 4,
            progress: 0,
            spotBallOn: ballOn,
            foulSide: 'def',
            foulType: isRoughing ? 'ROUGHING_THE_KICKER' : 'RUNNING_INTO_KICKER',
            title: isRoughing ? 'Roughing the Kicker' : 'Running Into the Kicker',
            yards: isRoughing ? 15 : 5,
            autoFirstDown: isRoughing,
            playerName: rusher.name,
            playerJersey: rusher.jersey,
            nflRuleNote: isRoughing
              ? 'NFL Rule 12-2-12: 15-yard Personal Foul & Automatic First Down.'
              : 'NFL Rule 12-2-12: 5-yard penalty, replay down (or 1st down if gained).',
          };
          activeFlagRef.current = flag;
          audioEngine.playPenaltyFlag();
          addLog(`${offTeam.abbr}'s ${distance}-yard FG missed — FLAG ON THE PLAY (${flag.title})!`);
          const enf = computeNflPenaltySpot(ballOn, ballOn, down, toGo, flag, leagueMode);
          setPendingPenalty({
            flag,
            playOutcome: {
              type: 'KICK_MISS',
              newBallOn: ballOn,
              yardsGained: 0,
              description: `Missed ${distance}-yd FG`,
            },
            livePlaySecs: 5,
            projectedHome: homeScoreRef.current,
            projectedAway: awayScoreRef.current,
            decidingTeamSide: possession,
            recommendAccept: true,
            acceptSummary: `${enf.newDown === 1 ? '1st' : `${down}th`} & ${enf.newToGo} at ${formatYardLine(enf.newBallOn, offTeam.abbr, defTeam.abbr)}`,
            declineSummary: `Missed FG stands (${defTeam.abbr} ball)`,
            enforcedBallOn: enf.newBallOn,
            enforcedDown: enf.newDown,
            enforcedToGo: enf.newToGo,
            halfDistanceApplied: enf.halfDistance,
          });
          setPhaseSynced('PENALTY_CALL');
          return;
        }
      }

      const pts = type === 'PAT' ? 1 : 3;
      let nextHome = homeScoreRef.current;
      let nextAway = awayScoreRef.current;
      let updatedQScores = quarterScoresRef.current;

      if (good) {
        if (possession === 'home') nextHome += pts;
        else nextAway += pts;
        updatedQScores = addPoints(possession, pts, quarter);
        if (quarter >= 5 && type === 'FG' && !isNcaa) {
          pendingTdClockBurnRef.current = 0;
          flashBanner(`WALK-OFF FIELD GOAL! ${offTeam.abbr} WINS!`, 2500);
          addLog(`${offTeam.abbr} drills the walk-off ${distance}-yard Field Goal in Overtime to win ${nextAway}–${nextHome}!`);
          scheduleTimer(() => finishMatch(nextHome, nextAway, updatedQScores, true), 1300);
          return;
        }
        flashBanner(type === 'PAT' ? 'EXTRA POINT GOOD! (+1)' : `FIELD GOAL GOOD! (${distance} YDS · +3)`, 1900);
        addLog(`${offTeam.abbr} converts the ${distance}-yard ${type === 'PAT' ? 'Extra Point (PAT)' : 'Field Goal'} (+${pts}).`);
      } else {
        const isTooLong = type === 'FG' && distance > MAX_FG_DISTANCE_YDS;
        flashBanner(
          type === 'PAT'
            ? 'EXTRA POINT NO GOOD!'
            : isTooLong
              ? `SHORT OF CROSSBAR! (${distance} YDS)`
              : `FIELD GOAL NO GOOD! (${distance} YDS)`,
          1900
        );
        addLog(
          `${offTeam.abbr} misses the ${distance}-yard ${
            type === 'PAT' ? 'Extra Point (PAT)' : isTooLong ? 'Field Goal (short — outside 65-yd range)' : 'Field Goal'
          }.`
        );
      }

      // NCAA Overtime: any FG attempt (good or miss) or PAT finishes that team's OT possession!
      if (isNcaa && quarter >= 5) {
        pendingTdClockBurnRef.current = 0;
        scheduleTimer(() => {
          const ended = advanceNcaaOtPossession(nextHome, nextAway, updatedQScores);
          if (!ended) setPhaseSynced('PLAY_CALL');
        }, 1100);
        return;
      }

      if (quarter >= 5) {
        setOtPossessionsDone((n) => n + 1);
      }

      const receivingSide: 'home' | 'away' = possession === 'home' ? 'away' : 'home';

      if (type === 'FG' && !good) {
        // Missed Field Goal: opponent takes over at spot of the kick (minimum own 20), no kickoff
        const oppSpot = Math.max(20, Math.min(80, 100 - Math.max(20, ballOn - 7)));
        flipPossession(oppSpot);
        scheduleTimer(() => {
          advanceClockAndQuarter(5, nextHome, nextAway, updatedQScores);
          setPhaseSynced((p) => (p === 'GAME_OVER' || p === 'HALFTIME' || p === 'KICKOFF' ? p : 'PLAY_CALL'));
        }, 1100);
        return;
      }

      // Made Field Goal or Extra Point (good or missed PAT) -> apply any pending TD clock burn before deciding Halftime/Q4/Kickoff
      const burnSecs = type === 'PAT' ? pendingTdClockBurnRef.current : 5;
      if (type === 'PAT') pendingTdClockBurnRef.current = 0;
      scheduleTimer(() => {
        const prevQ = quarterRef.current;
        if (burnSecs > 0) {
          advanceClockAndQuarter(burnSecs, nextHome, nextAway, updatedQScores);
        }
        const enteredOt = prevQ === 4 && quarterRef.current >= 5;
        if (phaseRef.current !== 'GAME_OVER' && phaseRef.current !== 'HALFTIME' && !enteredOt) {
          beginKickoff(receivingSide, quarterRef.current, 'AFTER_SCORE');
        }
      }, 1100);
    },
    [
      isNcaa,
      leagueMode,
      homeScore,
      awayScore,
      possession,
      ballOn,
      down,
      toGo,
      selectedDefPlay.idType,
      addPoints,
      quarter,
      flashBanner,
      addLog,
      offTeam.abbr,
      defTeam.abbr,
      advanceNcaaOtPossession,
      finishMatch,
      flipPossession,
      advanceClockAndQuarter,
      beginKickoff,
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
        // CPU picks offense from expanded offensive playbook with situation-aware run/pass balance
        const runPlays = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'RUN' && !p.isMoviePlay);
        const shortPasses = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'SHORT_PASS' && !p.isMoviePlay);
        const mediumPasses = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'MEDIUM_PASS' && !p.isMoviePlay);
        const deepPasses = OFFENSIVE_PLAYBOOK.filter((p) => p.category === 'DEEP_PASS' && p.id !== 'pass_hail_mary' && !p.isMoviePlay);
        const cpuLead = possession === 'home' ? homeScore - awayScore : awayScore - homeScore;
        const isClockKill = cpuLead >= 8 && quarter >= 4;
        const isTwoMinChase =
          cpuLead < 0 && ((quarter === 2 && clockSeconds <= 115) || (quarter >= 4 && clockSeconds <= 210));

        const pickFrom = (arr: OffensivePlay[]) =>
          arr[Math.floor(Math.random() * arr.length)] ?? OFFENSIVE_PLAYBOOK[0];

        let offChoice: OffensivePlay;
        const fgDist = 100 - ballOn + 17;
        const isTwoPtShootout = isTwoPointTryRef.current || (isNcaa && quarter >= 7);
        if (isTwoPtShootout) {
          const goalPool = Math.random() < 0.48 ? runPlays : shortPasses;
          offChoice = pickFrom(goalPool);
        } else if (down === 4) {
          if (fgDist <= 56 && (clockSeconds < 40 || quarter < 4 || Math.abs(cpuLead) <= 3 || toGo > 3)) {
            offChoice = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_field_goal')!;
          } else if (ballOn < 60 && !(cpuLead < 0 && quarter >= 4 && clockSeconds <= 150)) {
            offChoice = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_punt')!;
          } else {
            offChoice = pickFrom(toGo <= 4 ? [...shortPasses, ...runPlays] : [...shortPasses, ...mediumPasses]);
          }
        } else if (clockSeconds <= 18 && (quarter === 2 || quarter >= 4) && ballOn < 75 && cpuLead <= 0) {
          offChoice = OFFENSIVE_PLAYBOOK.find((p) => p.id === 'pass_hail_mary') ?? deepPasses[0];
        } else if (isClockKill && !(down === 3 && toGo >= 7)) {
          offChoice = Math.random() < 0.74 ? pickFrom(runPlays) : pickFrom(shortPasses);
        } else if (isTwoMinChase) {
          const r = Math.random();
          offChoice =
            toGo >= 11
              ? pickFrom(r < 0.55 ? mediumPasses : deepPasses)
              : pickFrom(r < 0.45 ? shortPasses : r < 0.85 ? mediumPasses : deepPasses);
        } else if (toGo <= 2) {
          offChoice = Math.random() < 0.72 ? pickFrom(runPlays) : pickFrom(shortPasses);
        } else if (down === 3) {
          if (toGo <= 4) {
            offChoice = Math.random() < 0.35 ? pickFrom(runPlays) : pickFrom(shortPasses);
          } else if (toGo >= 8) {
            offChoice = Math.random() < 0.62 ? pickFrom(mediumPasses) : pickFrom(deepPasses);
          } else {
            offChoice = pickFrom([...shortPasses, ...mediumPasses]);
          }
        } else if (toGo >= 9) {
          const r = Math.random();
          offChoice =
            r < 0.22 ? pickFrom(runPlays) : r < 0.52 ? pickFrom(shortPasses) : r < 0.82 ? pickFrom(mediumPasses) : pickFrom(deepPasses);
        } else {
          // Balanced 1st & 2nd down mix (~48% Run / ~28% Short / ~16% Medium / ~8% Deep)
          const r = Math.random();
          const deepPool = tuning.cpuOffBoost > 1 ? deepPasses : deepPasses.slice(0, 3);
          if (r < 0.48) offChoice = pickFrom(runPlays);
          else if (r < 0.76) offChoice = pickFrom(shortPasses);
          else if (r < 0.92) offChoice = pickFrom(mediumPasses);
          else offChoice = pickFrom(deepPool);
        }
        initiatePlay(offChoice, userDef);
      }
    },
    [difficulty, ballOn, toGo, down, clockSeconds, quarter, homeScore, awayScore, possession, isNcaa, initiatePlay]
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
    passThrowTimeRef.current = playElapsedRef.current;
    audioEngine.playPass();

    // Lead the receiver cleanly along current route vector (damped if nearing route stop)
    const rawDist = Math.hypot(receiver.x - qb.x, receiver.y - qb.y);
    const estDur = Math.max(0.28, Math.min(0.95, rawDist / 34));
    const atRouteEnd =
      Boolean(receiver.waypoints && (receiver.waypointIdx ?? 0) >= receiver.waypoints.length - 1) &&
      Math.hypot(receiver.vx, receiver.vy) < 0.8;
    const leadSecs = atRouteEnd ? 0.12 : Math.min(0.46, estDur * 0.58);
    const leadX = Math.max(1.5, Math.min(118.5, receiver.x + receiver.vx * leadSecs));
    const leadY = Math.max(2.2, Math.min(FIELD_WID - 2.2, receiver.y + receiver.vy * leadSecs));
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
    dirtyCanvasRef.current = true;
  }, [selectedOffPlay.category]);

  // Snap ball from PRE_SNAP (includes pre-snap False Start / Offside flag check)
  const snapBall = useCallback(() => {
    if (phaseRef.current !== 'PRE_SNAP') return;
    lastHuddleRunoffRef.current = null;
    timeoutStoppedClockRef.current = false;
    timeoutUsedDeadBallRef.current = false;
    activeFlagRef.current = null;

    const dir = playDirRef.current;
    const losX = ballOnToFieldX(ballOn, dir);
    const preRoll = Math.random();

    if (preRoll < 0.013) {
      // FALSE START — Dead ball foul! Whistle immediately, 5-yard penalty
      const offender = entitiesRef.current.find((e) => e.team === 'off' && (e.isBlocker || e.id === 'wr1')) ?? {
        name: 'Offensive Line',
        jersey: 74,
      };
      const flag: ThrownFlag = {
        x: losX,
        y: FIELD_WID / 2 - 2,
        startX: clampFieldX(losX + 5 * dir),
        startY: FIELD_WID / 2 + 2,
        progress: 0,
        spotBallOn: ballOn,
        foulSide: 'off',
        foulType: 'FALSE_START',
        title: 'False Start',
        yards: 5,
        autoFirstDown: false,
        isDeadBall: true,
        playerName: offender.name,
        playerJersey: offender.jersey,
        nflRuleNote: 'NFL Rule 7-4-2: Dead-ball foul prior to snap. 5-yard penalty, replay down.',
      };
      activeFlagRef.current = flag;
      audioEngine.playPenaltyFlag();
      flashBanner('FALSE START · -5 YDS', 1700);
      const enf = computeNflPenaltySpot(ballOn, ballOn, down, toGo, flag, leagueMode);
      setPendingPenalty({
        flag,
        playOutcome: {
          type: 'INCOMPLETE',
          newBallOn: ballOn,
          yardsGained: 0,
          description: `False Start on ${offTeam.abbr}.`,
        },
        livePlaySecs: 0,
        projectedHome: homeScore,
        projectedAway: awayScore,
        decidingTeamSide: possession === 'home' ? 'away' : 'home',
        recommendAccept: true,
        acceptSummary: `${down === 1 ? '1st' : down === 2 ? '2nd' : down === 3 ? '3rd' : '4th'} & ${enf.newToGo} at ${formatYardLine(enf.newBallOn, offTeam.abbr, defTeam.abbr)}${enf.halfDistance ? ' (Half Distance)' : ''}`,
        declineSummary: 'Dead-ball foul — must enforce 5-yard penalty',
        enforcedBallOn: enf.newBallOn,
        enforcedDown: enf.newDown,
        enforcedToGo: enf.newToGo,
        halfDistanceApplied: enf.halfDistance,
      });
      setPhaseSynced('PENALTY_CALL');
      return;
    }

    if (preRoll < 0.026) {
      // DEFENSIVE OFFSIDE — Free Play! Flag down while play runs live
      const rusher = entitiesRef.current.find((e) => e.team === 'def' && e.isRusher) ?? {
        name: 'Defensive End',
        jersey: 94,
      };
      throwPenaltyFlag({
        refId: 'ump',
        fieldX: losX,
        fieldY: FIELD_WID / 2 + 3,
        spotBallOn: ballOn,
        foulSide: 'def',
        foulType: 'DEFENSIVE_OFFSIDE',
        title: 'Defensive Offside',
        yards: 5,
        autoFirstDown: false,
        playerName: rusher.name,
        playerJersey: rusher.jersey,
        nflRuleNote: 'NFL Rule 7-4-4: Free play! 5-yard penalty from previous spot.',
      });
      addLog(`FREE PLAY! Flag on ${defTeam.abbr} (#${rusher.jersey} ${rusher.name}) for Defensive Offside!`);
    } else {
      audioEngine.playSnap();
    }

    setPhaseSynced('LIVE_PLAY');
  }, [
    ballOn,
    down,
    toGo,
    homeScore,
    awayScore,
    possession,
    offTeam.abbr,
    defTeam.abbr,
    setPhaseSynced,
    flashBanner,
    throwPenaltyFlag,
    addLog,
  ]);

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
    launchKickoff,
    setTouchbackSpot,
    throwPenaltyFlag,
    switchUserDefender,
    addLog,
    toggleFlipPlay,
    handleCallTimeout,
    userSide,
    isUserInGame,
    throwToReceiver,
    executeKickResult,
    resolvePlayOutcome,
    flashBanner,
    isNcaa,
    weather: activeWeather,
    weeklyGameplan: activeGameplan,
    isBowlGame: Boolean(game.isBowlGame),
    isCfpPlayoff: Boolean(game.isCfpPlayoff),
    isConferenceChampionship: Boolean(game.isConferenceChampionship),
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
    launchKickoff,
    setTouchbackSpot,
    throwPenaltyFlag,
    switchUserDefender,
    addLog,
    toggleFlipPlay,
    handleCallTimeout,
    userSide,
    isUserInGame,
    throwToReceiver,
    executeKickResult,
    resolvePlayOutcome,
    flashBanner,
    isNcaa,
    weather: activeWeather,
    weeklyGameplan: activeGameplan,
    isBowlGame: Boolean(game.isBowlGame),
    isCfpPlayoff: Boolean(game.isCfpPlayoff),
    isConferenceChampionship: Boolean(game.isConferenceChampionship),
  };

  useEffect(() => {
    dirtyCanvasRef.current = true;
  }, [phase, ballOn, toGo, selectedOffPlay, selectedDefPlay, possession, quarter, canvasBox]);

  // Auto-kickoff when in Coach Sim mode
  useEffect(() => {
    if (phase === 'KICKOFF' && !showResumePrompt && controlMode === 'COACH') {
      const id = scheduleTimer(() => {
        if (phaseRef.current === 'KICKOFF') launchKickoff('DEEP', 'MIDDLE');
      }, 850);
      return () => window.clearTimeout(id);
    }
  }, [phase, showResumePrompt, controlMode, launchKickoff, scheduleTimer]);

  // Auto-PAT in Coach Sim or when CPU is on offense
  useEffect(() => {
    if (phase !== 'PAT_CHOICE' || showResumePrompt) return;
    if (controlMode !== 'COACH' && userOnOffense) return;
    const id = scheduleTimer(() => {
      if (phaseRef.current !== 'PAT_CHOICE' || scoringLockRef.current) return;
      const mustGoForTwo = isNcaa && quarter >= 6;
      const margin = homeScoreRef.current - awayScoreRef.current;
      const offLead = possession === 'home' ? margin : -margin;
      const wantsTwo =
        mustGoForTwo ||
        offLead === -2 ||
        offLead === -5 ||
        offLead === 2 ||
        (quarter === 4 && clockSeconds <= 120 && offLead === -1);
      if (wantsTwo) {
        scoringLockRef.current = true;
        setPhaseSynced('PLAY_RESULT');
        const success = Math.random() < 0.48;
        let nextH = homeScoreRef.current;
        let nextA = awayScoreRef.current;
        let updatedQ = quarterScoresRef.current;
        if (success) {
          if (possession === 'home') nextH += 2;
          else nextA += 2;
          updatedQ = addPoints(possession, 2, quarter);
          flashBanner('2-PT CONVERSION GOOD! (+2)', 1800);
          addLog(`${offTeam.abbr} converts the 2-point conversion (+2)!`);
        } else {
          flashBanner('2-PT CONVERSION FAILED! (+0)', 1800);
          addLog(`${offTeam.abbr} fails the 2-point conversion.`);
        }
        if (isNcaa && quarter >= 5) {
          pendingTdClockBurnRef.current = 0;
          scheduleTimer(() => {
            const ended = advanceNcaaOtPossession(nextH, nextA, updatedQ);
            if (!ended) setPhaseSynced('PLAY_CALL');
          }, 950);
          return;
        }
        const receivingSide: 'home' | 'away' = possession === 'home' ? 'away' : 'home';
        const burnSecs = pendingTdClockBurnRef.current;
        pendingTdClockBurnRef.current = 0;
        scheduleTimer(() => {
          const prevQ = quarterRef.current;
          if (burnSecs > 0) {
            advanceClockAndQuarter(burnSecs, nextH, nextA, updatedQ);
          }
          const enteredOt = prevQ === 4 && quarterRef.current >= 5;
          if (phaseRef.current !== 'GAME_OVER' && phaseRef.current !== 'HALFTIME' && !enteredOt) {
            beginKickoff(receivingSide, quarterRef.current, 'AFTER_SCORE');
          }
        }, 950);
      } else {
        executeKickResult('PAT', Math.random() < (isNcaa ? 0.96 : 0.94), isNcaa ? 20 : 33);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [
    phase,
    showResumePrompt,
    controlMode,
    userOnOffense,
    isNcaa,
    quarter,
    clockSeconds,
    possession,
    offTeam.abbr,
    scheduleTimer,
    addPoints,
    flashBanner,
    addLog,
    advanceNcaaOtPossession,
    advanceClockAndQuarter,
    setPhaseSynced,
    beginKickoff,
    executeKickResult,
  ]);

  // Keyboard listener for Play Mode (mounted once, reads simCfgRef)
  useEffect(() => {
    const downHandler = (e: KeyboardEvent) => {
      const cfg = simCfgRef.current;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        if (
          phaseRef.current === 'PRE_SNAP' ||
          phaseRef.current === 'KICKOFF' ||
          phaseRef.current === 'LIVE_PLAY' ||
          phaseRef.current === 'KICK_METER'
        ) {
          e.preventDefault();
        }
      }
      keysRef.current[e.code] = true;

      if ((e.code === 'Tab' || e.code === 'KeyQ') && !cfg.userOnOffense && cfg.controlMode === 'PLAYER') {
        cfg.switchUserDefender();
      }
      if (e.code === 'Space') {
        if (phaseRef.current === 'PRE_SNAP') cfg.snapBall();
        else if (phaseRef.current === 'KICKOFF') cfg.launchKickoff('DEEP', 'MIDDLE');
        else if (phaseRef.current === 'KICK_METER') {
          const dist = cfg.kickType === 'PAT' ? (cfg.isNcaa ? 20 : 33) : 100 - cfg.ballOn + 17;
          const accuracyError = Math.abs(cfg.kickCursor - 50);
          const sweetSpot = getKickSweetHalf(
            cfg.kickType,
            dist,
            cfg.difficulty,
            cfg.weather?.kickMod ?? 0
          );
          const inRange = cfg.kickType === 'PAT' || dist <= MAX_FG_DISTANCE_YDS;
          const good = accuracyError <= sweetSpot && inRange;
          cfg.executeKickResult(cfg.kickType, good, dist);
        }
      }
      if (e.code === 'KeyF' && (phaseRef.current === 'PLAY_CALL' || phaseRef.current === 'PRE_SNAP')) {
        e.preventDefault();
        cfg.toggleFlipPlay();
      }
      if (
        e.code === 'KeyT' &&
        cfg.isUserInGame &&
        (phaseRef.current === 'PLAY_CALL' || phaseRef.current === 'PRE_SNAP' || phaseRef.current === 'PLAY_RESULT')
      ) {
        e.preventDefault();
        cfg.handleCallTimeout(cfg.userSide);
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

        // Animate thrown yellow penalty flag onto the grass
        if (activeFlagRef.current && activeFlagRef.current.progress < 1) {
          activeFlagRef.current.progress = Math.min(1, activeFlagRef.current.progress + dt / 0.42);
        }

        // Side-aware balanced difficulty multipliers (User Offense vs User Defense / Coach Sim) + Weekly Gameplan & Weather
        const scaleDefenseToDiff = cfg.userOnOffense && cfg.controlMode === 'PLAYER';
        const isMovieTrick = Boolean(cfg.selectedOffPlay.isMoviePlay);
        const gp = cfg.isUserInGame ? cfg.weeklyGameplan : undefined;
        const userOffScheme = cfg.userOnOffense ? gp?.offEmphasis : undefined;
        const userDefScheme = !cfg.userOnOffense ? gp?.defEmphasis : undefined;
        const wxFootFactor =
          cfg.weather?.condition === 'Snow' ? 0.96 : cfg.weather?.condition === 'Rain' ? 0.98 : 1.0;
        const gpAirRaidBoost = userOffScheme === 'AIR_RAID' ? 1.045 : 1.0;
        const gpPlayActionBoost =
          userOffScheme === 'PLAY_ACTION' &&
          (cfg.selectedOffPlay.id.includes('pa_') || cfg.selectedOffPlay.category === 'MEDIUM_PASS')
            ? 1.055
            : 1.0;
        const gpRunBurst = userOffScheme === 'SMASHMOUTH' ? 1.045 : 1.0;
        const gpOlRunBoost = userOffScheme === 'SMASHMOUTH' ? 1.08 : 1.0;
        const gpDefRush = userDefScheme === 'BLITZ_PRESSURE' ? 1.07 : 1.0;
        const gpDefCov = userDefScheme === 'NO_FLY_ZONE' ? 1.06 : 1.0;
        const gpDefPursuit = userDefScheme === 'RUN_WALL' ? 1.07 : 1.0;

        const defRushMult =
          (scaleDefenseToDiff
            ? tuning.rushMult
            : cfg.difficulty === 'ROOKIE'
              ? 1.03
              : 0.98) * gpDefRush;
        const defCovMult =
          (scaleDefenseToDiff ? tuning.covTightness : 0.97) *
          (isMovieTrick ? 0.9 : 1) *
          gpDefCov;
        const defPursuitMult =
          (scaleDefenseToDiff ? tuning.runPursuitMult : 0.94) *
          gpDefPursuit *
          wxFootFactor;
        const defBlockHold = scaleDefenseToDiff ? tuning.runBlockHold : 0.24;
        const defDbRunDelay = (scaleDefenseToDiff ? tuning.dbRunDelay : 0.16) + (isMovieTrick ? 0.55 : 0);
        const defLbRunDelay = (scaleDefenseToDiff ? tuning.lbRunDelay : 0.14) + (isMovieTrick ? 0.55 : 0);
        const olRunDrive = (scaleDefenseToDiff ? tuning.olRunDrive : 2.55) * gpOlRunBoost;
        const runBlockRadius = scaleDefenseToDiff ? tuning.runBlockRadius : 1.85;
        const offCarrierBurst =
          (scaleDefenseToDiff ? tuning.carrierBurst : tuning.cpuOffBoost) *
          (isMovieTrick ? 1.08 : 1) *
          gpRunBurst *
          wxFootFactor;
        const offBreakOddsBase = scaleDefenseToDiff
          ? tuning.brokenTackleChance
          : Math.max(0.05, (tuning.cpuOffBoost - 0.72) * 0.52);

        // Gently keep 3 NFL Referees shadowing the play out of collision paths
        const refRefs = refsRef.current;
        for (let rIdx = 0; rIdx < refRefs.length; rIdx++) {
          const r = refRefs[rIdx];
          const targetRx =
            r.id === 'ref'
              ? clampFieldX(ball.x - 10 * dir)
              : r.id === 'ump'
                ? clampFieldX(ball.x + 6 * dir)
                : clampFieldX(ball.x + 20 * dir);
          r.x += (targetRx - r.x) * Math.min(1, dt * 1.6);
        }

        // 1. Handle Run Handoff (RB runs hand off to RB cleanly; QB run plays stay with QB)
        const isKickoff = isKickoffPlayRef.current;
        if (!isKickoff && cfg.selectedOffPlay.category === 'RUN' && !handoffDoneRef.current && qb && rb) {
          if (isQbRunPlay) {
            handoffDoneRef.current = true;
          } else {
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

        // 2. Move Offensive / Return Team Players (zero heap allocations)
        for (let i = 0; i < entities.length; i++) {
          const ent = entities[i];
          if (ent.team !== 'off') continue;

          if (isKickoff) {
            if (ball.inAir && ball.isKick) {
              if (ent.id === ball.targetEntityId) {
                const dx = ball.targetX - ent.x;
                const dy = ball.targetY - ent.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 0.3) {
                  ent.vx = (dx / dist) * ent.spd * 0.92;
                  ent.vy = (dy / dist) * ent.spd * 0.92;
                  ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
                  ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
                } else {
                  ent.vx = 0;
                  ent.vy = 0;
                }
              } else if (ent.isBlocker && playElapsedRef.current < 0.5) {
                ent.vx = -2.2 * dir;
                ent.vy = 0;
                ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
              }
              continue;
            }

            if (ent.hasBall) {
              if (cfg.controlMode === 'PLAYER' && cfg.userOnOffense) {
                let mx = 0;
                let my = 0;
                if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) mx += 1;
                if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) mx -= 1;
                if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) my -= 1;
                if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) my += 1;

                if (mx === 0 && my === 0 && playElapsedRef.current < 2.6) {
                  mx = 0.9 * dir;
                  my =
                    kickoffReturnLaneRef.current === 'LEFT'
                      ? -0.4 * dir
                      : kickoffReturnLaneRef.current === 'RIGHT'
                        ? 0.4 * dir
                        : 0;
                }
                const sprint = keysRef.current['Space'] ? 1.15 : 1.0;
                const mag = Math.hypot(mx, my) || 1;
                ent.vx = mx === 0 && my === 0 ? 0 : (mx / mag) * ent.spd * sprint * offCarrierBurst;
                ent.vy = mx === 0 && my === 0 ? 0 : (my / mag) * ent.spd * sprint * offCarrierBurst;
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
                  kickoffReturnLaneRef.current === 'LEFT'
                    ? -1.8 * dir
                    : kickoffReturnLaneRef.current === 'RIGHT'
                      ? 1.8 * dir
                      : 0;
                if (nearestDef && bestD < 5.5) {
                  steerY += ent.y > nearestDef.y ? 2.6 : -2.6;
                }
                ent.vx = ent.spd * 0.98 * dir;
                ent.vy = Math.max(-ent.spd * 0.7, Math.min(ent.spd * 0.7, steerY));
              }
              ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
              ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
              ball.x = ent.x;
              ball.y = ent.y;
            } else if (ent.isBlocker) {
              let target: FieldEntity | null = null;
              let bestD = Infinity;
              for (let j = 0; j < entities.length; j++) {
                const d = entities[j];
                if (d.team !== 'def') continue;
                const dist = Math.hypot(d.x - ent.x, d.y - ent.y);
                if (dist < bestD) {
                  bestD = dist;
                  target = d;
                }
              }
              if (target && bestD < 9) {
                const d = bestD || 1;
                ent.vx = ((target.x - ent.x) / d) * 2.5;
                ent.vy = ((target.y - ent.y) / d) * 2.5;
                ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
                ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
              }
            }
            continue;
          }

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
                } else if (ent.id === 'rb' && isRbRunPlay && playElapsedRef.current < 0.38) {
                  mx = 0.85 * dir;
                  my = cfg.selectedOffPlay.runLane ? Math.sign(cfg.selectedOffPlay.runLane.dy) * dir * 0.42 : 0;
                }
              }
              const sprint = keysRef.current['Space'] ? 1.15 : 1.0;
              const runSpeedMult = cfg.selectedOffPlay.category === 'RUN' ? offCarrierBurst : 1.0;
              const mag = Math.hypot(mx, my) || 1;
              ent.vx = mx === 0 && my === 0 ? 0 : (mx / mag) * ent.spd * sprint * runSpeedMult;
              ent.vy = mx === 0 && my === 0 ? 0 : (my / mag) * ent.spd * sprint * runSpeedMult;
            } else if (ent.id === 'qb' && cfg.selectedOffPlay.category !== 'RUN' && !passThrownRef.current) {
              if (playElapsedRef.current < 0.72) {
                ent.vx = -4.5 * dir;
                ent.vy = 0;
              } else {
                ent.vx = 0;
                ent.vy = 0;
              }
              const isPlayAction =
                cfg.selectedOffPlay.id.includes('pa_') ||
                cfg.selectedOffPlay.name.toLowerCase().includes('play action');
              const minReadTime =
                cfg.selectedOffPlay.category === 'DEEP_PASS'
                  ? 2.05
                  : cfg.selectedOffPlay.category === 'MEDIUM_PASS'
                    ? isPlayAction ? 1.82 : 1.68
                    : 1.38;
              if (playElapsedRef.current > minReadTime) {
                // Check pocket pressure on CPU QB
                let nearestRusherDist = 99;
                for (let j = 0; j < entities.length; j++) {
                  const df = entities[j];
                  if (df.team !== 'def' || !df.isRusher) continue;
                  const rd = Math.hypot(df.x - ent.x, df.y - ent.y);
                  if (rd < nearestRusherDist) nearestRusherDist = rd;
                }

                // Smart CPU QB progression: score targets by defender separation + OVR + difficulty accuracy
                let bestTarget: FieldEntity | null = null;
                let bestScore = -999;
                let bestSeparation = 0;
                const noiseAmp = scaleDefenseToDiff ? 1.5 : Math.max(0.4, (1.2 - tuning.cpuOffBoost) * 4.5);
                for (let j = 0; j < entities.length; j++) {
                  const t = entities[j];
                  if (t.team !== 'off' || t.routeIndex === undefined) continue;
                  let minDef = 99;
                  for (let k = 0; k < entities.length; k++) {
                    const df = entities[k];
                    if (df.team !== 'def') continue;
                    const dist = Math.hypot(df.x - t.x, df.y - t.y);
                    if (dist < minDef) minDef = dist;
                  }
                  const score =
                    minDef * 1.4 -
                    cfg.selectedDefPlay.coverageBonus * 0.08 +
                    (t.ovr - 80) * 0.04 +
                    (Math.random() - 0.5) * noiseAmp;
                  if (score > bestScore) {
                    bestScore = score;
                    bestTarget = t;
                    bestSeparation = minDef;
                  }
                }

                const maxPocketHold =
                  cfg.selectedOffPlay.category === 'DEEP_PASS'
                    ? 3.25
                    : cfg.selectedOffPlay.category === 'MEDIUM_PASS'
                      ? 2.95
                      : 2.65;
                const underHotPressure = nearestRusherDist < 2.6;
                const isOpenRead = bestSeparation >= (underHotPressure ? 1.4 : 1.95);
                const shouldThrowNow =
                  bestTarget &&
                  bestTarget.routeIndex !== undefined &&
                  ((isOpenRead && (!underHotPressure || Math.random() < dt * 7.5)) ||
                    playElapsedRef.current >= maxPocketHold);

                if (shouldThrowNow && bestTarget?.routeIndex !== undefined) {
                  cfg.throwToReceiver(bestTarget.routeIndex);
                } else if (nearestRusherDist < 3.4 && playElapsedRef.current > 1.7) {
                  // Slight pocket drift away from immediate edge pressure
                  ent.vx = -1.3 * dir;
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
              const cpuRunSpd = cfg.userOnOffense ? 0.96 : Math.min(1.06, 0.92 + (tuning.cpuOffBoost - 0.9) * 0.35);
              ent.vx = ent.spd * cpuRunSpd * dir;
              ent.vy = Math.max(-ent.spd * 0.7, Math.min(ent.spd * 0.7, steerY));
            }
            ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
            ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
            if (ent.hasBall) {
              ball.x = ent.x;
              ball.y = ent.y;
            }
          } else if (ent.id === 'qb' && isRbRunPlay) {
            if (playElapsedRef.current < 0.35) {
              ent.vx = -2.0 * dir;
              ent.vy = 0;
              ent.x = Math.max(1, Math.min(119, ent.x + ent.vx * dt));
            } else {
              ent.vx = 0;
              ent.vy = 0;
            }
          } else if (ent.isBlocker) {
            // OL block rushers 1-on-1 on pass plays AND pick up LBs/DLs along run lanes on run plays!
            const isRunBlocking = cfg.selectedOffPlay.category === 'RUN';
            const scanRange = isRunBlocking ? 5.6 : 4.6;
            let target: FieldEntity | null = null;
            let bestD = Infinity;
            for (let j = 0; j < entities.length; j++) {
              const d = entities[j];
              if (d.team !== 'def') continue;
              if (!isRunBlocking && !d.isRusher) continue;
              if (isRunBlocking && d.role !== 'DL' && d.role !== 'LB') continue;
              // On pass protection, avoid stacking multiple blockers onto a single rusher when blitzers are free
              let alreadyEngaged = false;
              if (!isRunBlocking) {
                for (let k = 0; k < entities.length; k++) {
                  const mate = entities[k];
                  if (mate.team === 'off' && mate.isBlocker && mate.id !== ent.id && mate.engagedTargetId === d.id) {
                    alreadyEngaged = true;
                    break;
                  }
                }
              }
              const dist = Math.hypot(d.x - ent.x, d.y - ent.y) + (alreadyEngaged ? 3.0 : 0);
              if (dist < bestD) {
                bestD = dist;
                target = d;
              }
            }
            ent.engagedTargetId = target && bestD < scanRange ? target.id : undefined;
            if (target && bestD < scanRange) {
              const rawDist = Math.hypot(target.x - ent.x, target.y - ent.y) || 1;
              const blockDrive = isRunBlocking ? olRunDrive : 1.32;
              ent.vx = ((target.x - ent.x) / rawDist) * blockDrive;
              ent.vy = ((target.y - ent.y) / rawDist) * blockDrive;
              ent.x += ent.vx * dt;
              ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
            }

            // Rare Offensive Holding check on extended pocket/run blocks
            if (
              !activeFlagRef.current &&
              target &&
              bestD < 1.65 &&
              playElapsedRef.current > 2.1 &&
              Math.random() < dt * 0.011
            ) {
              cfg.throwPenaltyFlag({
                refId: 'ump',
                fieldX: ent.x,
                fieldY: ent.y,
                spotBallOn: playStartBallOnRef.current,
                foulSide: 'off',
                foulType: 'OFFENSIVE_HOLDING',
                title: 'Offensive Holding',
                yards: 10,
                autoFirstDown: false,
                playerName: ent.name,
                playerJersey: ent.jersey,
                nflRuleNote: 'NFL Rule 12-1-3: 10-yard penalty from previous spot, replay down.',
              });
            }
          } else if (ent.waypoints && ent.waypoints.length > 0) {
            const wpIdx = ent.waypointIdx ?? 0;
            const wp = ent.waypoints[Math.min(wpIdx, ent.waypoints.length - 1)];
            const dx = wp.x - ent.x;
            const dy = wp.y - ent.y;
            const dist = Math.hypot(dx, dy);
            const routeRate = ent.spd * gpAirRaidBoost * gpPlayActionBoost * wxFootFactor;
            if (dist < 1.2 && wpIdx < ent.waypoints.length - 1) {
              ent.waypointIdx = wpIdx + 1;
            } else if (dist > 0.4) {
              ent.vx = (dx / dist) * routeRate;
              ent.vy = (dy / dist) * routeRate;
              ent.x += ent.vx * dt;
              ent.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, ent.y + ent.vy * dt));
            } else {
              ent.vx = 0;
              ent.vy = 0;
            }
          }
        }

        // 3. Move Defensive / Coverage Players
        const blockShedBoost = playElapsedRef.current > 8.5 ? 1.32 : 1.0;
        const pursuitTarget = carrier ?? (isKickoff ? entities.find((e) => e.id === 'kr') : isRbRunPlay ? rb : qb);
        const runSchemeAdj = Math.max(-0.08, Math.min(0.14, cfg.selectedDefPlay.runStopBonus * 0.014));
        const manSchemeAdj = 1 + cfg.selectedDefPlay.coverageBonus * 0.008;

        for (let i = 0; i < entities.length; i++) {
          const def = entities[i];
          if (def.team !== 'def') continue;

          if (cfg.controlMode === 'PLAYER' && !cfg.userOnOffense && def.id === userDefIdRef.current) {
            let mx = 0;
            let my = 0;
            if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) mx += 1;
            if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) mx -= 1;
            if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) my -= 1;
            if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) my += 1;
            if (mx !== 0 || my !== 0) {
              const sprint = keysRef.current['Space'] ? 1.14 : 1.06;
              const mag = Math.hypot(mx, my);
              def.vx = (mx / mag) * def.spd * sprint;
              def.vy = (my / mag) * def.spd * sprint;
              def.x += def.vx * dt;
              def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
              continue;
            }
          }

          // Check Roughing the Passer right after QB throws forward pass
          if (
            !isKickoff &&
            !activeFlagRef.current &&
            passThrownRef.current &&
            qb &&
            playElapsedRef.current - passThrowTimeRef.current <= 0.58 &&
            playElapsedRef.current - passThrowTimeRef.current > 0.08 &&
            (def.isRusher || def.role === 'DL' || def.role === 'LB') &&
            Math.hypot(def.x - qb.x, def.y - qb.y) < 1.65 &&
            Math.random() < 0.24
          ) {
            cfg.throwPenaltyFlag({
              refId: 'ref',
              fieldX: qb.x,
              fieldY: qb.y,
              spotBallOn: playStartBallOnRef.current,
              foulSide: 'def',
              foulType: 'ROUGHING_THE_PASSER',
              title: 'Roughing the Passer',
              yards: 15,
              autoFirstDown: true,
              playerName: def.name,
              playerJersey: def.jersey,
              nflRuleNote: 'NFL Rule 12-2-11: 15-yard Personal Foul & Automatic First Down.',
            });
          }

          const isBallPastLos = pursuitTarget && (pursuitTarget.x - losX) * dir > 0.5;
          if (ball.inAir) {
            const dx = ball.targetX - def.x;
            const dy = ball.targetY - def.y;
            const dist = Math.hypot(dx, dy) || 1;
            const flightMult = ball.isKick ? 0.72 : defCovMult;
            def.vx = (dx / dist) * def.spd * flightMult;
            def.vy = (dy / dist) * def.spd * flightMult;
          } else if (
            isKickoff ||
            cfg.selectedOffPlay.category === 'RUN' ||
            isBallPastLos ||
            passThrownRef.current ||
            playElapsedRef.current > 8.5
          ) {
            if (pursuitTarget) {
              const isRunPlay = cfg.selectedOffPlay.category === 'RUN' || isKickoff;
              const isDb = def.role === 'CB' || def.role === 'S';
              if (!isKickoff && isRunPlay && isDb && playElapsedRef.current < defDbRunDelay) {
                def.vx = 0;
                def.vy = 0;
                def.x += def.vx * dt;
                def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
                continue;
              }
              if (!isKickoff && isRunPlay && def.role === 'LB' && playElapsedRef.current < defLbRunDelay) {
                def.vx = -0.35 * dir;
                def.vy = 0;
                def.x += def.vx * dt;
                def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
                continue;
              }

              const dx = pursuitTarget.x - def.x;
              const dy = pursuitTarget.y - def.y;
              const dist = Math.hypot(dx, dy) || 1;
              let blocked = false;
              if (playElapsedRef.current <= 8.5) {
                const blockDist = isRunPlay ? runBlockRadius : 1.7;
                for (let j = 0; j < entities.length; j++) {
                  const ol = entities[j];
                  if (ol.team === 'off' && ol.isBlocker && Math.hypot(ol.x - def.x, ol.y - def.y) < blockDist) {
                    blocked = true;
                    break;
                  }
                }
              }
              const pursuitMult = isRunPlay
                ? isKickoff
                  ? defPursuitMult
                  : Math.max(0.7, defPursuitMult + runSchemeAdj)
                : defRushMult;
              const holdFactor = isRunPlay ? defBlockHold : 0.25 * defRushMult;
              const blockFactor = blocked ? holdFactor : 1.0 * blockShedBoost;
              def.vx = (dx / dist) * def.spd * blockFactor * pursuitMult;
              def.vy = (dy / dist) * def.spd * blockFactor * pursuitMult;
            }
          } else if (def.isRusher && pursuitTarget) {
            const dx = pursuitTarget.x - def.x;
            const dy = pursuitTarget.y - def.y;
            const dist = Math.hypot(dx, dy) || 1;
            const isShedActive = Boolean(def.shedUntil && playElapsedRef.current < def.shedUntil);
            let blocked = false;
            let blockerOvr = 78;
            if (!isShedActive) {
              for (let j = 0; j < entities.length; j++) {
                const ol = entities[j];
                if (
                  ol.team === 'off' &&
                  ol.isBlocker &&
                  (ol.engagedTargetId === def.id || !ol.engagedTargetId) &&
                  Math.hypot(ol.x - def.x, ol.y - def.y) < 1.75
                ) {
                  blocked = true;
                  blockerOvr = ol.ovr;
                  break;
                }
              }
            }
            // Balanced pass-rush win / swim-move shed check so pockets hold ~2.2-2.7s before elite rushers break free
            if (blocked && playElapsedRef.current > 1.15) {
              const ovrEdge = Math.max(-0.04, (def.ovr - blockerOvr) * 0.008);
              const timeWear = playElapsedRef.current > 2.6 ? 0.18 : 0;
              const shedProbPerSec = Math.max(0.06, (0.11 + ovrEdge + timeWear) * defRushMult);
              if (Math.random() < dt * shedProbPerSec) {
                blocked = false;
                def.shedUntil = playElapsedRef.current + 0.95;
                def.x = clampFieldX(def.x - 0.25 * dir);
              }
            }
            const rushFactor = blocked ? 0.20 * defRushMult : (isShedActive ? 1.02 : 0.96) * defRushMult;
            def.vx = (dx / dist) * def.spd * rushFactor;
            def.vy = (dy / dist) * def.spd * rushFactor;
          } else if (def.assignedTargetId) {
            const tgt = entities.find((o) => o.id === def.assignedTargetId);
            if (tgt) {
              const dx = tgt.x + 0.8 * dir - def.x;
              const dy = tgt.y - def.y;
              const dist = Math.hypot(dx, dy) || 1;
              def.vx = (dx / dist) * def.spd * defCovMult * manSchemeAdj;
              def.vy = (dy / dist) * def.spd * defCovMult * manSchemeAdj;

              // Rare Defensive Holding before pass is thrown
              if (
                !activeFlagRef.current &&
                !passThrownRef.current &&
                dist < 1.5 &&
                playElapsedRef.current > 0.7 &&
                playElapsedRef.current < 2.2 &&
                Math.random() < dt * 0.015
              ) {
                cfg.throwPenaltyFlag({
                  refId: 'ump',
                  fieldX: def.x,
                  fieldY: def.y,
                  spotBallOn: playStartBallOnRef.current,
                  foulSide: 'def',
                  foulType: 'DEFENSIVE_HOLDING',
                  title: 'Defensive Holding',
                  yards: 5,
                  autoFirstDown: true,
                  playerName: def.name,
                  playerJersey: def.jersey,
                  nflRuleNote: 'NFL Rule 12-1-6: 5-yard penalty & Automatic First Down.',
                });
              }
            }
          } else if (def.zonePos) {
            // Zone pattern-matching: shade toward nearest offensive receiver within 8.5 yds of zone landmark
            let zoneThreat: FieldEntity | null = null;
            let bestThreatDist = 8.5;
            for (let j = 0; j < entities.length; j++) {
              const rec = entities[j];
              if (rec.team !== 'off' || rec.routeIndex === undefined) continue;
              const dToZone = Math.hypot(rec.x - def.zonePos.x, rec.y - def.zonePos.y);
              if (dToZone < bestThreatDist) {
                bestThreatDist = dToZone;
                zoneThreat = rec;
              }
            }
            const anchorX = zoneThreat ? def.zonePos.x * 0.35 + zoneThreat.x * 0.65 : def.zonePos.x;
            const anchorY = zoneThreat ? def.zonePos.y * 0.35 + zoneThreat.y * 0.65 : def.zonePos.y;
            const dx = anchorX - def.x;
            const dy = anchorY - def.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.7) {
              def.vx = (dx / dist) * def.spd * 0.86 * defCovMult;
              def.vy = (dy / dist) * def.spd * 0.86 * defCovMult;
            } else {
              def.vx = 0;
              def.vy = 0;
            }
          }

          def.x += def.vx * dt;
          def.y = Math.max(1.5, Math.min(FIELD_WID - 1.5, def.y + def.vy * dt));
        }

        // 4A. Handle Ball in Air (Pass Arrival + DPI/OPI Flag Checks)
        if (ball.inAir && !ball.isKick && phaseRef.current === 'LIVE_PLAY') {
          ball.progress += dt / ball.duration;
          const p = Math.min(1, ball.progress);
          ball.x = ball.startX + (ball.targetX - ball.startX) * p;
          ball.y = ball.startY + (ball.targetY - ball.startY) * p;
          const passAirDist = Math.hypot(ball.targetX - ball.startX, ball.targetY - ball.startY);
          const peakArc = Math.min(7.2, Math.max(2.6, passAirDist * 0.17));
          ball.z = Math.sin(p * Math.PI) * peakArc;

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
            const schemeCovBoost = cfg.selectedDefPlay.coverageBonus * 0.011;
            const wrOvrEdge = ((target?.ovr ?? 80) - (nearestDef?.ovr ?? 80)) * 0.004;
            const defContestRaw =
              defDist < 2.2
                ? Math.max(0, (2.2 - defDist) * 0.165 * defCovMult + schemeCovBoost - wrOvrEdge)
                : 0;
            // NCAA 1-foot inbounds catch rule gives receivers a slight completion edge
            const defContest = defContestRaw * (cfg.isNcaa ? 0.88 : 1);
            const baseInt = scaleDefenseToDiff ? tuning.intChance : 0.048;
            const intProb =
              defDist < 1.5 && nearestDef
                ? Math.max(0.012, Math.min(0.17, baseInt * 0.85 + (nearestDef.ovr - 80) * 0.0028 + schemeCovBoost * 0.4))
                : 0.007;

            // Check Defensive Pass Interference (NFL = Spot Foul; NCAA = Max 15 yds + Auto 1st Down)
            const foulBallOn = Math.round(fieldXToBallOn(ball.targetX, dir));
            if (
              !activeFlagRef.current &&
              nearestDef &&
              target &&
              defDist < 2.1 &&
              foulBallOn > playStartBallOnRef.current + 2 &&
              Math.random() < (defDist < 1.55 ? 0.105 : 0.055)
            ) {
              const rawDpiYds = Math.max(1, foulBallOn - playStartBallOnRef.current);
              const cappedYds = cfg.isNcaa ? Math.min(15, rawDpiYds) : rawDpiYds;
              cfg.throwPenaltyFlag({
                refId: 'bj',
                fieldX: ball.targetX,
                fieldY: ball.targetY,
                spotBallOn: foulBallOn,
                foulSide: 'def',
                foulType: 'DEF_PASS_INTERFERENCE',
                title: 'Defensive Pass Interference',
                yards: cappedYds,
                autoFirstDown: true,
                isSpotFoul: !cfg.isNcaa,
                playerName: nearestDef.name,
                playerJersey: nearestDef.jersey,
                nflRuleNote: cfg.isNcaa
                  ? 'NCAA Rule 7-3-8: 15-yard max Pass Interference (or spot if <15 yds) & Automatic First Down.'
                  : 'NFL Rule 8-5-4: Spot foul & Automatic First Down (1-yd line if in endzone).',
              });
            }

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
            } else if (recDist < 3.8 && Math.random() > defContest && target) {
              // Check Offensive Pass Interference on tight push-off catches
              if (
                !activeFlagRef.current &&
                nearestDef &&
                defDist < 1.8 &&
                foulBallOn > playStartBallOnRef.current + 3 &&
                Math.random() < 0.045
              ) {
                cfg.throwPenaltyFlag({
                  refId: 'bj',
                  fieldX: ball.targetX,
                  fieldY: ball.targetY,
                  spotBallOn: playStartBallOnRef.current,
                  foulSide: 'off',
                  foulType: 'OFF_PASS_INTERFERENCE',
                  title: 'Offensive Pass Interference',
                  yards: 10,
                  autoFirstDown: false,
                  playerName: target.name,
                  playerJersey: target.jersey,
                  nflRuleNote: 'NFL Rule 8-5-4: 10-yard penalty from previous spot, replay down.',
                });
              }

              target.hasBall = true;
              ball.x = target.x;
              ball.y = target.y;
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

        // 4B. Handle Kickoff Flight & Catch / Touchback
        if (ball.inAir && ball.isKick && phaseRef.current === 'LIVE_PLAY') {
          ball.progress += dt / ball.duration;
          const p = Math.min(1, ball.progress);
          ball.x = ball.startX + (ball.targetX - ball.startX) * p;
          ball.y = ball.startY + (ball.targetY - ball.startY) * p;
          ball.z = Math.sin(p * Math.PI) * (ball.duration < 1.1 ? 3.2 : 10.5);

          if (p >= 1) {
            ball.inAir = false;
            ball.isKick = false;
            ball.z = 0;

            if (kickoffTouchbackRef.current) {
              isKickoffPlayRef.current = false;
              kickoffTouchbackRef.current = false;
              audioEngine.playWhistle(true);
              cfg.flashBanner('TOUCHBACK · 1ST & 10 AT 25', 1600);
              cfg.addLog(`${cfg.offTeam.abbr} downs the kickoff in the endzone — Touchback to their 25-yard line.`);
              cfg.setTouchbackSpot();
            } else {
              const catcher =
                entities.find((e) => e.id === ball.targetEntityId) ??
                entities.find((e) => e.id === 'kr') ??
                entities.find((e) => e.team === 'off');
              if (catcher) {
                catcher.hasBall = true;
                ball.x = catcher.x;
                ball.y = catcher.y;
                playStartBallOnRef.current = Math.max(0, Math.round(fieldXToBallOn(catcher.x, dir)));
                tackleImmunityUntilRef.current = playElapsedRef.current + 0.35;
                cfg.flashBanner('KICKOFF RETURN!', 1000);
              }
            }
          }
        }

        // 5. Check Touchdown, Safety, or Tackle for Ball Carrier (+ Face Mask / Personal Foul checks)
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
              description: isKickoff
                ? `KICKOFF RETURN TOUCHDOWN! ${activeCarrier.name} takes it ${yds} yards to the house!`
                : isPass
                  ? `TOUCHDOWN! ${qb?.name ?? 'QB'} hits ${activeCarrier.name} for a ${yds}-yard score!`
                  : `TOUCHDOWN! ${activeCarrier.name} bursts into the endzone from ${yds} yards out!`,
              passerId: !isKickoff && isPass ? qb?.playerId : undefined,
              receiverId: !isKickoff && isPass ? activeCarrier.playerId : undefined,
              runnerId: isKickoff || !isPass ? activeCarrier.playerId : undefined,
            });
          } else {
            const isUserRun = (isKickoff || (cfg.selectedOffPlay.category === 'RUN' && !passThrownRef.current)) && cfg.userOnOffense;
            const isPocketQb = !isKickoff && activeCarrier.id === 'qb' && cfg.selectedOffPlay.category !== 'RUN' && !passThrownRef.current;
            const tackleRad = isUserRun ? tuning.tackleRadius : isPocketQb ? 1.35 : 1.28;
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
            if (tackler) {
              const ovrEdge = (activeCarrier.ovr - tackler.ovr) * 0.004;
              const rawBreakOdds = Math.max(0.02, Math.min(0.6, offBreakOddsBase + ovrEdge));
              const breakOdds = isPocketQb ? rawBreakOdds * 0.55 : rawBreakOdds;
              if (Math.random() < breakOdds) {
                tackler.x = Math.max(1, Math.min(119, tackler.x - 2.3 * dir));
                tackleImmunityUntilRef.current =
                  playElapsedRef.current +
                  (cfg.difficulty === 'ROOKIE' ? 0.85 : cfg.difficulty === 'PRO' ? 0.75 : 0.65);
                if (isUserRun) cfg.flashBanner('BROKEN TACKLE!', 900);
                tackler = undefined;
              }
            }
            if (tackler) {
              const rawSpot = Math.round(fieldXToBallOn(activeCarrier.x, dir));
              const spot = isKickoff ? Math.max(20, rawSpot) : rawSpot;

              // Face Mask or Sideline Personal Foul check on Tackle
              if (!activeFlagRef.current && spot > 0) {
                const nearSideline = activeCarrier.y < 5.2 || activeCarrier.y > FIELD_WID - 5.2;
                const lateralCut = Math.abs(activeCarrier.vy) > 1.8;
                const tackleFoulRoll = Math.random();
                if (tackleFoulRoll < (lateralCut ? 0.032 : 0.018)) {
                  // Defensive Face Mask (15 yds + Auto 1st Down)
                  cfg.throwPenaltyFlag({
                    refId: 'ump',
                    fieldX: activeCarrier.x,
                    fieldY: activeCarrier.y,
                    spotBallOn: spot,
                    foulSide: 'def',
                    foulType: 'FACE_MASK_DEF',
                    title: 'Face Mask (Personal Foul)',
                    yards: 15,
                    autoFirstDown: true,
                    playerName: tackler.name,
                    playerJersey: tackler.jersey,
                    nflRuleNote: 'NFL Rule 12-2-14: Grabbing facemask. 15-yard penalty & Automatic First Down.',
                  });
                } else if (tackleFoulRoll < (nearSideline ? 0.068 : 0.030)) {
                  // Defensive Personal Foul / NCAA Targeting (Rule 9-1-4)
                  cfg.throwPenaltyFlag({
                    refId: 'ref',
                    fieldX: activeCarrier.x,
                    fieldY: activeCarrier.y,
                    spotBallOn: spot,
                    foulSide: 'def',
                    foulType: 'PERSONAL_FOUL_DEF',
                    title: cfg.isNcaa
                      ? nearSideline
                        ? 'Personal Foul (Late Hit OOB)'
                        : 'Targeting / Unnecessary Roughness'
                      : nearSideline
                        ? 'Personal Foul (Late Hit OOB)'
                        : 'Personal Foul (Unnecessary Roughness)',
                    yards: 15,
                    autoFirstDown: true,
                    playerName: tackler.name,
                    playerJersey: tackler.jersey,
                    nflRuleNote: cfg.isNcaa
                      ? 'NCAA Rule 9-1-4: 15-yard Targeting / Personal Foul & Automatic First Down.'
                      : 'NFL Rule 12-2-6: 15-yard Personal Foul from dead-ball spot & Automatic First Down.',
                  });
                } else if (!isKickoff && tackleFoulRoll < 0.038) {
                  // Rare Offensive Face Mask (Stiff-arm grab, 15 yds)
                  cfg.throwPenaltyFlag({
                    refId: 'ump',
                    fieldX: activeCarrier.x,
                    fieldY: activeCarrier.y,
                    spotBallOn: spot,
                    foulSide: 'off',
                    foulType: 'FACE_MASK_OFF',
                    title: 'Face Mask (Offense)',
                    yards: 15,
                    autoFirstDown: false,
                    playerName: activeCarrier.name,
                    playerJersey: activeCarrier.jersey,
                    nflRuleNote: 'NFL Rule 12-2-14: Ball carrier grabbed facemask. 15-yard penalty, replay down.',
                  });
                }
              }

              if (rawSpot <= 0 && (!isKickoff || playStartBallOnRef.current > 0)) {
                cfg.resolvePlayOutcome({
                  type: 'SAFETY',
                  newBallOn: 0,
                  yardsGained: -playStartBallOnRef.current,
                  description: `SAFETY! ${tackler.name} drops ${activeCarrier.name} in the endzone!`,
                  tacklerId: tackler.playerId,
                });
              } else {
                const yds = spot - playStartBallOnRef.current;
                const isSack =
                  !isKickoff &&
                  activeCarrier.id === 'qb' &&
                  cfg.selectedOffPlay.category !== 'RUN' &&
                  !passThrownRef.current &&
                  yds <= 0;
                const isPass = !isKickoff && passThrownRef.current;
                cfg.resolvePlayOutcome({
                  type: 'TACKLE',
                  newBallOn: spot,
                  yardsGained: yds,
                  isSack,
                  description: isKickoff
                    ? `${activeCarrier.name} returns the kickoff ${Math.max(0, yds)} yards to the ${spot}-yard line, tackled by ${tackler.name}.`
                    : isSack
                      ? `SACK! ${tackler.name} brings down ${activeCarrier.name} for ${yds === 0 ? 'no gain' : `a loss of ${Math.abs(yds)} yards`}.`
                      : isPass
                        ? `${activeCarrier.name} catches the pass for ${yds} yards, tackled by ${tackler.name}.`
                        : `${activeCarrier.name} rushes for ${yds >= 0 ? `+${yds}` : yds} yards, stopped by ${tackler.name}.`,
                  passerId: isPass ? qb?.playerId : undefined,
                  receiverId: isPass ? activeCarrier.playerId : undefined,
                  runnerId: !isKickoff && !isPass && !isSack ? activeCarrier.playerId : undefined,
                  tacklerId: tackler.playerId,
                });
              }
            }
          }
        }
      }

      // ================= RENDER CANVAS (only when live, snowing/raining on field, or dirty) =================
      const canvas = canvasRef.current;
      const wxCond = cfg.weather?.condition ?? 'Clear';
      const hasAnimatedWeather = wxCond === 'Rain' || wxCond === 'Snow';
      if (canvas && (curPhase === 'LIVE_PLAY' || dirtyCanvasRef.current || (hasAnimatedWeather && curPhase === 'PRE_SNAP'))) {
        dirtyCanvasRef.current = false;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const scaleX = W / FIELD_LEN;
          const scaleY = H / FIELD_WID;

          // Madden 27 Multi-Tone Mowed Turf Stripes (lightly frosted in Snow)
          for (let yd = 0; yd < 100; yd += 5) {
            ctx.fillStyle =
              wxCond === 'Snow'
                ? (yd / 5) % 2 === 0
                  ? '#1A4B34'
                  : '#205B3F'
                : (yd / 5) % 2 === 0
                  ? '#114A27'
                  : '#165E33';
            ctx.fillRect((10 + yd) * scaleX, 0, 5 * scaleX + 0.5, H);
          }

          // Subtle horizontal stadium mow sheen & prime-time floodlight glow
          const mowSheen = ctx.createLinearGradient(0, 0, 0, H);
          mowSheen.addColorStop(0, 'rgba(2, 6, 12, 0.28)');
          mowSheen.addColorStop(0.22, 'rgba(255, 255, 255, 0.03)');
          mowSheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
          mowSheen.addColorStop(0.78, 'rgba(255, 255, 255, 0.03)');
          mowSheen.addColorStop(1, 'rgba(2, 6, 12, 0.28)');
          ctx.fillStyle = mowSheen;
          ctx.fillRect(10 * scaleX, 0, 100 * scaleX, H);

          // Team Endzones (each team owns an endzone, switching sides at Q2 & Q4)
          const sides = getFieldSides(cfg.quarter);
          const leftEndTeam = sides.leftTeam === 'home' ? cfg.homeTeam : cfg.awayTeam;
          const rightEndTeam = sides.rightTeam === 'home' ? cfg.homeTeam : cfg.awayTeam;
          ctx.fillStyle = leftEndTeam.primaryColor;
          ctx.fillRect(0, 0, 10 * scaleX, H);
          ctx.fillStyle = rightEndTeam.primaryColor;
          ctx.fillRect(110 * scaleX, 0, 10 * scaleX, H);

          // Subtle endzone secondary accent bars & diagonal sheen
          ctx.fillStyle = leftEndTeam.secondaryColor;
          ctx.fillRect(0, 0, 8, H);
          ctx.fillStyle = rightEndTeam.secondaryColor;
          ctx.fillRect(W - 8, 0, 8, H);

          // Endzone Outlined Broadcast Text
          ctx.save();
          ctx.font = '800 28px "Barlow Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.translate(5.2 * scaleX, H / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 4;
          ctx.strokeText(leftEndTeam.name.toUpperCase(), 0, 0);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillText(leftEndTeam.name.toUpperCase(), 0, 0);
          ctx.restore();

          ctx.save();
          ctx.font = '800 28px "Barlow Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.translate(114.8 * scaleX, H / 2);
          ctx.rotate(Math.PI / 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 4;
          ctx.strokeText(rightEndTeam.name.toUpperCase(), 0, 0);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillText(rightEndTeam.name.toUpperCase(), 0, 0);
          ctx.restore();

          // Sideline & Endzone boundary lines
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.lineWidth = 3.5;
          ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

          // Yard lines & Numbers
          ctx.lineWidth = 1.5;
          for (let yd = 0; yd <= 100; yd += 5) {
            const x = (10 + yd) * scaleX;
            ctx.strokeStyle = yd === 0 || yd === 100 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.42)';
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
            ctx.stroke();

            if (yd >= 10 && yd <= 90 && yd % 10 === 0) {
              const label = yd <= 50 ? String(yd) : String(100 - yd);
              ctx.font = '800 19px "Barlow Condensed", sans-serif';
              ctx.fillStyle = 'rgba(255,255,255,0.58)';
              ctx.textAlign = 'center';
              ctx.fillText(label, x, 28);
              ctx.fillText(label, x, H - 15);
            }
          }

          // Hash marks (NCAA college hashes are wider: 40 ft wide vs NFL 18.5 ft)
          ctx.strokeStyle = 'rgba(255,255,255,0.34)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          const hashTopY1 = cfg.isNcaa ? H * 0.33 : H * 0.37;
          const hashTopY2 = cfg.isNcaa ? H * 0.35 : H * 0.39;
          const hashBotY1 = cfg.isNcaa ? H * 0.65 : H * 0.61;
          const hashBotY2 = cfg.isNcaa ? H * 0.67 : H * 0.63;
          for (let yd = 1; yd < 100; yd++) {
            const x = (10 + yd) * scaleX;
            ctx.moveTo(x, hashTopY1);
            ctx.lineTo(x, hashTopY2);
            ctx.moveTo(x, hashBotY1);
            ctx.lineTo(x, hashBotY2);
          }
          ctx.stroke();

          // Beveled Midfield Logo Crest (Bowl / CFP / Conf Champ / Home Shield)
          ctx.save();
          const midX = 60 * scaleX;
          const midY = H / 2;
          const isPostseasonCrest = cfg.isCfpPlayoff || cfg.isBowlGame || cfg.isConferenceChampionship;
          ctx.beginPath();
          ctx.arc(midX, midY, 29, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(midX, midY, 26, 0, Math.PI * 2);
          ctx.fillStyle = cfg.isCfpPlayoff
            ? '#78350F'
            : isPostseasonCrest
              ? '#0F172A'
              : cfg.homeTeam.primaryColor;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = isPostseasonCrest ? '#F59E0B' : cfg.homeTeam.secondaryColor;
          ctx.stroke();
          ctx.font = '800 15px "Barlow Condensed", sans-serif';
          ctx.fillStyle = isPostseasonCrest ? '#FCD34D' : '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const midfieldLabel = cfg.isCfpPlayoff
            ? 'CFP'
            : cfg.isConferenceChampionship
              ? 'CONF'
              : cfg.isBowlGame
                ? 'BOWL'
                : cfg.homeTeam.abbr;
          ctx.fillText(midfieldLabel, midX, midY + 0.5);
          ctx.restore();

          // Goalposts
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(4, H / 2 - 22, 5, 44);
          ctx.fillRect(W - 9, H / 2 - 22, 5, 44);

          // Line of Scrimmage (Neon Broadcast Blue) & 1st Down Line (Gold)
          const drawDir = getAttackDir(cfg.possession, cfg.quarter);
          if (curPhase === 'KICKOFF' || isKickoffPlayRef.current) {
            const teeLineX = ballOnToFieldX(65, drawDir) * scaleX;
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(teeLineX, 0);
            ctx.lineTo(teeLineX, H);
            ctx.stroke();
          } else {
            const losX = ballOnToFieldX(cfg.ballOn, drawDir) * scaleX;
            ctx.save();
            ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
            ctx.shadowBlur = 8;
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(losX, 0);
            ctx.lineTo(losX, H);
            ctx.stroke();
            ctx.restore();

            // Subtle attack direction arrows beside LOS
            ctx.fillStyle = 'rgba(56,189,248,0.9)';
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
              ctx.save();
              ctx.shadowColor = 'rgba(250, 204, 21, 0.75)';
              ctx.shadowBlur = 8;
              ctx.strokeStyle = '#FACC15';
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.moveTo(fdX, 0);
              ctx.lineTo(fdX, H);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Pre-Snap Glowing Play Art Route Preview with Arrowheads
          if (curPhase === 'PRE_SNAP' || curPhase === 'PLAY_CALL') {
            for (let i = 0; i < entities.length; i++) {
              const ent = entities[i];
              if (ent.team !== 'off' || !ent.waypoints || ent.waypoints.length === 0) continue;
              ctx.save();
              const isPrimaryRoute = Boolean(ent.routeKey);
              ctx.strokeStyle = isPrimaryRoute ? '#FACC15' : 'rgba(56, 189, 248, 0.65)';
              ctx.shadowColor = isPrimaryRoute ? 'rgba(250, 204, 21, 0.65)' : 'rgba(56, 189, 248, 0.35)';
              ctx.shadowBlur = isPrimaryRoute ? 6 : 3;
              ctx.lineWidth = isPrimaryRoute ? 2.4 : 1.8;
              ctx.setLineDash(isPrimaryRoute ? [6, 3] : [4, 4]);
              ctx.beginPath();
              ctx.moveTo(ent.x * scaleX, ent.y * scaleY);
              ent.waypoints.forEach((wp) => {
                ctx.lineTo(wp.x * scaleX, wp.y * scaleY);
              });
              ctx.stroke();

              // Route endpoint arrowhead
              const lastWp = ent.waypoints[ent.waypoints.length - 1];
              const prevWp =
                ent.waypoints.length > 1
                  ? ent.waypoints[ent.waypoints.length - 2]
                  : { x: ent.x, y: ent.y };
              const ex = lastWp.x * scaleX;
              const ey = lastWp.y * scaleY;
              const ang = Math.atan2(ey - prevWp.y * scaleY, ex - prevWp.x * scaleX);
              ctx.setLineDash([]);
              ctx.fillStyle = isPrimaryRoute ? '#FACC15' : 'rgba(56, 189, 248, 0.8)';
              ctx.beginPath();
              ctx.moveTo(ex + Math.cos(ang) * 4, ey + Math.sin(ang) * 4);
              ctx.lineTo(ex - Math.cos(ang - 0.55) * 7, ey - Math.sin(ang - 0.55) * 7);
              ctx.lineTo(ex - Math.cos(ang + 0.55) * 7, ey - Math.sin(ang + 0.55) * 7);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }

          // Draw 22 Players (Madden 27 Layered Helmet + Shoulder Pad Tokens)
          for (let i = 0; i < entities.length; i++) {
            const ent = entities[i];
            const px = ent.x * scaleX;
            const py = ent.y * scaleY;
            const radius = 9.5;

            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(px, py + 5.5, radius + 0.5, radius * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();

            if (ent.hasBall) {
              ctx.save();
              ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
              ctx.shadowBlur = 9;
              ctx.strokeStyle = '#FACC15';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(px, py, radius + 4.8, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            } else if (
              !cfg.userOnOffense &&
              cfg.controlMode === 'PLAYER' &&
              ent.id === userDefIdRef.current
            ) {
              ctx.save();
              ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
              ctx.shadowBlur = 8;
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(px, py, radius + 4.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            const teamObj = ent.team === 'off' ? cfg.offTeam : cfg.defTeam;
            const isHomeKitSide = teamObj.id === cfg.homeTeam.id;
            const activeUniformKit = teamObj.uniforms
              ? isHomeKitSide
                ? teamObj.uniforms.home
                : teamObj.uniforms.away
              : null;
            const jerseyFill = activeUniformKit ? activeUniformKit.jerseyColor : teamObj.primaryColor;
            const helmetBorder = activeUniformKit
              ? activeUniformKit.helmetColor
              : ent.team === 'off'
                ? '#FFFFFF'
                : teamObj.secondaryColor;
            const numFill = activeUniformKit ? activeUniformKit.numberColor : '#FFFFFF';

            // Base jersey fill + helmet/pants ring
            ctx.fillStyle = jerseyFill;
            ctx.beginPath();
            ctx.arc(px, py, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = activeUniformKit ? 2.6 : 2;
            ctx.strokeStyle = helmetBorder;
            ctx.stroke();

            if (activeUniformKit) {
              ctx.fillStyle = activeUniformKit.pantsColor;
              ctx.beginPath();
              ctx.arc(px, py + radius - 1.5, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }

            // Specular helmet crown highlight
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.ellipse(px - 2.5, py - 3.2, 4.2, 2.2, -0.35, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillStyle = numFill;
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
              const badgeY = py < 30 ? py + 22 : py - 22;
              ctx.fillStyle = '#F59E0B';
              ctx.beginPath();
              ctx.arc(px, badgeY, 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = '700 9px "JetBrains Mono", monospace';
              ctx.fillStyle = '#0B0F17';
              ctx.fillText(ent.routeKey, px, badgeY + 0.5);
            }
          }

          // Draw 3 On-Field NFL Referees (Black & White Zebra Stripes + Ref Cap)
          const fieldRefs = refsRef.current;
          for (let rIdx = 0; rIdx < fieldRefs.length; rIdx++) {
            const ref = fieldRefs[rIdx];
            const rx = ref.x * scaleX;
            const ry = ref.y * scaleY;
            const rRad = 8;

            ctx.save();
            ctx.beginPath();
            ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(rx - rRad, ry - rRad, rRad * 2, rRad * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(rx - 5.5, ry - rRad, 2.5, rRad * 2);
            ctx.fillRect(rx - 0.5, ry - rRad, 2.5, rRad * 2);
            ctx.fillRect(rx + 4.5, ry - rRad, 2.5, rRad * 2);
            ctx.restore();

            ctx.strokeStyle = ref.id === 'ref' ? '#FFFFFF' : '#0F172A';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
            ctx.stroke();

            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.fillStyle = ref.id === 'ref' ? '#FFFFFF' : '#E2E8F0';
            ctx.textAlign = 'center';
            ctx.fillText(ref.label, rx, ry - 11);
          }

          // Draw Thrown Yellow Penalty Flag on the Turf
          const flag = activeFlagRef.current;
          if (flag) {
            const p = Math.min(1, flag.progress);
            const fx = (flag.startX + (flag.x - flag.startX) * p) * scaleX;
            const fz = Math.sin(p * Math.PI) * 18;
            const fy = (flag.startY + (flag.y - flag.startY) * p) * scaleY - fz;

            ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(fx, fy, 11, 0, Math.PI * 2);
            ctx.stroke();

            ctx.save();
            ctx.translate(fx, fy);
            ctx.rotate(-0.35);
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#854D0E';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-6, -4);
            ctx.lineTo(7, -2);
            ctx.lineTo(5, 5);
            ctx.lineTo(-5, 3);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            ctx.font = '800 8px "JetBrains Mono", monospace';
            ctx.fillStyle = '#FACC15';
            ctx.textAlign = 'center';
            ctx.fillText('FLAG', fx, fy + 16);
          }

          // Draw Football (Prolate rotated leather ball along flight arc, tucked at hip when carried)
          const carrierEnt = !ball.inAir ? entities.find((e) => e.hasBall) : undefined;
          const ballDir = playDirRef.current;

          if (ball.inAir) {
            const p = Math.max(0, Math.min(1, ball.progress));
            const sx = ball.startX * scaleX;
            const sy = ball.startY * scaleY;
            const tx = ball.targetX * scaleX;
            const ty = ball.targetY * scaleY;
            const passDistYds = Math.hypot(ball.targetX - ball.startX, ball.targetY - ball.startY);
            const arcPeakYds = ball.isKick
              ? (ball.duration < 1.1 ? 3.2 : 10.5)
              : Math.min(7.2, Math.max(2.6, passDistYds * 0.17));
            const arcLiftPx = arcPeakYds * 2.8;

            // Subtle target landing ring + remaining flight trail for passes
            if (!ball.isKick) {
              ctx.save();
              ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
              ctx.lineWidth = 1.4;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(ball.x * scaleX, Math.max(9, Math.min(H - 9, ball.y * scaleY - ball.z * 2.8)));
              ctx.lineTo(tx, ty);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(tx, ty, 7.5 + (1 - p) * 5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Ground shadow beneath airborne ball
            const groundX = ball.x * scaleX;
            const groundY = Math.min(H - 4, ball.y * scaleY + 4);
            const shadowScale = Math.max(0.55, 1 - ball.z * 0.045);
            ctx.fillStyle = `rgba(0,0,0,${(0.38 * shadowScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(groundX, groundY, 6 * shadowScale, 3.2 * shadowScale, 0, 0, Math.PI * 2);
            ctx.fill();

            // Screen-space tangent angle following the parabolic arc
            const dxScreen = tx - sx;
            const dyScreen = ty - sy - Math.cos(p * Math.PI) * Math.PI * arcLiftPx * 0.38;
            const angle = Math.hypot(dxScreen, dyScreen) > 1 ? Math.atan2(dyScreen, dxScreen) : 0;
            const bx = ball.x * scaleX;
            const by = Math.max(9, Math.min(H - 9, ball.y * scaleY - ball.z * 2.8));
            const altScale = 1 + ball.z * 0.045;

            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(angle);
            ctx.scale(altScale, altScale);

            // Tapered prolate leather football silhouette
            ctx.fillStyle = '#9A4312';
            ctx.strokeStyle = '#FDE68A';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(-7.2, 0);
            ctx.quadraticCurveTo(0, -4.8, 7.2, 0);
            ctx.quadraticCurveTo(0, 4.8, -7.2, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // White end-stripes + center laces
            ctx.strokeStyle = '#F8FAFC';
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(-3.8, -2.5);
            ctx.lineTo(-3.8, 2.5);
            ctx.moveTo(3.8, -2.5);
            ctx.lineTo(3.8, 2.5);
            // Main seam + 3 laces
            ctx.moveTo(-2.1, 0);
            ctx.lineTo(2.1, 0);
            ctx.moveTo(-1.3, -1.1);
            ctx.lineTo(-1.3, 1.1);
            ctx.moveTo(0, -1.1);
            ctx.lineTo(0, 1.1);
            ctx.moveTo(1.3, -1.1);
            ctx.lineTo(1.3, 1.1);
            ctx.stroke();
            ctx.restore();
          } else {
            // Tucked cleanly at carrier's arm/hip (never obscuring helmet jersey number) or resting on turf
            const bx = carrierEnt
              ? carrierEnt.x * scaleX + ballDir * 7.5
              : ball.x * scaleX;
            const by = carrierEnt
              ? Math.max(8, Math.min(H - 8, carrierEnt.y * scaleY + 3.5))
              : Math.max(8, Math.min(H - 8, ball.y * scaleY));
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(carrierEnt ? ballDir * 0.35 : 0);
            ctx.fillStyle = '#92400E';
            ctx.strokeStyle = '#FDE68A';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(-5.8, 0);
            ctx.quadraticCurveTo(0, -3.6, 5.8, 0);
            ctx.quadraticCurveTo(0, 3.6, -5.8, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#F8FAFC';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(-1.6, 0);
            ctx.lineTo(1.6, 0);
            ctx.stroke();
            ctx.restore();
          }

          // Live Stadium Weather Particles (Rain / Snow)
          if (wxCond === 'Rain') {
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            const phaseOffset = now * 0.45;
            for (let p = 0; p < 55; p++) {
              const rx = ((p * 97 + phaseOffset * 0.35) % (W + 40)) - 20;
              const ry = ((p * 61 + phaseOffset * 1.1) % (H + 30)) - 15;
              ctx.moveTo(rx, ry);
              ctx.lineTo(rx - 5, ry + 14);
            }
            ctx.stroke();
          } else if (wxCond === 'Snow') {
            ctx.fillStyle = 'rgba(241, 245, 249, 0.48)';
            const phaseOffset = now * 0.08;
            for (let p = 0; p < 48; p++) {
              const sx = (p * 113 + Math.sin(now * 0.002 + p) * 18 + phaseOffset * 0.4) % W;
              const sy = (p * 73 + phaseOffset * (0.9 + (p % 3) * 0.25)) % H;
              const rad = p % 3 === 0 ? 2.2 : 1.5;
              ctx.beginPath();
              ctx.arc(sx, sy, rad, 0, Math.PI * 2);
              ctx.fill();
            }
          }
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
    setPendingPenalty(null);
    activeFlagRef.current = null;
    const hOvr = homeActive.slice(0, 11).reduce((s, p) => s + p.ovr, 0) / 11;
    const aOvr = awayActive.slice(0, 11).reduce((s, p) => s + p.ovr, 0) / 11;
    let h = homeScore;
    let a = awayScore;
    const qH = [...quarterScores.home];
    const qA = [...quarterScores.away];

    for (let q = quarter; q <= 4; q++) {
      const addH =
        Math.random() < 0.45 + (hOvr - aOvr) * 0.01
          ? Math.random() < 0.65
            ? Math.random() < 0.12
              ? 8
              : Math.random() < 0.06
                ? 6
                : 7
            : 3
          : 0;
      const addA =
        Math.random() < 0.45 + (aOvr - hOvr) * 0.01
          ? Math.random() < 0.65
            ? Math.random() < 0.12
              ? 8
              : Math.random() < 0.06
                ? 6
                : 7
            : 3
          : 0;
      qH[q - 1] = (qH[q - 1] || 0) + addH;
      qA[q - 1] = (qA[q - 1] || 0) + addA;
      h += addH;
      a += addA;
    }
    let wasOt = quarter >= 5;
    if (h === a) {
      wasOt = true;
      const otIdx = Math.max(4, quarter - 1);
      while (qH.length <= otIdx) qH.push(0);
      while (qA.length <= otIdx) qA.push(0);
      const otPts = Math.random() < 0.55 ? 3 : 6; // Sudden-death FG or TD
      const winHome = Math.random() + (hOvr - aOvr) * 0.015 >= 0.5;
      if (winHome) {
        qH[otIdx] += otPts;
        h += otPts;
      } else {
        qA[otIdx] += otPts;
        a += otPts;
      }
    }
    const nextQScores = { home: qH, away: qA };
    quarterScoresRef.current = nextQScores;
    setHomeScore(h);
    setAwayScore(a);
    setQuarterScores(nextQScores);
    finishMatch(h, a, nextQScores, wasOt);
  };

  // Setup formation on resume so 22 players appear at saved ball spot with latest rosters
  const resumedSetupRef = useRef(false);
  useEffect(() => {
    if (resumeData && !resumedSetupRef.current) {
      resumedSetupRef.current = true;
      if (resumeData.phase === 'KICKOFF') {
        setupKickoffFormation(resumeData.possession, resumeData.quarter);
      } else {
        setupFormation(selectedOffPlay, selectedDefPlay, resumeData.ballOn, {
          possession: resumeData.possession,
          quarter: resumeData.quarter,
        });
      }
    }
  }, [resumeData, selectedOffPlay, selectedDefPlay, setupFormation, setupKickoffFormation]);

  // Keep field formation synced to current yard line, possession, and quarter direction when entering PLAY_CALL
  useEffect(() => {
    if (phase === 'PLAY_CALL' && !showResumePrompt) {
      const isTwoPtSituation = isTwoPointTry || (isNcaa && quarter >= 7);
      if (userOnOffense && isTwoPtSituation) {
        const goalPlay =
          selectedOffPlay.category === 'SPECIAL_TEAMS'
            ? OFFENSIVE_PLAYBOOK.find((p) => p.category === 'RUN') ?? OFFENSIVE_PLAYBOOK[0]
            : selectedOffPlay;
        if (goalPlay.id !== selectedOffPlay.id) setSelectedOffPlay(goalPlay);
        setupFormation(goalPlay, selectedDefPlay, ballOn);
      } else if (userOnOffense && down === 4) {
        const fgDist = 100 - ballOn + 17;
        const autoPlay =
          fgDist <= 52
            ? OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_field_goal') ?? OFFENSIVE_PLAYBOOK[0]
            : OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_punt') ?? OFFENSIVE_PLAYBOOK[0];
        setSelectedOffPlay(autoPlay);
        setupFormation(autoPlay, selectedDefPlay, ballOn);
      } else {
        setupFormation(selectedOffPlay, selectedDefPlay, ballOn);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, possession, quarter, ballOn, showResumePrompt, down, userOnOffense, isTwoPointTry]);

  // Continuously persist live game progress so any game stoppage/reload/edit can resume seamlessly
  const buildSnapshot = useCallback((): SavedLiveGameState => {
    const safePhase: SavedLiveGameState['phase'] =
      phase === 'KICKOFF' ||
      phase === 'PAT_CHOICE' ||
      phase === 'KICK_METER' ||
      phase === 'HALFTIME' ||
      phase === 'PRE_SNAP'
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
      isTwoPointTry,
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
      isTwoPointTry,
      playLog,
    ]
  );

  const buildSnapshotRef = useRef<() => SavedLiveGameState>(() => buildSnapshot());
  buildSnapshotRef.current = buildSnapshot;

  useEffect(() => {
    setDifficulty(initialDifficulty);
  }, [initialDifficulty]);

  useEffect(() => {
    if (!onSaveLiveState) return;
    if (
      phase === 'KICKOFF' ||
      phase === 'PLAY_CALL' ||
      phase === 'PRE_SNAP' ||
      phase === 'PAT_CHOICE' ||
      phase === 'KICK_METER' ||
      phase === 'HALFTIME'
    ) {
      onSaveLiveState(buildSnapshotRef.current());
    }
  }, [
    onSaveLiveState,
    phase,
    quarter,
    homeScore,
    awayScore,
    possession,
    ballOn,
    down,
    toGo,
    homeTimeouts,
    awayTimeouts,
    kickType,
    isTwoPointTry,
  ]);

  useEffect(() => {
    if (!onSaveLiveState) return;
    const flushLiveSnapshot = () => {
      if (phaseRef.current !== 'PRE_GAME' && phaseRef.current !== 'GAME_OVER') {
        onSaveLiveState(buildSnapshotRef.current());
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushLiveSnapshot();
    };
    window.addEventListener('beforeunload', flushLiveSnapshot);
    window.addEventListener('pagehide', flushLiveSnapshot);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      flushLiveSnapshot();
      window.removeEventListener('beforeunload', flushLiveSnapshot);
      window.removeEventListener('pagehide', flushLiveSnapshot);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [onSaveLiveState]);

  useEffect(() => {
    if (initialResumePrompt && phaseRef.current !== 'PRE_GAME' && phaseRef.current !== 'GAME_OVER') {
      clearAllTimers();
      if (
        phaseRef.current === 'LIVE_PLAY' ||
        phaseRef.current === 'PLAY_RESULT' ||
        phaseRef.current === 'PENALTY_CALL'
      ) {
        setPhaseSynced('PLAY_CALL');
      }
      if (onSaveLiveState) {
        onSaveLiveState(buildSnapshotRef.current());
      }
      setShowResumePrompt(true);
    }
  }, [initialResumePrompt, onSaveLiveState]);

  // Start match from PRE_GAME with opening kickoff (Home kicks to Away)
  const startKickoff = () => {
    clearAllTimers();
    setPendingPenalty(null);
    activeFlagRef.current = null;
    lastHuddleRunoffRef.current = null;
    timeoutStoppedClockRef.current = false;
    timeoutUsedDeadBallRef.current = false;
    audioEngine.playWhistle(false);
    setShowResumePrompt(false);
    setClockSeconds(quarterLength * 60);
    quarterRef.current = 1;
    setQuarter(1);
    setHomeScore(0);
    setAwayScore(0);
    const resetQScores = { home: [0, 0, 0, 0], away: [0, 0, 0, 0] };
    quarterScoresRef.current = resetQScores;
    setQuarterScores(resetQScores);
    setHomeTimeouts(3);
    setAwayTimeouts(3);
    homeTimeoutsRef.current = 3;
    awayTimeoutsRef.current = 3;
    setOtFirstTeam(null);
    setOtPossessionsDone(0);
    setTwoMinWarnedQ2(false);
    setTwoMinWarnedQ4(false);
    addLog(`Opening Kickoff! ${homeTeam.abbr} kicks off to ${awayTeam.abbr}. 3 timeouts per half.`);
    beginKickoff('away', 1, 'OPENING');
  };

  const userTimeoutsLeft = userSide === 'home' ? homeTimeouts : awayTimeouts;
  const maxTimeoutsThisPeriod = quarter >= 5 ? (isNcaa ? 1 : 2) : 3;
  const canCallUserTimeout =
    isUserInGame &&
    userTimeoutsLeft > 0 &&
    !timeoutUsedDeadBallRef.current &&
    (phase === 'PLAY_CALL' || phase === 'PRE_SNAP' || phase === 'PLAY_RESULT');

  const attackDir = getAttackDir(possession, quarter);

  const filteredOffPlays = OFFENSIVE_PLAYBOOK.filter((p) => {
    if (playCatFilter === 'ALL') return true;
    if (playCatFilter === 'MOVIE') return Boolean(p.isMoviePlay);
    return p.category === playCatFilter;
  });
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
    (e) =>
      (e.attempts ?? 0) > 0 ||
      e.passYds > 0 ||
      e.intThrown > 0 ||
      e.rushYds !== 0 ||
      e.rec > 0 ||
      e.tackles > 0 ||
      e.sacks > 0 ||
      e.defInt > 0
  );

  return (
    <div className="h-full min-h-0 flex flex-col gap-2">
      {/* MADDEN 27 BROADCAST SCOREBUG */}
      <div className="shrink-0 rounded-xl bg-[#0D131D] border border-white/15 overflow-hidden shadow-lg">
        <div className="grid grid-cols-2 h-1">
          <div style={{ backgroundColor: awayTeam.primaryColor }} />
          <div style={{ backgroundColor: homeTeam.primaryColor }} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-gradient-to-r from-[#0A0F18] via-[#111927] to-[#0A0F18] border-b border-white/10">
          {/* Away Team */}
          <div className="flex items-center gap-2.5 min-w-[160px]">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-extrabold text-xs text-white border shrink-0 shadow-inner"
              style={{ backgroundColor: awayTeam.primaryColor, borderColor: awayTeam.secondaryColor }}
            >
              {awayTeam.abbr}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                {awayRank && awayRank <= 25 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono-tabular font-bold text-[10px] leading-none">
                    #{awayRank}
                  </span>
                )}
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
                <span className="inline-flex items-center gap-1" title={`${awayTeam.abbr} Timeouts: ${awayTimeouts} of ${maxTimeoutsThisPeriod}`}>
                  <span>TO</span>
                  {Array.from({ length: maxTimeoutsThisPeriod }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`inline-block w-2.5 h-1.5 rounded-sm ${
                        idx < awayTimeouts ? 'bg-amber-400' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </span>
              </div>
            </div>
            <div className="ml-auto font-display font-extrabold text-3xl text-white tabular-nums leading-none">
              {awayScore}
            </div>
          </div>

          {/* Center Game Clock & Down/Distance */}
          <div className="flex flex-col items-center px-3.5 py-1 rounded-lg bg-[#070B11] border border-amber-500/25 min-w-[205px]">
            <div className="flex items-center gap-2.5 text-xs font-mono-tabular font-bold">
              <span className="text-amber-400">
                {quarter <= 4 ? `Q${quarter}` : quarter === 5 ? 'OT' : `${quarter - 4}OT`}
              </span>
              <span className="text-white text-sm">
                {isNcaa && quarter >= 5 ? 'UNTIMED' : formatClock(clockSeconds)}
              </span>
              <span className="text-slate-400 text-[11px]">PC :{playClock.toString().padStart(2, '0')}</span>
            </div>
            <div className="text-[11px] font-mono-tabular text-slate-300">
              {phase === 'KICKOFF' || isKickoffPlayRef.current ? (
                <>
                  KICKOFF <span className="mx-1 text-slate-600">·</span> {defTeam.abbr} KICKS TO {offTeam.abbr}
                </>
              ) : isTwoPointTry ? (
                <>
                  2-PT CONVERSION TRY <span className="mx-1 text-slate-600">·</span> {formatYardLine(ballOn, offTeam.abbr, defTeam.abbr)}
                </>
              ) : isNcaa && quarter >= 7 ? (
                <>
                  2-PT SHOOTOUT <span className="mx-1 text-slate-600">·</span> {formatYardLine(ballOn, offTeam.abbr, defTeam.abbr)}
                </>
              ) : (
                <>
                  {down === 1 ? '1st' : down === 2 ? '2nd' : down === 3 ? '3rd' : '4th'} &amp;{' '}
                  {ballOn + toGo >= 100 ? 'GOAL' : toGo}
                  <span className="mx-1.5 text-slate-600">·</span>
                  {formatYardLine(ballOn, offTeam.abbr, defTeam.abbr)}
                </>
              )}
            </div>
          </div>

          {/* Home Team */}
          <div className="flex items-center gap-2.5 min-w-[160px]">
            <div className="mr-auto font-display font-extrabold text-3xl text-white tabular-nums leading-none">
              {homeScore}
            </div>
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5">
                {possession === 'home' && (
                  <span className="text-[10px] font-mono-tabular text-amber-400 font-semibold">
                    {attackDir === -1 ? '← POSS' : 'POSS →'}
                  </span>
                )}
                {homeRank && homeRank <= 25 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono-tabular font-bold text-[10px] leading-none">
                    #{homeRank}
                  </span>
                )}
                <span className="font-display font-bold text-base tracking-wide text-white leading-none">
                  {homeTeam.city} {homeTeam.name}
                </span>
              </div>
              <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1" title={`${homeTeam.abbr} Timeouts: ${homeTimeouts} of ${maxTimeoutsThisPeriod}`}>
                  <span>TO</span>
                  {Array.from({ length: maxTimeoutsThisPeriod }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`inline-block w-2.5 h-1.5 rounded-sm ${
                        idx < homeTimeouts ? 'bg-amber-400' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </span>
                <span aria-hidden="true">·</span>
                <span>{homeTeam.wins}-{homeTeam.losses}</span>
              </div>
            </div>
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-extrabold text-xs text-white border shrink-0 shadow-inner"
              style={{ backgroundColor: homeTeam.primaryColor, borderColor: homeTeam.secondaryColor }}
            >
              {homeTeam.abbr}
            </div>
          </div>
        </div>

        {/* Utility Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-[#111824] text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400 hidden sm:inline tabular-nums">
              {game.roundName ? game.roundName : `Week ${game.week}`}
              <span className="mx-1.5">·</span>
              {homeTeam.stadium.name}
              <span className="mx-1.5">·</span>
              <span className="text-sky-300 font-medium">{activeWeather.label}</span>
              {activeGameplan && isUserInGame ? (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="text-emerald-300 font-medium">
                    {activeGameplan.offEmphasis.replace('_', ' ')} / {activeGameplan.defEmphasis.replace(/_/g, ' ')}
                  </span>
                </>
              ) : null}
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
                  {getDifficultyLabel(d, leagueMode)}
                </button>
              ))}
              {difficulty !== 'ALL_PRO' && (
                <button
                  onClick={() => {
                    setDifficulty('ALL_PRO');
                    onDifficultyChange('ALL_PRO');
                    flashBanner(`PRESET RESET: ${getDifficultyLabel('ALL_PRO', leagueMode).toUpperCase()}`, 1200);
                  }}
                  title="Reset gameplay preset to balanced simulation default"
                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-sky-300 hover:text-white hover:bg-white/10 whitespace-nowrap"
                >
                  Reset
                </button>
              )}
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
            {isUserInGame && (
              <button
                onClick={() => handleCallTimeout(userSide)}
                disabled={!canCallUserTimeout}
                className={`flex items-center gap-1 px-2 py-0.5 rounded border whitespace-nowrap font-semibold transition-colors ${
                  canCallUserTimeout
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    : 'border-white/10 bg-[#0B0F17] text-slate-500 cursor-not-allowed'
                }`}
                title={`Call Timeout (${userTimeoutsLeft} remaining this ${quarter >= 5 ? 'OT' : 'half'} · Shortcut: T)`}
              >
                <Timer className="w-3 h-3" />
                Timeout ({userTimeoutsLeft})
              </button>
            )}
            <button
              onClick={() => setShowSubModal(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap font-semibold"
              title="Set game starters & substitute backups"
            >
              <Users className="w-3 h-3" />
              Subs
            </button>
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

        {/* LIVE BROADCAST YELLOW FLAG CORNER BADGE */}
        {activeFlagRef.current && phase === 'LIVE_PLAY' && (
          <div className="absolute top-3 right-3 pointer-events-none">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded bg-amber-400 text-slate-950 font-display font-extrabold text-sm tracking-wider shadow-xl">
              <Flag className="w-3.5 h-3.5 fill-current" />
              FLAG
            </div>
          </div>
        )}

        {/* RESUME PAUSED / STOPPED GAME OVERLAY */}
        {showResumePrompt && phase !== 'PRE_GAME' && phase !== 'GAME_OVER' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="max-w-lg w-full rounded-xl bg-[#131A26] border border-amber-500/40 p-5 space-y-4 my-auto">
              <div className="border-b border-white/10 pb-3">
                <div className="text-xs text-amber-400 font-semibold">
                  {updateNotice
                    ? `GAME STOPPED · UPDATE APPLIED (WEEK ${game.week} SAVED)`
                    : 'GAME STOPPED · READY TO CONTINUE'}
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  {awayTeam.city} {awayTeam.name} vs {homeTeam.city} {homeTeam.name}
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  {updateNotice ??
                    'Your game progress was saved when the session paused. Any franchise, roster, or difficulty changes are active.'}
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
                      onClearUpdateNotice?.();
                      onExitGame();
                    }}
                    className="px-3.5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Back to Franchise
                  </button>
                  <button
                    onClick={() => {
                      clearAllTimers();
                      setPendingPenalty(null);
                      activeFlagRef.current = null;
                      if (onDiscardSavedState) onDiscardSavedState();
                      onClearUpdateNotice?.();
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
                    if (phase === 'KICKOFF') {
                      setupKickoffFormation(possession, quarter);
                    } else {
                      if (phase === 'PRE_SNAP' || phase === 'LIVE_PLAY' || phase === 'PLAY_RESULT') {
                        setPhaseSynced('PLAY_CALL');
                      }
                      setupFormation(selectedOffPlay, selectedDefPlay, ballOn);
                    }
                    onClearUpdateNotice?.();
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
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {homeTeam.stadium.name} · {homeTeam.stadium.roof} · {homeTeam.stadium.turf} ·{' '}
                    <span className="text-sky-300 font-medium">{activeWeather.label}</span>
                    {activeGameplan && isUserInGame
                      ? ` · Plan: ${activeGameplan.offEmphasis.replace('_', ' ')} / ${activeGameplan.defEmphasis.replace(/_/g, ' ')}`
                      : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-400">Difficulty</div>
                  <div className="font-display font-bold text-lg text-amber-400">
                    {getDifficultyLabel(difficulty, leagueMode)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-300">
                      Difficulty Setting
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setDifficulty('ALL_PRO');
                        onDifficultyChange('ALL_PRO');
                      }}
                      className="text-[11px] font-semibold text-sky-300 hover:text-white"
                    >
                      Reset to Balanced
                    </button>
                  </div>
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
                        {getDifficultyLabel(d, leagueMode)}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {DIFFICULTY_TUNING[difficulty].runSummary}
                  </p>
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

              {unavailableInGame.length > 0 && (
                <div className="rounded-lg bg-red-950/35 border border-red-500/30 p-2.5 text-xs">
                  <div className="font-semibold text-red-300 mb-0.5">
                    Injury, IR &amp; Suspension Report (Ineligible Today)
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-slate-300">
                    {unavailableInGame.map((p) => (
                      <span key={p.id}>
                        {p.name} ({p.position}) —{' '}
                        {p.suspensionWeeks > 0
                          ? `Susp ${p.suspensionWeeks}w (${p.suspensionReason})`
                          : p.onInjuredReserve
                            ? `IR ${(p.injuryWeeks ?? 0) > 0 ? `${p.injuryWeeks}w` : 'Min Stay'} (${p.injuryType ?? 'Injury'})`
                            : `Out ${p.injuryWeeks}w (${p.injuryType ?? 'Injury'})`}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-xs text-slate-400">
                  Controls: WASD / Arrows to run · 1–4 to pass · Tab/Q to switch defender · Space to snap &amp; sprint · T for timeout (3/half)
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

        {/* KICKOFF FORMATION & ACTION BAR */}
        {!showResumePrompt && phase === 'KICKOFF' && (
          <div className="absolute bottom-3 inset-x-0 flex flex-col items-center gap-2 px-3">
            <div className="rounded-lg bg-[#0B0F17]/95 border border-amber-500/40 px-4 py-1.5 text-center shadow-2xl">
              <span className="text-[11px] font-mono-tabular font-bold text-amber-400 mr-2">
                {kickoffContext === 'OPENING'
                  ? 'OPENING KICKOFF'
                  : kickoffContext === 'HALFTIME'
                    ? '2ND HALF KICKOFF'
                    : kickoffContext === 'OVERTIME'
                      ? 'OVERTIME KICKOFF · NEXT FG OR TD WINS'
                      : 'KICKOFF'}
              </span>
              <span className="text-xs text-slate-200 font-semibold">
                {defTeam.abbr} kicking off to {offTeam.abbr}
              </span>
            </div>

            {controlMode === 'PLAYER' && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {isUserInGame && possession !== userSide ? (
                  <>
                    <button
                      onClick={() => launchKickoff('DEEP', 'MIDDLE')}
                      className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      Deep Kickoff (Space)
                    </button>
                    <button
                      onClick={() => launchKickoff('HIGH', 'MIDDLE')}
                      className="px-3.5 py-2 rounded-lg border border-white/20 bg-[#0B0F17]/95 text-white hover:border-amber-400 text-xs font-semibold shadow-xl whitespace-nowrap"
                    >
                      High Hangtime
                    </button>
                    <button
                      onClick={() => launchKickoff('SQUIB', 'MIDDLE')}
                      className="px-3.5 py-2 rounded-lg border border-white/20 bg-[#0B0F17]/95 text-white hover:border-amber-400 text-xs font-semibold shadow-xl whitespace-nowrap"
                    >
                      Squib Kick
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => launchKickoff('DEEP', 'LEFT')}
                      className="px-3.5 py-2 rounded-lg border border-white/20 bg-[#0B0F17]/95 text-white hover:border-amber-400 text-xs font-semibold shadow-xl whitespace-nowrap"
                    >
                      ← Return Left
                    </button>
                    <button
                      onClick={() => launchKickoff('DEEP', 'MIDDLE')}
                      className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl transition-transform active:scale-95 whitespace-nowrap"
                    >
                      Return Middle (Space)
                    </button>
                    <button
                      onClick={() => launchKickoff('DEEP', 'RIGHT')}
                      className="px-3.5 py-2 rounded-lg border border-white/20 bg-[#0B0F17]/95 text-white hover:border-amber-400 text-xs font-semibold shadow-xl whitespace-nowrap"
                    >
                      Return Right →
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* PRE-SNAP PROMPT */}
        {phase === 'PRE_SNAP' && userOnOffense && controlMode === 'PLAYER' && (
          <div className="absolute bottom-3 inset-x-0 flex flex-wrap items-center justify-center gap-2 px-2">
            <button
              onClick={() => setPhaseSynced('PLAY_CALL')}
              className="px-3 py-2 rounded-lg border border-white/20 bg-[#0B0F17]/95 text-slate-200 hover:border-amber-400 hover:text-white text-xs font-semibold shadow-xl transition-colors"
            >
              Change Play
            </button>
            <button
              onClick={() => handleCallTimeout(userSide)}
              disabled={!canCallUserTimeout}
              className={`flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-semibold shadow-xl transition-colors ${
                canCallUserTimeout
                  ? 'border-amber-500/45 bg-[#0B0F17]/95 text-amber-300 hover:border-amber-400'
                  : 'border-white/10 bg-[#0B0F17]/75 text-slate-500 cursor-not-allowed'
              }`}
              title="Call Timeout (T)"
            >
              <Timer className="w-3.5 h-3.5" />
              Timeout ({userTimeoutsLeft})
            </button>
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

        {/* LIVE PASS TARGETS, SWITCH DEFENDER & MOVEMENT PAD OVERLAY */}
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
            ) : !userOnOffense ? (
              <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0B0F17]/90 border border-sky-500/35 rounded-lg p-1">
                <button
                  onClick={switchUserDefender}
                  className="px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                >
                  Switch Defender (Tab)
                </button>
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

        {/* REFEREE PENALTY ANNOUNCEMENT & ACCEPT/DECLINE OVERLAY */}
        {!showResumePrompt && phase === 'PENALTY_CALL' && pendingPenalty && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/82 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="rounded-xl bg-[#131A26] border-2 border-amber-400/70 p-5 max-w-lg w-full space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Flag className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono-tabular font-bold text-amber-400">
                      {isNcaa ? 'OFFICIAL NCAA PENALTY ANNOUNCEMENT' : 'OFFICIAL NFL PENALTY ANNOUNCEMENT'}
                    </div>
                    <h3 className="font-display font-extrabold text-xl text-white leading-tight">
                      {pendingPenalty.flag.title}
                    </h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/40 font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
                  {pendingPenalty.flag.isSpotFoul
                    ? 'SPOT FOUL'
                    : `${pendingPenalty.flag.yards} YDS`}
                </span>
              </div>

              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 space-y-1 text-xs">
                <div className="text-white font-semibold">
                  On {pendingPenalty.flag.foulSide === 'def' ? defTeam.city : offTeam.city}{' '}
                  {pendingPenalty.flag.foulSide === 'def' ? defTeam.name : offTeam.name} (#{pendingPenalty.flag.playerJersey}{' '}
                  {pendingPenalty.flag.playerName})
                </div>
                <div className="text-slate-300">{pendingPenalty.flag.nflRuleNote}</div>
                {pendingPenalty.halfDistanceApplied && (
                  <div className="text-amber-300 font-semibold">
                    Enforced Half the Distance to the Goal Line.
                  </div>
                )}
              </div>

              {controlMode === 'PLAYER' &&
              isUserInGame &&
              (pendingPenalty.flag.isDeadBall || pendingPenalty.decidingTeamSide === userSide) ? (
                pendingPenalty.flag.isDeadBall ? (
                  <div className="space-y-2">
                    <div className="text-xs text-slate-300">
                      Result: <span className="font-semibold text-white">{pendingPenalty.acceptSummary}</span>
                    </div>
                    <button
                      onClick={() => applyPenaltyDecision(true)}
                      className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                    >
                      Enforce Penalty &amp; Continue
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      onClick={() => applyPenaltyDecision(true)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        pendingPenalty.recommendAccept
                          ? 'bg-amber-500/20 border-amber-400 text-white hover:bg-amber-500/30'
                          : 'bg-[#0B0F17] border-white/15 text-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <div className="font-bold text-sm text-amber-300">
                        Accept Penalty {pendingPenalty.recommendAccept ? '(Recommended)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{pendingPenalty.acceptSummary}</div>
                    </button>
                    <button
                      onClick={() => applyPenaltyDecision(false)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        !pendingPenalty.recommendAccept
                          ? 'bg-emerald-500/20 border-emerald-400 text-white hover:bg-emerald-500/30'
                          : 'bg-[#0B0F17] border-white/15 text-slate-200 hover:border-white/40'
                      }`}
                    >
                      <div className="font-bold text-sm text-emerald-300">
                        Decline Penalty {!pendingPenalty.recommendAccept ? '(Recommended)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{pendingPenalty.declineSummary}</div>
                    </button>
                  </div>
                )
              ) : (
                <div className="text-center text-xs text-amber-300 font-semibold py-1">
                  {pendingPenalty.recommendAccept
                    ? `Enforcing penalty: ${pendingPenalty.acceptSummary}...`
                    : `Penalty declined — keeping play result...`}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PAT / 2-PT CONVERSION OVERLAY */}
        {!showResumePrompt && phase === 'PAT_CHOICE' && (
          <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 max-w-md w-full text-center space-y-3">
              <h3 className="font-display font-bold text-2xl text-white">
                Touchdown {offTeam.name}! Point After Attempt
              </h3>
              <p className="text-xs text-slate-400">
                {isNcaa && quarter >= 6
                  ? 'NCAA Double Overtime (2OT+): Mandatory 2-Point Conversion from the 3-yard line!'
                  : isNcaa
                    ? 'Kick the extra point from the 3-yd line (1 pt) or play a 2-point conversion.'
                    : 'Kick the extra point (1 pt) or play a 2-point conversion from the 2-yard line.'}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  disabled={isNcaa && quarter >= 6}
                  onClick={() => {
                    if (scoringLockRef.current) return;
                    const patDist = isNcaa ? 20 : 33;
                    if (userOnOffense && controlMode === 'PLAYER') {
                      scoringLockRef.current = false;
                      setKickType('PAT');
                      setKickCursor(10);
                      setPhaseSynced('KICK_METER');
                    } else {
                      executeKickResult('PAT', Math.random() < (isNcaa ? 0.96 : 0.94), patDist);
                    }
                  }}
                  className={`py-2 px-3 rounded-lg font-bold text-sm ${
                    isNcaa && quarter >= 6
                      ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed border border-white/5'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {isNcaa && quarter >= 6 ? '2OT+ (No 1-Pt Kick)' : 'Kick Extra Point (1 PT)'}
                </button>
                <button
                  onClick={() => {
                    if (scoringLockRef.current) return;
                    if (userOnOffense && controlMode === 'PLAYER') {
                      const trySpot = isNcaa ? 97 : 98;
                      const tryGoal = isNcaa ? 3 : 2;
                      isTwoPointTryRef.current = true;
                      setIsTwoPointTry(true);
                      setBallOn(trySpot);
                      setDown(4);
                      setToGo(tryGoal);
                      const defaultGoalPlay =
                        OFFENSIVE_PLAYBOOK.find((p) => p.category === 'RUN') ?? OFFENSIVE_PLAYBOOK[0];
                      setSelectedOffPlay(defaultGoalPlay);
                      setupFormation(defaultGoalPlay, selectedDefPlay, trySpot);
                      flashBanner(`2-PT CONVERSION · ${tryGoal}-YD LINE`, 1800);
                      addLog(`${offTeam.abbr} lines up at the ${tryGoal}-yard line for a 2-point conversion!`);
                      setPhaseSynced('PLAY_CALL');
                      return;
                    }
                    scoringLockRef.current = true;
                    setPhaseSynced('PLAY_RESULT');
                    const success = Math.random() < 0.48;
                    let nextH = homeScoreRef.current;
                    let nextA = awayScoreRef.current;
                    let updatedQ = quarterScoresRef.current;
                    if (success) {
                      if (possession === 'home') nextH += 2;
                      else nextA += 2;
                      updatedQ = addPoints(possession, 2, quarter);
                      flashBanner('2-PT CONVERSION GOOD! (+2)', 1800);
                      addLog(`${offTeam.abbr} converts the 2-point conversion (+2)!`);
                    } else {
                      flashBanner('2-PT CONVERSION FAILED! (+0)', 1800);
                      addLog(`${offTeam.abbr} fails the 2-point conversion.`);
                    }
                    if (isNcaa && quarter >= 5) {
                      pendingTdClockBurnRef.current = 0;
                      scheduleTimer(() => {
                        const ended = advanceNcaaOtPossession(nextH, nextA, updatedQ);
                        if (!ended) setPhaseSynced('PLAY_CALL');
                      }, 1000);
                      return;
                    }
                    if (quarter >= 5) {
                      const nextOt = otPossessionsDone + 1;
                      setOtPossessionsDone(nextOt);
                      if (nextOt >= 2 && nextH !== nextA) {
                        scheduleTimer(() => finishMatch(nextH, nextA, updatedQ, true), 1100);
                        return;
                      }
                    }
                    const receivingSide: 'home' | 'away' = possession === 'home' ? 'away' : 'home';
                    const burnSecs = pendingTdClockBurnRef.current;
                    pendingTdClockBurnRef.current = 0;
                    scheduleTimer(() => {
                      const prevQ = quarterRef.current;
                      if (burnSecs > 0) {
                        advanceClockAndQuarter(burnSecs, nextH, nextA, updatedQ);
                      }
                      const enteredOt = prevQ === 4 && quarterRef.current >= 5;
                      if (phaseRef.current !== 'GAME_OVER' && phaseRef.current !== 'HALFTIME' && !enteredOt) {
                        beginKickoff(receivingSide, quarterRef.current, 'AFTER_SCORE');
                      }
                    }, 1000);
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
        {!showResumePrompt && phase === 'KICK_METER' && (() => {
          const kickDist = kickType === 'PAT' ? (isNcaa ? 20 : 33) : 100 - ballOn + 17;
          const outOfRange = kickType === 'FG' && kickDist > MAX_FG_DISTANCE_YDS;
          const sweetHalf = getKickSweetHalf(kickType, kickDist, difficulty, activeWeather.kickMod);
          const edgePct = `${50 - sweetHalf}%`;
          return (
            <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 max-w-md w-full text-center space-y-3">
                <h3 className="font-display font-bold text-2xl text-white">
                  {kickType === 'PAT'
                    ? `Extra Point Attempt (${kickDist} YDS · +1 PT)`
                    : `Field Goal Attempt (${kickDist} YDS · +3 PTS)`}
                </h3>
                <p className="text-xs text-slate-400">
                  {outOfRange
                    ? `Attempt (${kickDist} yds) exceeds maximum ${MAX_FG_DISTANCE_YDS}-yard kicking range!`
                    : 'Press Space or click Kick Now when the marker enters the green sweet spot!'}
                </p>
                <div className="text-[11px] font-mono-tabular text-sky-300">
                  Conditions: {activeWeather.label}
                  {activeWeather.kickMod > 0
                    ? ` · Crosswind / Turf (-${activeWeather.kickMod}% Kick Zone)`
                    : ' · Calm Kicking Window'}
                </div>
                <div className="relative h-8 rounded-lg bg-[#0B0F17] border border-white/15 overflow-hidden">
                  <div
                    className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400"
                    style={{
                      left: edgePct,
                      right: edgePct,
                    }}
                  />
                  <div
                    className="absolute inset-y-0 w-1.5 bg-amber-400"
                    style={{ left: `${kickCursor}%` }}
                  />
                </div>
                <button
                  onClick={() => {
                    const err = Math.abs(kickCursor - 50);
                    const good = err <= sweetHalf && !outOfRange;
                    executeKickResult(kickType, good, kickDist);
                  }}
                  className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  Kick Now (Space)
                </button>
              </div>
            </div>
          );
        })()}

        {/* HALFTIME OVERLAY */}
        {!showResumePrompt && phase === 'HALFTIME' && (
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
                  beginKickoff('home', 3, 'HALFTIME');
                }}
                className="px-6 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                Start 3rd Quarter Kickoff
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER + AFTER-GAME LOCKER ROOM OVERLAY */}
        {phase === 'GAME_OVER' && (() => {
          const userTeamObj = isUserInGame
            ? userSide === 'home'
              ? homeTeam
              : awayTeam
            : homeScore >= awayScore
              ? homeTeam
              : awayTeam;
          const oppScoreVal = isUserInGame
            ? userSide === 'home'
              ? awayScore
              : homeScore
            : homeScore >= awayScore
              ? awayScore
              : homeScore;
          const userScoreVal = isUserInGame
            ? userSide === 'home'
              ? homeScore
              : awayScore
            : Math.max(homeScore, awayScore);
          const userWon = userScoreVal > oppScoreVal;
          const sortedEntries = Object.values(boxScoreRef.current)
            .filter(
              (e) =>
                (e.attempts ?? 0) > 0 ||
                e.passYds > 0 ||
                e.intThrown > 0 ||
                e.rushYds !== 0 ||
                e.rec > 0 ||
                e.tackles > 0 ||
                e.sacks > 0 ||
                e.defInt > 0
            )
            .sort(
              (a, b) =>
                (b.passYds * 0.05 + b.passTD * 6 + b.rushYds * 0.1 + b.rushTD * 6 + b.recYds * 0.1 + b.recTD * 6 + b.defInt * 8 + b.sacks * 4) -
                (a.passYds * 0.05 + a.passTD * 6 + a.rushYds * 0.1 + a.rushTD * 6 + a.recYds * 0.1 + a.recTD * 6 + a.defInt * 8 + a.sacks * 4)
            );
          const mvpEntry = sortedEntries[0];
          const mvpName = mvpEntry?.name ?? `${userTeamObj.abbr} Team Captain`;
          const mvpLine = mvpEntry
            ? (mvpEntry.attempts ?? 0) > 0 || mvpEntry.passYds > 0
              ? `${mvpEntry.completions ?? 0}/${mvpEntry.attempts ?? 0} · ${mvpEntry.passYds} PASS YDS · ${mvpEntry.passTD} TD`
              : mvpEntry.rushYds >= mvpEntry.recYds && mvpEntry.rushYds > 0
                ? `${mvpEntry.rushYds} RUSH YDS · ${mvpEntry.rushTD} TD`
                : mvpEntry.recYds > 0
                  ? `${mvpEntry.rec} REC · ${mvpEntry.recYds} YDS · ${mvpEntry.recTD} TD`
                  : `${mvpEntry.tackles} TKL · ${mvpEntry.sacks} SCK · ${mvpEntry.defInt} INT`
            : 'Championship Composure';
          const lockerCoach = userTeamObj.coaches.hc;

          return (
            <div className="fixed inset-x-0 top-12 bottom-0 z-30 bg-[#0B0F17]/94 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="rounded-xl bg-[#111722] border border-amber-500/40 max-w-3xl w-full overflow-hidden shadow-2xl my-auto">
                {/* Top Final Scoreboard Strip */}
                <div className="p-4 sm:p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0B1018]">
                  <div>
                    <div className="text-xs font-mono-tabular text-amber-400 font-semibold">
                      FINAL SCORE {quarter >= 5 ? '· SUDDEN-DEATH OVERTIME' : ''}
                    </div>
                    <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-0.5">
                      {homeScore > awayScore
                        ? `${homeTeam.city} ${homeTeam.name} Win ${homeScore}–${awayScore}`
                        : awayScore > homeScore
                          ? `${awayTeam.city} ${awayTeam.name} Win ${awayScore}–${homeScore}`
                          : `Final ${awayScore}–${homeScore}`}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070B11] border border-white/10 text-xs">
                      <button
                        onClick={() => setPostGameTab('LOCKER_ROOM')}
                        className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap transition-colors ${
                          postGameTab === 'LOCKER_ROOM'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        After-Game Locker Room
                      </button>
                      <button
                        onClick={() => setPostGameTab('BOX_SCORE')}
                        className={`px-3 py-1.5 rounded font-semibold whitespace-nowrap transition-colors ${
                          postGameTab === 'BOX_SCORE'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Box Score
                      </button>
                    </div>
                    {game.week === 22 && <Trophy className="w-8 h-8 text-amber-400 shrink-0" />}
                  </div>
                </div>

                {postGameTab === 'LOCKER_ROOM' ? (
                  <div className="divide-y divide-white/10">
                    {/* Visual Locker Room Celebration / Debrief Scene */}
                    <div className="relative min-h-[260px] flex flex-col justify-between p-5">
                      <div
                        className="absolute inset-0"
                        style={{
                          background: userWon
                            ? `radial-gradient(circle at 35% 30%, ${userTeamObj.primaryColor}45, #0B0F17 85%)`
                            : 'radial-gradient(circle at 35% 30%, rgba(30,41,59,0.55), #080C12 85%)',
                        }}
                      >
                        {!postGameImgErr && (
                          <img
                            src={userWon ? LOCKER_ROOM_POSTGAME_WIN_IMAGE : LOCKER_ROOM_POSTGAME_LOSS_IMAGE}
                            alt={
                              userWon
                                ? `${userTeamObj.city} celebrating in post-game locker room`
                                : `${userTeamObj.city} post-game locker room debrief`
                            }
                            referrerPolicy="no-referrer"
                            onError={() => setPostGameImgErr(true)}
                            className="w-full h-full object-cover opacity-55"
                          />
                        )}
                        <div
                          className="absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(8,12,18,0.35) 0%, rgba(8,12,18,0.78) 55%, rgba(8,12,18,0.96) 100%)',
                          }}
                        />
                      </div>

                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1 max-w-md">
                          <div
                            className={`text-xs font-mono-tabular font-bold uppercase tracking-wider ${
                              userWon ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {userWon ? 'Victory Locker Room' : 'Post-Game Locker Room'} · HC {lockerCoach.name}
                          </div>
                          <p className="text-sm text-white leading-relaxed">
                            {userWon
                              ? quarter >= 5
                                ? `“Sudden-death poise when everything was on the line! That's the standard of ${userTeamObj.city} football — enjoy this win together!”`
                                : `“Four quarters of physical, disciplined football. Every unit stepped up tonight — Game Ball goes to ${mvpName}!”`
                              : `“Tough battle inside the arena. Hold your heads high, own the tape tomorrow morning, and get ready to answer next week.”`}
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#0A0F17]/90 border border-amber-500/35 px-4 py-3 flex items-center gap-3">
                          <GameBallTrophySvg
                            teamAbbr={userTeamObj.abbr}
                            primaryColor={userTeamObj.primaryColor}
                            secondaryColor={userTeamObj.secondaryColor}
                            scoreLabel={`${userScoreVal}-${oppScoreVal}${quarter >= 5 ? ' OT' : ''}`}
                          />
                          <div className="text-left">
                            <div className="text-[10px] font-mono-tabular font-bold text-amber-400 uppercase">
                              {userWon ? 'Game Ball Winner' : 'Team Standout'}
                            </div>
                            <div className="font-display font-bold text-lg text-white leading-tight">
                              {mvpName}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-300 mt-0.5">
                              {mvpLine}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Top 3 Game Performers Strip */}
                      {sortedEntries.length > 0 && (
                        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4">
                          {sortedEntries.slice(0, 3).map((b) => {
                            const line =
                              (b.attempts ?? 0) > 0 || b.passYds > 0
                                ? `${b.completions ?? 0}/${b.attempts ?? 0} · ${b.passYds} YDS · ${b.passTD} TD`
                                : b.rushYds >= b.recYds && b.rushYds > 0
                                  ? `${b.rushYds} RUSH YDS · ${b.rushTD} TD`
                                  : b.recYds > 0
                                    ? `${b.rec} REC · ${b.recYds} YDS`
                                    : `${b.tackles} TKL · ${b.sacks} SCK · ${b.defInt} INT`;
                            return (
                              <div
                                key={b.playerId}
                                className="rounded-lg bg-[#080C12]/90 border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-white truncate">{b.name}</div>
                                  <div className="text-[10px] text-slate-400">{b.pos}</div>
                                </div>
                                <div className="font-mono-tabular text-[11px] text-amber-400 font-semibold shrink-0">
                                  {line}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 space-y-4">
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

                    {sortedEntries.length > 0 && (
                      <div className="max-h-48 overflow-y-auto border-t border-white/10 pt-3">
                        <table className="w-full text-xs font-mono-tabular">
                          <thead>
                            <tr className="text-slate-400 border-b border-white/10">
                              <th className="text-left py-1">PLAYER</th>
                              <th className="text-left py-1">POS</th>
                              <th className="text-right py-1">C/ATT</th>
                              <th className="text-right py-1">PASS</th>
                              <th className="text-right py-1">RUSH</th>
                              <th className="text-right py-1">REC</th>
                              <th className="text-right py-1">DEF</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedEntries.slice(0, 8).map((b) => (
                              <tr key={b.playerId} className="border-b border-white/5 text-slate-200">
                                <td className="py-1 font-sans font-medium text-white">{b.name}</td>
                                <td className="py-1 text-slate-400">{b.pos}</td>
                                <td className="py-1 text-right">{b.completions ?? 0}/{b.attempts ?? 0}</td>
                                <td className="py-1 text-right">{b.passYds}/{b.passTD}</td>
                                <td className="py-1 text-right">{b.rushYds}/{b.rushTD}</td>
                                <td className="py-1 text-right">{b.rec}/{b.recYds}</td>
                                <td className="py-1 text-right">{b.tackles}T {b.sacks}S</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-4 bg-[#0B1018] border-t border-white/10 flex flex-wrap items-center justify-end gap-2.5">
                  {onEnterLockerRoom && (
                    <button
                      onClick={onEnterLockerRoom}
                      className="px-4 py-2 rounded-lg border border-white/15 hover:border-amber-400 text-slate-200 hover:text-white font-semibold text-xs whitespace-nowrap"
                    >
                      Open Full Locker Room &amp; Coach Debrief
                    </button>
                  )}
                  <button
                    onClick={onExitGame}
                    className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm whitespace-nowrap"
                  >
                    Save &amp; Return to Franchise
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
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
                {phase === 'KICKOFF'
                  ? `Kickoff Formation (${defTeam.abbr} kicks to ${offTeam.abbr})`
                  : phase === 'PLAY_CALL'
                    ? userOnOffense
                      ? `Call Offensive Play (${offTeam.abbr}) · ${filteredOffPlays.length} Plays`
                      : `Call Defensive Coverage (${defTeam.abbr}) · ${filteredDefPlays.length} Plays`
                    : phase === 'PRE_SNAP' && controlMode === 'PLAYER'
                      ? userOnOffense
                        ? `Audible Playbook (${selectedOffPlay.name}) — Snap or Pick Another Play`
                        : `Audible Defense (${selectedDefPlay.name}) — Pick Any Coverage`
                      : `Active Play: ${selectedOffPlay.name}${selectedOffPlay.flipped ? ' (Flipped)' : ''} vs ${selectedDefPlay.name}${selectedDefPlay.flipped ? ' (Flipped)' : ''}`}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {phase === 'PLAY_CALL' && userOnOffense && (
                <button
                  onClick={() => {
                    const fgDist = 100 - ballOn + 17;
                    const isTwoPtSituation = isTwoPointTry || (isNcaa && quarter >= 7);
                    let randPlay: OffensivePlay;
                    if (isTwoPtSituation) {
                      const goalPool = OFFENSIVE_PLAYBOOK.filter(
                        (p) => (p.category === 'RUN' || p.category === 'SHORT_PASS') && !p.isMoviePlay
                      );
                      randPlay = goalPool[Math.floor(Math.random() * goalPool.length)] ?? OFFENSIVE_PLAYBOOK[0];
                    } else if (down === 4) {
                      randPlay =
                        fgDist <= 52
                          ? OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_field_goal') ?? OFFENSIVE_PLAYBOOK[0]
                          : OFFENSIVE_PLAYBOOK.find((p) => p.id === 'st_punt') ?? OFFENSIVE_PLAYBOOK[0];
                    } else {
                      const allEligible = OFFENSIVE_PLAYBOOK.filter((p) => p.category !== 'SPECIAL_TEAMS' && !p.isMoviePlay);
                      randPlay = allEligible[Math.floor(Math.random() * allEligible.length)] ?? OFFENSIVE_PLAYBOOK[0];
                    }
                    setSelectedOffPlay(randPlay);
                    setupFormation(randPlay, selectedDefPlay, ballOn);
                    setPhaseSynced('PRE_SNAP');
                    scheduleTimer(() => {
                      if (phaseRef.current === 'PRE_SNAP') {
                        snapBall();
                      }
                    }, 500);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500 hover:text-slate-950 text-[11px] font-semibold whitespace-nowrap transition-colors"
                  title="Automatically pick a random play and snap it instantly (4th down automatically selects Field Goal if in range or Punt)"
                >
                  <Shuffle className="w-3 h-3" />
                  Auto Play (Instant)
                </button>
              )}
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
                <div className="flex items-center gap-0.5 bg-[#0B0F17] p-0.5 rounded-lg border border-white/10 text-[11px] overflow-x-auto">
                  {(['ALL', 'RUN', 'SHORT_PASS', 'MEDIUM_PASS', 'DEEP_PASS', 'SPECIAL_TEAMS', 'MOVIE'] as const).map((cat) => (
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
                            ? 'Short Pass'
                            : cat === 'MEDIUM_PASS'
                              ? 'Medium Pass'
                              : cat === 'DEEP_PASS'
                                ? 'Deep Pass'
                                : cat === 'SPECIAL_TEAMS'
                                  ? 'Special'
                                  : 'Movie Plays'}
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
                const lockedOnTwoPt =
                  (isTwoPointTry || (isNcaa && quarter >= 7)) &&
                  (rawPlay.id === 'st_field_goal' || rawPlay.id === 'st_punt');
                const canSelectPlay =
                  !showResumePrompt &&
                  !lockedOnTwoPt &&
                  (phase === 'PLAY_CALL' || (phase === 'PRE_SNAP' && controlMode === 'PLAYER'));
                const isSelected = selectedOffPlay.id === rawPlay.id;
                return (
                <button
                  key={rawPlay.id}
                  disabled={!canSelectPlay}
                  onClick={() => callPlayWithCpu(play, undefined)}
                  className={`text-left p-2 rounded-lg border transition-colors ${
                    canSelectPlay
                      ? isSelected && phase === 'PRE_SNAP'
                        ? 'bg-[#1A2538] border-amber-400 ring-1 ring-amber-400/40'
                        : play.isMoviePlay
                          ? 'bg-[#121728] border-amber-500/35 hover:border-amber-400 hover:bg-[#192038]'
                          : 'bg-[#0B0F17] border-white/10 hover:border-amber-400/70 hover:bg-[#162030]'
                      : 'bg-[#0B0F17]/60 border-white/5 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[11px] text-white truncate">{play.name}</span>
                    <span
                      className={`text-[10px] font-mono-tabular shrink-0 ${
                        play.isMoviePlay
                          ? 'text-amber-300'
                          : play.category === 'RUN' && play.qbKeeper
                            ? 'text-sky-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {play.isMoviePlay
                        ? 'MOVIE'
                        : play.category === 'RUN'
                          ? play.qbKeeper
                            ? 'QB RUN'
                            : 'RB RUN'
                          : play.category === 'SHORT_PASS'
                            ? 'SHORT'
                            : play.category === 'MEDIUM_PASS'
                              ? 'MEDIUM'
                              : play.category === 'DEEP_PASS'
                                ? 'DEEP'
                                : 'ST'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {play.movieTitle ? play.movieTitle : play.formation}{playFlipped ? ' · Flip' : ''}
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
                const canSelectPlay =
                  !showResumePrompt &&
                  (phase === 'PLAY_CALL' || (phase === 'PRE_SNAP' && controlMode === 'PLAYER'));
                const isSelected = selectedDefPlay.id === rawPlay.id;
                return (
                <button
                  key={rawPlay.id}
                  disabled={!canSelectPlay}
                  onClick={() => callPlayWithCpu(undefined, play)}
                  className={`text-left p-2 rounded-lg border transition-colors ${
                    canSelectPlay
                      ? isSelected && phase === 'PRE_SNAP'
                        ? 'bg-[#1A2538] border-sky-400 ring-1 ring-sky-400/40'
                        : 'bg-[#0B0F17] border-white/10 hover:border-sky-400/70 hover:bg-[#162030]'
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
                      <th className="text-right py-2">C/ATT</th>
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
                        <td className="py-1.5 text-right">{b.completions ?? 0}/{b.attempts ?? 0}</td>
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

      {/* IN-GAME SUBSTITUTIONS / SET STARTER MODAL */}
      {showSubModal && (() => {
        const subSide: 'home' | 'away' = isUserInGame ? userSide : possession;
        const subTeam = subSide === 'home' ? homeTeam : awayTeam;
        const subRoster = subSide === 'home' ? homeActive : awayActive;
        const offNow = pickOffStarters(subRoster, subSide);
        const defNow = pickDefStarters(subRoster, subSide);

        const slotDefs: {
          slotKey: string;
          label: string;
          pos: Position;
          activePlayer: Player | undefined;
        }[] = [
          { slotKey: 'QB', label: 'Starting Quarterback (QB)', pos: 'QB', activePlayer: offNow.qb },
          { slotKey: 'RB', label: 'Starting Running Back (RB)', pos: 'RB', activePlayer: offNow.rb },
          { slotKey: 'WR1', label: 'Wide Receiver 1 (WR1)', pos: 'WR', activePlayer: offNow.wr1 },
          { slotKey: 'WR2', label: 'Wide Receiver 2 (WR2)', pos: 'WR', activePlayer: offNow.wr2 },
          { slotKey: 'TE', label: 'Tight End (TE)', pos: 'TE', activePlayer: offNow.te },
          { slotKey: 'K', label: 'Kicker (K)', pos: 'K', activePlayer: offNow.k },
          { slotKey: 'DL', label: 'Defensive Line Anchor (DL)', pos: 'DL', activePlayer: defNow.dls[0] },
          { slotKey: 'LB', label: 'Middle Linebacker (LB)', pos: 'LB', activePlayer: defNow.lbs[0] },
          { slotKey: 'CB', label: 'Cornerback 1 (CB)', pos: 'CB', activePlayer: defNow.cbs[0] },
          { slotKey: 'S', label: 'Free Safety (S)', pos: 'S', activePlayer: defNow.ss[0] },
        ];

        const handleLiveSub = (slotKey: string, pos: Position, player: Player) => {
          setSubOverrides((prev) => ({
            ...prev,
            [`${subSide}_${slotKey}`]: player.id,
          }));
          if (slotKey !== 'WR2') {
            onSetTeamStarterOverride?.(subTeam.id, pos, player.id);
          }
          addLog(`Substitution (${subTeam.abbr}): #${player.jersey} ${player.name} activated as ${slotKey} starter.`);
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="max-w-4xl w-full rounded-xl bg-[#131A26] border border-white/15 p-5 space-y-4 max-h-[86vh] flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-display font-bold text-xl text-white">
                    {subTeam.city} {subTeam.name} — Live Depth &amp; Substitutions
                  </h3>
                  <p className="text-xs text-slate-400">
                    Active starters are flagged below. Click Set Starter on any backup to put them in the game, or click Set Starter on a previous starter to bring them back in.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowSubModal(false);
                    if (phase === 'PLAY_CALL' || phase === 'PRE_SNAP') {
                      setupFormation(selectedOffPlay, selectedDefPlay, ballOn);
                    }
                  }}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Apply &amp; Close
                </button>
              </div>

              <div className="overflow-y-auto space-y-3 pr-1">
                {slotDefs.map((slot) => {
                  const candidates = subRoster.filter((p) => p.position === slot.pos);
                  if (candidates.length === 0) return null;
                  return (
                    <div key={slot.slotKey} className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-amber-400">{slot.label}</span>
                        <span className="text-slate-400 font-mono-tabular">
                          On Field: #{slot.activePlayer?.jersey} {slot.activePlayer?.name ?? '—'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {candidates.map((cand) => {
                          const isCurrent = slot.activePlayer?.id === cand.id;
                          return (
                            <div
                              key={cand.id}
                              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                                isCurrent
                                  ? 'bg-emerald-950/35 border-emerald-500/50'
                                  : 'bg-[#131A26] border-white/10'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-white truncate">
                                    #{cand.jersey} {cand.name}
                                  </span>
                                  {isCurrent && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold shrink-0">
                                      <Flag className="w-2.5 h-2.5 fill-current" />
                                      STARTER
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono-tabular">
                                  {cand.ovr} OVR · {cand.spd} SPD
                                </div>
                              </div>

                              {isCurrent ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600/25 text-emerald-300 text-[11px] font-semibold shrink-0">
                                  <CheckCircle2 className="w-3 h-3" /> Active
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleLiveSub(slot.slotKey, slot.pos, cand)}
                                  className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold shrink-0"
                                >
                                  Set Starter
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
