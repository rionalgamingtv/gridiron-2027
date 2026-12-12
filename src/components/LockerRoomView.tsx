import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  Play,
  Trophy,
  Users,
} from 'lucide-react';
import {
  COACH_WHITEBOARD_TACTICS_IMAGE,
  LOCKER_ROOM_COACH_MEETING_IMAGE,
  LOCKER_ROOM_POSTGAME_LOSS_IMAGE,
  LOCKER_ROOM_POSTGAME_WIN_IMAGE,
} from '../data/nfl2026Teams';
import {
  Coach,
  CoachRole,
  LeagueMode,
  LeaguePhase,
  LiveGameBoxEntry,
  Player,
  ScheduledGame,
  Team,
} from '../types/nfl';
import { COACH_ROLE_META, getCoachByRole, getTeamRatings, isPlayerUnavailable } from '../utils/franchiseEngine';
import { getCoachRoleShort, getCoachRoleTitle } from '../utils/coachRoleHelper';

export type LockerRoomSubTab = 'COACH_MEETINGS' | 'AFTER_GAME';

export interface LockerRoomDirectivePayload {
  actionKey: string;
  scopeKey: string;
  role: CoachRole;
  title: string;
  effectType:
    | 'MORALE_AWR'
    | 'OFFENSE_SKILL'
    | 'DEFENSE_STOP'
    | 'DEFENSE_IMPROVE'
    | 'CAP_SCOUT'
    | 'SPECIAL_TEAMS';
  summary: string;
  gameId?: string;
}

export interface PostGameSpeechPayload {
  actionKey: string;
  gameId: string;
  stanceTitle: string;
  quote: string;
  fanDelta: number;
  mvpName: string;
}

interface LockerRoomViewProps {
  leagueMode?: LeagueMode;
  leaguePhase?: LeaguePhase;
  userTeam: Team;
  teams: Team[];
  players: Player[];
  schedule: ScheduledGame[];
  preseasonSchedule: ScheduledGame[];
  currentWeek: number;
  seasonYear: number;
  userNextGame?: ScheduledGame | null;
  completedActions: Record<string, string>;
  initialSubTab?: LockerRoomSubTab;
  onExecuteDirective: (payload: LockerRoomDirectivePayload) => void;
  onDeliverPostGameSpeech: (payload: PostGameSpeechPayload) => void;
  onGoToGameDay: () => void;
}

const COACH_ROLES: CoachRole[] = ['HC', 'OC', 'DC', 'QBC', 'STC', 'GM'];

/**
 * Custom SVG Sideline Coach Portrait Emblem colored with the active franchise palette.
 */
const CoachSidelinePortrait: React.FC<{
  coach: Coach;
  team: Team;
  isNcaa?: boolean;
  size?: 'sm' | 'lg';
}> = ({ coach, team, isNcaa = false, size = 'lg' }) => {
  const dims = size === 'lg' ? 'w-20 h-20' : 'w-12 h-12';
  const showVisor = coach.role === 'OC' || coach.role === 'QBC';
  const showCap = coach.role === 'HC' || coach.role === 'DC' || coach.role === 'STC';

  return (
    <div
      className={`${dims} rounded-xl border border-white/15 bg-[#080C12] flex items-center justify-center shrink-0 overflow-hidden shadow-lg`}
    >
      <svg viewBox="0 0 96 96" className="w-full h-full">
        <defs>
          <linearGradient id={`bg_${coach.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={team.primaryColor} stopOpacity="0.42" />
            <stop offset="100%" stopColor="#080C12" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <rect width="96" height="96" fill={`url(#bg_${coach.id})`} />
        {/* Locker stall vertical wood accents */}
        <line x1="12" y1="0" x2="12" y2="96" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />
        <line x1="84" y1="0" x2="84" y2="96" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />

        {/* Shoulders & Team Pullover */}
        <path
          d="M14 96 C16 70, 30 63, 48 63 C66 63, 80 70, 82 96 Z"
          fill={team.primaryColor}
          stroke={team.secondaryColor}
          strokeWidth="2"
        />
        {/* Pullover Zip & Collar */}
        <path d="M36 64 L48 76 L60 64" fill="none" stroke={team.secondaryColor} strokeWidth="2.5" />
        <line x1="48" y1="76" x2="48" y2="96" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />

        {/* Role Insignia on Chest */}
        <text
          x="66"
          y="85"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10"
          fontWeight="800"
          fontFamily="monospace"
          opacity="0.9"
        >
          {getCoachRoleShort(coach.role, isNcaa)}
        </text>

        {/* Neck & Head Silhouette */}
        <rect x="42" y="52" width="12" height="14" rx="4" fill="#D4A373" />
        <ellipse cx="48" cy="40" rx="14" ry="16" fill="#DEB38A" />

        {/* Hair / Executive Cut */}
        {coach.role === 'GM' ? (
          <path d="M34 36 C34 21, 62 21, 62 36 C56 29, 40 29, 34 36 Z" fill="#334155" />
        ) : null}

        {/* Coach Cap / Visor */}
        {showCap && (
          <>
            <path
              d="M32 34 C33 19, 63 19, 64 34 Z"
              fill={team.primaryColor}
              stroke={team.secondaryColor}
              strokeWidth="1.5"
            />
            <path d="M32 33 Q48 28 67 34 L63 37 Q48 33 32 35 Z" fill={team.secondaryColor} />
            <text x="48" y="29" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900">
              {team.abbr}
            </text>
          </>
        )}
        {showVisor && (
          <>
            <path d="M34 32 Q48 27 64 32 L64 36 Q48 31 34 36 Z" fill={team.primaryColor} stroke={team.secondaryColor} strokeWidth="1.5" />
            <text x="48" y="34" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" fontWeight="800">
              {team.abbr}
            </text>
          </>
        )}

        {/* Sideline Headset & Boom Mic (for field coaches) */}
        {coach.role !== 'GM' && (
          <>
            <path d="M32 42 C30 24, 66 24, 64 42" fill="none" stroke="#1E293B" strokeWidth="3.2" />
            <rect x="29" y="36" width="6" height="12" rx="2.5" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
            <rect x="61" y="36" width="6" height="12" rx="2.5" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
            <path d="M33 45 Q38 52 47 50" fill="none" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="48" cy="50" r="2" fill="#F59E0B" />
          </>
        )}
      </svg>
    </div>
  );
};

/**
 * Custom SVG Hanging Team Jersey Graphic inside a Stadium Oak Locker Bay
 */
const LockerJerseySvg: React.FC<{
  jersey: number;
  primaryColor: string;
  secondaryColor: string;
  dimmed?: boolean;
}> = ({ jersey, primaryColor, secondaryColor, dimmed = false }) => (
  <svg viewBox="0 0 88 94" className={`w-16 h-16 mx-auto ${dimmed ? 'opacity-50' : ''}`}>
    {/* Hanger */}
    <path d="M44 6 C44 2, 49 2, 49 6 C49 9, 44 10, 44 13" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
    <path d="M44 13 L21 24 L67 24 Z" fill="none" stroke="#64748B" strokeWidth="2" strokeLinejoin="round" />

    {/* Jersey Torso & Sleeves */}
    <path
      d="M27 21 L12 31 L18 47 L27 42 L27 86 L61 86 L61 42 L70 47 L76 31 L61 21 L52 24 C49 27, 39 27, 36 24 Z"
      fill={primaryColor}
      stroke={secondaryColor}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Sleeve Stripes */}
    <line x1="15" y1="36" x2="21" y2="43" stroke={secondaryColor} strokeWidth="2.5" />
    <line x1="73" y1="36" x2="67" y2="43" stroke={secondaryColor} strokeWidth="2.5" />
    {/* Collar */}
    <path d="M36 22 Q44 30 52 22" fill="none" stroke="#FFFFFF" strokeWidth="2" />
    {/* Jersey Number */}
    <text
      x="44"
      y="62"
      textAnchor="middle"
      fill="#FFFFFF"
      stroke={secondaryColor}
      strokeWidth="0.7"
      fontSize="24"
      fontWeight="900"
      fontFamily="monospace"
    >
      {jersey}
    </text>
  </svg>
);

/**
 * Custom SVG Pro Game Ball Award Trophy Graphic
 */
export const GameBallTrophySvg: React.FC<{
  teamAbbr: string;
  primaryColor: string;
  secondaryColor: string;
  scoreLabel: string;
}> = ({ teamAbbr, primaryColor, secondaryColor, scoreLabel }) => (
  <svg viewBox="0 0 180 108" className="w-40 h-24 shrink-0 drop-shadow-xl">
    <defs>
      <radialGradient id="leatherGrad" cx="42%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#9A4E24" />
        <stop offset="65%" stopColor="#6D3112" />
        <stop offset="100%" stopColor="#3B1807" />
      </radialGradient>
    </defs>
    {/* Pedestal */}
    <path d="M46 96 L134 96 L124 84 L56 84 Z" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.4" />
    <rect x="66" y="76" width="48" height="8" rx="2" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />

    {/* Football Body */}
    <path
      d="M18 46 C42 12, 138 12, 162 46 C138 80, 42 80, 18 46 Z"
      fill="url(#leatherGrad)"
      stroke="#2A1004"
      strokeWidth="2"
    />
    {/* End Stripes */}
    <path d="M37 29 Q42 46 37 63" fill="none" stroke={secondaryColor} strokeWidth="3.5" />
    <path d="M143 29 Q138 46 143 63" fill="none" stroke={primaryColor} strokeWidth="3.5" />

    {/* Laces */}
    <line x1="66" y1="36" x2="114" y2="36" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
    {[72, 81, 90, 99, 108].map((x) => (
      <line key={x} x1={x} y1="31" x2={x} y2="41" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
    ))}

    {/* Engraved Game Ball Plaque */}
    <text x="90" y="56" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="900" fontFamily="monospace">
      GAME BALL · {teamAbbr}
    </text>
    <text x="90" y="67" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700" fontFamily="monospace">
      {scoreLabel}
    </text>
  </svg>
);

/**
 * Interactive SVG Coach Chalkboard Play & Tactical Diagram
 */
const TacticalWhiteboardGraphic: React.FC<{
  role: CoachRole;
  team: Team;
  teamOvr: number;
  capSpace: number;
  isNcaa?: boolean;
  selectedDirectiveTitle?: string;
}> = ({ role, team, teamOvr, capSpace, isNcaa = false, selectedDirectiveTitle }) => {
  return (
    <div className="rounded-xl bg-[#07140E] border border-emerald-500/25 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
        <span className="text-emerald-400 font-semibold">
          {role === 'OC'
            ? 'OFFENSIVE PLAYSHEET · X-AND-O INSTALL'
            : role === 'DC'
              ? 'DEFENSIVE SHELL · PRESSURE PACKAGE'
              : role === 'QBC'
                ? 'QB PROGRESSION · POCKET READS'
                : role === 'STC'
                  ? 'SPECIAL TEAMS · RETURN & FG LANES'
                  : role === 'GM'
                    ? isNcaa
                      ? 'ATHLETIC DIRECTOR · NIL & ROSTER MATRIX'
                      : 'FRONT OFFICE · CAP & ROSTER MATRIX'
                    : 'HEAD COACH · GAMEDAY COMMAND BOARD'}
        </span>
        <span className="text-slate-400">{team.abbr} LAB</span>
      </div>

      {role === 'GM' ? (
        <div className="h-44 rounded-lg bg-[#050C0A] border border-white/10 p-3 flex flex-col justify-between">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded bg-white/5 p-2">
              <div className="text-[10px] text-slate-400">Club OVR</div>
              <div className="font-display font-extrabold text-xl text-white tabular-nums">{teamOvr}</div>
            </div>
            <div className="rounded bg-white/5 p-2">
              <div className="text-[10px] text-slate-400">Cap Space</div>
              <div className="font-display font-extrabold text-xl text-emerald-400 tabular-nums">
                ${capSpace.toFixed(1)}M
              </div>
            </div>
            <div className="rounded bg-white/5 p-2">
              <div className="text-[10px] text-slate-400">Owner Funds</div>
              <div className="font-display font-extrabold text-xl text-amber-400 tabular-nums">
                ${team.ownerFunds.toFixed(0)}M
              </div>
            </div>
          </div>
          <svg viewBox="0 0 280 72" className="w-full h-16">
            <line x1="10" y1="60" x2="270" y2="60" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
            {[
              { x: 24, h: 42, lbl: 'OFF', col: '#F59E0B' },
              { x: 74, h: 38, lbl: 'DEF', col: '#38BDF8' },
              { x: 124, h: 46, lbl: 'CULTURE', col: '#10B981' },
              { x: 174, h: 35, lbl: 'DEPTH', col: '#A78BFA' },
              { x: 224, h: 44, lbl: 'CAP', col: '#34D399' },
            ].map((b) => (
              <g key={b.lbl}>
                <rect x={b.x} y={60 - b.h} width="30" height={b.h} rx="3" fill={b.col} opacity="0.82" />
                <text x={b.x + 15} y="70" textAnchor="middle" fill="#94A3B8" fontSize="8" fontFamily="monospace">
                  {b.lbl}
                </text>
              </g>
            ))}
          </svg>
        </div>
      ) : (
        <svg viewBox="0 0 320 176" className="w-full h-44 rounded-lg bg-[#082015] border border-white/10">
          {/* Yard Lines */}
          {[36, 72, 108, 144].map((y) => (
            <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          ))}
          {/* Line of Scrimmage */}
          <line x1="0" y1="126" x2="320" y2="126" stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="5 4" />

          {(role === 'OC' || role === 'QBC' || role === 'HC') && (
            <>
              {/* Offensive Route Tree & Run Lanes */}
              <polyline points="42,126 42,64 118,32" fill="none" stroke="#FACC15" strokeWidth="2.4" />
              <polygon points="118,32 108,32 113,40" fill="#FACC15" />
              <polyline points="96,126 96,92 178,92" fill="none" stroke="#FACC15" strokeWidth="2.2" />
              <polygon points="178,92 170,88 170,96" fill="#FACC15" />
              <polyline points="222,126 222,52 266,24" fill="none" stroke="#34D399" strokeWidth="2.4" />
              <polygon points="266,24 256,25 262,33" fill="#34D399" />
              <polyline points="274,126 274,78 214,68" fill="none" stroke="#FACC15" strokeWidth="2.2" />
              <line x1="160" y1="154" x2="188" y2="112" stroke="#F87171" strokeWidth="2.4" strokeDasharray="4 3" />

              {/* O-Line & Skill Circles */}
              {[136, 148, 160, 172, 184].map((cx) => (
                <circle key={cx} cx={cx} cy="133" r="4" fill="#E2E8F0" />
              ))}
              <circle cx="160" cy="148" r="5" fill={team.primaryColor} stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="160" cy="161" r="4.5" fill="#F87171" stroke="#FFFFFF" strokeWidth="1" />
              {[42, 96, 222, 274].map((rx) => (
                <circle key={rx} cx={rx} cy="132" r="4.5" fill="#FACC15" />
              ))}
              {/* Read Numbers */}
              <text x="116" y="25" fill="#FACC15" fontSize="9" fontWeight="bold" fontFamily="monospace">[1] DEEP</text>
              <text x="176" y="86" fill="#FACC15" fontSize="9" fontWeight="bold" fontFamily="monospace">[2] CROSS</text>
              <text x="262" y="18" fill="#34D399" fontSize="9" fontWeight="bold" fontFamily="monospace">[3] SEAM</text>
            </>
          )}

          {role === 'DC' && (
            <>
              {/* Two-High Cover Shell + A-Gap Blitz Paths */}
              <ellipse cx="90" cy="48" rx="64" ry="26" fill="rgba(56,189,248,0.14)" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="4 3" />
              <ellipse cx="230" cy="48" rx="64" ry="26" fill="rgba(56,189,248,0.14)" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="4 3" />
              <polyline points="145,98 152,136" fill="none" stroke="#EF4444" strokeWidth="2.6" />
              <polygon points="152,136 147,128 156,128" fill="#EF4444" />
              <polyline points="175,98 168,136" fill="none" stroke="#EF4444" strokeWidth="2.6" />
              <polygon points="168,136 164,128 173,128" fill="#EF4444" />
              {/* Defender X Marks */}
              {[136, 152, 168, 184].map((x) => (
                <text key={x} x={x} y="118" textAnchor="middle" fill="#38BDF8" fontSize="11" fontWeight="900">X</text>
              ))}
              {[110, 160, 210].map((x) => (
                <text key={x} x={x} y="95" textAnchor="middle" fill="#F87171" fontSize="11" fontWeight="900">X</text>
              ))}
              <text x="90" y="51" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="bold" fontFamily="monospace">DEEP 1/2</text>
              <text x="230" y="51" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontWeight="bold" fontFamily="monospace">DEEP 1/2</text>
            </>
          )}

          {role === 'STC' && (
            <>
              {/* Return Wedge Lanes + FG Upright Target */}
              <path d="M160,154 C140,122 108,84 82,26" fill="none" stroke="#F59E0B" strokeWidth="2.6" />
              <path d="M160,154 L160,26" fill="none" stroke="#10B981" strokeWidth="2.6" strokeDasharray="5 3" />
              <path d="M160,154 C180,122 212,84 238,26" fill="none" stroke="#F59E0B" strokeWidth="2.6" />
              <circle cx="160" cy="154" r="6" fill={team.primaryColor} stroke="#FFFFFF" strokeWidth="1.5" />
              <text x="160" y="18" textAnchor="middle" fill="#10B981" fontSize="9" fontWeight="bold" fontFamily="monospace">
                RETURN WEDGE · FG RANGE &lt;= 50 YDS
              </text>
            </>
          )}
        </svg>
      )}

      {selectedDirectiveTitle && (
        <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium pt-0.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Active Install: {selectedDirectiveTitle}</span>
        </div>
      )}
    </div>
  );
};

export const LockerRoomView: React.FC<LockerRoomViewProps> = ({
  leagueMode = 'NFL',
  leaguePhase = 'REGULAR_SEASON',
  userTeam,
  teams,
  players,
  schedule,
  preseasonSchedule,
  currentWeek,
  seasonYear,
  userNextGame,
  completedActions,
  initialSubTab = 'COACH_MEETINGS',
  onExecuteDirective,
  onDeliverPostGameSpeech,
  onGoToGameDay,
}) => {
  const isNcaa = leagueMode === 'NCAA';
  const [subTab, setSubTab] = useState<LockerRoomSubTab>(initialSubTab);
  const [selectedRole, setSelectedRole] = useState<CoachRole>('HC');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [imgErrorMap, setImgErrorMap] = useState<Record<string, boolean>>({});
  const [recentChoiceBanner, setRecentChoiceBanner] = useState<string | null>(null);

  const scopeKey = `${leagueMode}_${leaguePhase}_${seasonYear}_w${currentWeek}`;

  const teamRatings = useMemo(() => getTeamRatings(userTeam, players), [userTeam, players]);
  const teamPlayers = useMemo(
    () =>
      players
        .filter((p) => p.teamId === userTeam.id && !isPlayerUnavailable(p))
        .sort((a, b) => b.ovr - a.ovr),
    [players, userTeam.id]
  );

  const nextOpponent = useMemo(() => {
    if (!userNextGame) return null;
    const oppId =
      userNextGame.homeTeamId === userTeam.id ? userNextGame.awayTeamId : userNextGame.homeTeamId;
    return teams.find((t) => t.id === oppId) ?? null;
  }, [userNextGame, teams, userTeam.id]);

  // Latest completed user game (Regular Season, Playoffs, or Preseason/Spring)
  const latestUserGame = useMemo(() => {
    const playedReg = schedule
      .filter((g) => g.played && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id))
      .sort((a, b) => b.week - a.week);
    if (playedReg.length > 0) return playedReg[0];
    const playedPre = preseasonSchedule
      .filter((g) => g.played && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id))
      .sort((a, b) => b.week - a.week);
    return playedPre[0] ?? null;
  }, [schedule, preseasonSchedule, userTeam.id]);

  const latestDefensePointsAllowed = useMemo(() => {
    if (!latestUserGame) return 0;
    const isHome = latestUserGame.homeTeamId === userTeam.id;
    return (isHome ? latestUserGame.awayScore : latestUserGame.homeScore) ?? 0;
  }, [latestUserGame, userTeam.id]);

  const latestDefenseOpponent = useMemo(() => {
    if (!latestUserGame) return null;
    const oppId =
      latestUserGame.homeTeamId === userTeam.id ? latestUserGame.awayTeamId : latestUserGame.homeTeamId;
    return teams.find((t) => t.id === oppId) ?? null;
  }, [latestUserGame, teams, userTeam.id]);

  const defenseGaveUp30Plus = Boolean(latestUserGame && latestDefensePointsAllowed >= 30);

  // Top 5 Locker Stalls (QB, RB, WR, Best Defender, Top Rookie / Injured Watch)
  const lockerStallPlayers = useMemo(() => {
    const picked: Player[] = [];
    const pickOne = (pred: (p: Player) => boolean) => {
      const found = teamPlayers.find((p) => !picked.some((x) => x.id === p.id) && pred(p));
      if (found) picked.push(found);
    };
    pickOne((p) => p.position === 'QB');
    pickOne((p) => p.position === 'RB');
    pickOne((p) => p.position === 'WR' || p.position === 'TE');
    pickOne((p) => ['DL', 'LB', 'CB', 'S'].includes(p.position));
    pickOne((p) => (p.injuryWeeks ?? 0) > 0 || (p.rookieSeasonYear ?? 0) >= 2026 || p.age <= 22 || p.ovr >= 75);
    while (picked.length < 5 && picked.length < teamPlayers.length) {
      const next = teamPlayers.find((p) => !picked.some((x) => x.id === p.id));
      if (!next) break;
      picked.push(next);
    }
    return picked;
  }, [teamPlayers]);

  const focusedLockerPlayer =
    teamPlayers.find((p) => p.id === selectedPlayerId) ?? lockerStallPlayers[0] ?? null;

  const activeCoach = getCoachByRole(userTeam, selectedRole);
  const roleMeta = COACH_ROLE_META[selectedRole];
  const capUsed = useMemo(
    () => teamPlayers.reduce((sum, p) => sum + p.salary, 0),
    [teamPlayers]
  );
  const capSpace = Math.max(0, 301.2 - capUsed);

  const qbStarter = teamPlayers.find((p) => p.position === 'QB') ?? teamPlayers[0];
  const rbStarter = teamPlayers.find((p) => p.position === 'RB') ?? teamPlayers[1];
  const wrStarter = teamPlayers.find((p) => p.position === 'WR') ?? teamPlayers[2];
  const defAnchor =
    teamPlayers.find((p) => ['DL', 'LB', 'CB', 'S'].includes(p.position)) ?? teamPlayers[3];
  const allTeamPlayersCount = players.filter((p) => p.teamId === userTeam.id && p.recruitStatus !== 'INCOMING_COMMIT').length;
  const injuredList = players.filter(
    (p) => p.teamId === userTeam.id && ((p.injuryWeeks ?? 0) > 0 || p.onInjuredReserve)
  );

  const coachDialogue = useMemo<{
    topic: string;
    quote: string;
    directives: {
      actionKey: string;
      role: CoachRole;
      title: string;
      effectType: LockerRoomDirectivePayload['effectType'];
      detail: string;
      urgent: boolean;
      gameId?: string;
    }[];
  }>(() => {
    const oppName = nextOpponent ? `${nextOpponent.city} ${nextOpponent.name}` : 'our upcoming slate';
    const record = `${userTeam.wins}-${userTeam.losses}${userTeam.ties ? `-${userTeam.ties}` : ''}`;

    switch (selectedRole) {
      case 'HC':
        return {
          topic: `Team Culture & Matchup Plan vs ${oppName}`,
          quote:
            injuredList.length > 0
              ? `We sit at ${record} with ${injuredList.length} player${injuredList.length > 1 ? 's' : ''} on the medical board. Nobody flinches — choose our locker room emphasis before facing ${oppName}.`
              : `Health is strong at ${record}, and the locker room is dialed in. Choose how you want to set our emphasis for ${oppName}: discipline, tempo, or physicality.`,
          directives: [
            {
              actionKey: `dir_${scopeKey}_HC_RALLY`,
              role: 'HC' as CoachRole,
              title: 'Hold Players-Only Standards Meeting',
              effectType: 'MORALE_AWR' as const,
              detail: '+1 Awareness to top captains & +2% Fan Interest',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_HC_TEMPO`,
              role: 'HC' as CoachRole,
              title: 'Install Up-Tempo Two-Minute Drill',
              effectType: 'OFFENSE_SKILL' as const,
              detail: '+1 Passing / Route polish for offensive starters',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_HC_TRENCH`,
              role: 'HC' as CoachRole,
              title: 'Demand Physical Four-Quarter Finish',
              effectType: 'DEFENSE_STOP' as const,
              detail: '+1 Tackle / Pursuit boost for front-seven starters',
              urgent: false,
            },
          ],
        };
      case 'OC':
        return {
          topic: `Offensive Gameplan (${activeCoach.scheme})`,
          quote: `${qbStarter?.name ?? 'Our QB'} and ${wrStarter?.name ?? 'our receivers'} can attack ${oppName} on the perimeter, or we can lean on ${rbStarter?.name ?? 'our backfield'} to control the clock. Pick the offensive option:`,
          directives: [
            {
              actionKey: `dir_${scopeKey}_OC_DEEP`,
              role: 'OC' as CoachRole,
              title: 'Dial Up Deep Vertical Play-Action',
              effectType: 'OFFENSE_SKILL' as const,
              detail: '+1 Catching & Throw Accuracy for top skill starters',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_OC_RUN`,
              role: 'OC' as CoachRole,
              title: 'Commit to Gap & Zone Rushing Identity',
              effectType: 'MORALE_AWR' as const,
              detail: '+1 Awareness across offensive starters & +2% Fan Interest',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_OC_BALANCED`,
              role: 'OC' as CoachRole,
              title: 'Expand Motion & Red-Zone Playbook',
              effectType: 'OFFENSE_SKILL' as const,
              detail: '+1 Awareness & Situational Execution for QB/WR/TE',
              urgent: false,
            },
          ],
        };
      case 'DC': {
        const baseDirectives = [
          {
            actionKey: `dir_${scopeKey}_DC_BLITZ`,
            role: 'DC' as CoachRole,
            title: 'Unleash Double-A & Nickel Pressure',
            effectType: 'DEFENSE_STOP' as const,
            detail: '+1 Tackle & Blitz timing boost for LB & DL anchors',
            urgent: false,
          },
          {
            actionKey: `dir_${scopeKey}_DC_SHELL`,
            role: 'DC' as CoachRole,
            title: 'Lock Down Two-High Cover 4 Matchups',
            effectType: 'MORALE_AWR' as const,
            detail: '+1 Awareness for starting Cornerbacks & Safeties',
            urgent: false,
          },
          {
            actionKey: `dir_${scopeKey}_DC_RUNWALL`,
            role: 'DC' as CoachRole,
            title: 'Tighten Gap Discipline & Edge Set',
            effectType: 'DEFENSE_STOP' as const,
            detail: '+1 Tackle / Run-Stop discipline across defensive starters',
            urgent: false,
          },
        ];

        const emergencyDirective = defenseGaveUp30Plus && latestUserGame
          ? [
              {
                actionKey: `dir_${scopeKey}_DC_IMPROVE_DEF_${latestUserGame.id}`,
                role: 'DC' as CoachRole,
                title: `Improve Defense (${latestDefensePointsAllowed} Pts Allowed Overhaul)`,
                effectType: 'DEFENSE_IMPROVE' as const,
                detail:
                  '+2 OVR, +2 Tackle & +2 Awareness to top 5 defensive starters, +1 DC OVR & lock in No-Fly Zone defense',
                urgent: true,
                gameId: latestUserGame.id,
              },
            ]
          : [];

        return {
          topic: defenseGaveUp30Plus
            ? `Urgent Defensive Review: ${latestDefensePointsAllowed} Pts Allowed vs ${latestDefenseOpponent?.abbr ?? 'OPP'}`
            : `Defensive Shell & Blitz Disguise (${activeCoach.scheme})`,
          quote: defenseGaveUp30Plus
            ? `Giving up ${latestDefensePointsAllowed} points to ${latestDefenseOpponent ? `${latestDefenseOpponent.city} ${latestDefenseOpponent.name}` : 'our last opponent'} is below our standard. Select our emergency defensive improvement package or pick your defensive focus against ${oppName}.`
            : `${defAnchor?.name ?? 'Our defense'} is ready to set the edge against ${oppName}. Choose whether to bring simulated A-gap pressure early or stay disciplined in a two-high shell.`,
          directives: [...emergencyDirective, ...baseDirectives],
        };
      }
      case 'QBC':
        return {
          topic: `Quarterback Room Mechanics & Progression Reads`,
          quote: `In the film room with ${qbStarter?.name ?? 'QB1'}, we're drilling hot-route sight adjustments and pocket climb speed so the ball comes out on rhythm.`,
          directives: [
            {
              actionKey: `dir_${scopeKey}_QBC_ACCURACY`,
              role: 'QBC' as CoachRole,
              title: 'Run Footwork & Anticipation Throws',
              effectType: 'OFFENSE_SKILL' as const,
              detail: '+1 Throw Accuracy & Pocket Awareness for QB1',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_QBC_BACKUP`,
              role: 'QBC' as CoachRole,
              title: 'Expand Red-Zone Audible Package',
              effectType: 'MORALE_AWR' as const,
              detail: '+1 Awareness for QB & TE red-zone targets',
              urgent: false,
            },
          ],
        };
      case 'STC':
        return {
          topic: `Field Position, Kickoff Lanes & 50-Yd FG Precision`,
          quote: `Hidden yardage decides overtime and one-score games. Pick our special teams emphasis for ${oppName}.`,
          directives: [
            {
              actionKey: `dir_${scopeKey}_STC_KICK`,
              role: 'STC' as CoachRole,
              title: 'Pressure-Kick Clutch 50-Yd Field Goals',
              effectType: 'SPECIAL_TEAMS' as const,
              detail: '+2 Awareness / Clutch Rating for Kicker & Returners',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_STC_WEDGE`,
              role: 'STC' as CoachRole,
              title: 'Sharpen Kickoff Return Wedge Blocks',
              effectType: 'MORALE_AWR' as const,
              detail: '+1 Awareness & Return discipline boost',
              urgent: false,
            },
          ],
        };
      case 'GM':
        return {
          topic: isNcaa
            ? `Program Depth & Recruiting Readiness (${allTeamPlayersCount}/85 Scholarships)`
            : `Front Office Roster Health & Cap Outlook ($${capSpace.toFixed(1)}M Free)`,
          quote: isNcaa
            ? `We currently have ${allTeamPlayersCount} active scholarship athletes and ${injuredList.length} on the medical report. Choose how you want the front office to support the staff this week.`
            : `We carry $${capSpace.toFixed(1)}M under the $301.2M cap and ${injuredList.length} medical report items. Choose our front office priority before kickoff.`,
          directives: [
            {
              actionKey: `dir_${scopeKey}_GM_WORKOUT`,
              role: 'GM' as CoachRole,
              title: isNcaa
                ? 'Authorize Extra Prospect Scouting & Campus Prep'
                : 'Authorize Extra Scouting & Facility Prep',
              effectType: 'CAP_SCOUT' as const,
              detail: isNcaa
                ? '+2 Recruiting Evaluation Points & +$3M Athletic Dept Boost'
                : '+2 Private Scouting Workouts & +$3M Gate Momentum',
              urgent: false,
            },
            {
              actionKey: `dir_${scopeKey}_GM_CULTURE`,
              role: 'GM' as CoachRole,
              title: isNcaa
                ? 'Host Alumni & Booster Locker Room Rally'
                : 'Issue Locker Room Contract Extension Assurance',
              effectType: 'MORALE_AWR' as const,
              detail: '+2% Fan Interest & Locker Room Stability',
              urgent: false,
            },
          ],
        };
    }
  }, [
    selectedRole,
    nextOpponent,
    userTeam.wins,
    userTeam.losses,
    userTeam.ties,
    injuredList.length,
    activeCoach.scheme,
    qbStarter,
    wrStarter,
    rbStarter,
    defAnchor,
    scopeKey,
    capSpace,
    isNcaa,
    allTeamPlayersCount,
    defenseGaveUp30Plus,
    latestUserGame,
    latestDefensePointsAllowed,
    latestDefenseOpponent,
  ]);

  const roleActiveKey = `dir_active_${scopeKey}_${selectedRole}`;
  const activeDirectiveKey = completedActions[roleActiveKey];
  const activeDirectiveApplied =
    coachDialogue.directives.find(
      (d) => d.actionKey === activeDirectiveKey || Boolean(completedActions[d.actionKey])
    ) ?? null;

  // Post-Game computed details
  const postGameMeta = useMemo(() => {
    if (!latestUserGame) return null;
    const isHome = latestUserGame.homeTeamId === userTeam.id;
    const oppId = isHome ? latestUserGame.awayTeamId : latestUserGame.homeTeamId;
    const opp = teams.find((t) => t.id === oppId);
    const myPts = (isHome ? latestUserGame.homeScore : latestUserGame.awayScore) ?? 0;
    const oppPts = (isHome ? latestUserGame.awayScore : latestUserGame.homeScore) ?? 0;
    const margin = myPts - oppPts;
    const won = margin > 0;
    const tied = margin === 0;

    // Extract top user box score entries if available
    const userIds = new Set(teamPlayers.map((p) => p.id));
    const entries = Object.values(latestUserGame.boxScore ?? {})
      .filter((e: LiveGameBoxEntry) => userIds.has(e.playerId))
      .map((e) => ({
        entry: e,
        player: teamPlayers.find((p) => p.id === e.playerId),
        score:
          e.passYds * 0.05 +
          e.passTD * 6 +
          e.rushYds * 0.1 +
          e.rushTD * 6 +
          e.recYds * 0.1 +
          e.recTD * 6 +
          e.defInt * 8 +
          e.sacks * 4 +
          e.tackles * 0.65,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const hc = userTeam.coaches.hc;
    const speechKey = `postgame_${latestUserGame.id}`;
    const coachSpeech = won
      ? latestUserGame.overtime
        ? `"That's sudden-death championship composure right there! Every snap mattered, and nobody in this room blinked when it went to Overtime. Celebrate tonight — tomorrow we stack another one."`
        : margin >= 14
          ? `"Dominant four-quarter statement! We controlled the line of scrimmage, protected the football, and finished in front of ${userTeam.fanInterest}% fan backing. Keep that edge hungry."`
          : `"Gritty, hard-earned W against ${opp?.abbr ?? 'a tough opponent'}. That wasn't handed to us — our defense bowed up when it counted and the offense delivered."`
      : latestUserGame.overtime
        ? `"An Overtime heartbreaker stings, fellas. Keep your heads up — we fought toe-to-toe for 60-plus minutes. Watch the tape honestly, clean up one or two details, and respond next week."`
        : `"Own this locker room together. ${opp?.city ?? 'They'} out-executed us today, but our standard doesn't change after one setback. Back to work in the film room first thing tomorrow."`;

    return {
      game: latestUserGame,
      opp,
      isHome,
      myPts,
      oppPts,
      won,
      tied,
      entries,
      hc,
      speechKey,
      coachSpeech,
      mvpDisplay: latestUserGame.mvpName ?? entries[0]?.entry.name ?? qbStarter?.name ?? 'Team Captain',
      mvpLineDisplay: latestUserGame.mvpLine ?? 'Clutch Locker Room Performance',
    };
  }, [latestUserGame, userTeam, teams, teamPlayers, qbStarter?.name]);

  const postGameSpeechOptions = useMemo(() => {
    if (!postGameMeta) return [];
    const { won, game, opp, mvpDisplay } = postGameMeta;
    if (won) {
      return [
        {
          id: 'GAME_BALL',
          title: `Present Game Ball to ${mvpDisplay}`,
          quote: `Coach ${userTeam.coaches.hc.name} tosses the victory leather to ${mvpDisplay} in front of a roaring locker room.`,
          fanDelta: 2,
        },
        {
          id: 'CREDIT_TRENCHES',
          title: 'Credit O-Line & Defensive Front',
          quote: `Coaches rally the offensive and defensive trenches for setting the tone in the ${postGameMeta.myPts}–${postGameMeta.oppPts} win.`,
          fanDelta: 1,
        },
        {
          id: 'NEXT_WEEK',
          title: '24-Hour Rule · Eyes on Next Opponent',
          quote: `${userTeam.city} locks in early after beating ${opp?.abbr ?? 'rival'}${game.overtime ? ' in Overtime' : ''}.`,
          fanDelta: 2,
        },
      ];
    }
    return [
      {
        id: 'ACCOUNTABILITY',
        title: 'Hold Veteran Leadership Meeting',
        quote: `Team captains and ${userTeam.coaches.hc.name} address execution details immediately inside the locker room.`,
        fanDelta: 1,
      },
      {
        id: 'FILM_RESET',
        title: 'Commit to Extra Film & Red-Zone Reps',
        quote: `Coordinators queue red-zone and third-down cutups right after the ${postGameMeta.myPts}–${postGameMeta.oppPts} battle.`,
        fanDelta: 1,
      },
      {
        id: 'FLUSH_TAPE',
        title: 'Protect Confidence & Move Forward',
        quote: `${userTeam.coaches.hc.name} reminds the squad the season goals remain intact.`,
        fanDelta: 0,
      },
    ];
  }, [postGameMeta, userTeam.coaches.hc.name, userTeam.city]);

  const markImgErr = (key: string) =>
    setImgErrorMap((prev) => ({ ...prev, [key]: true }));

  return (
    <div className="space-y-6">
      {/* HEADER BAR WITH MODE SWITCHER */}
      <div className="rounded-xl bg-[#111722] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono-tabular uppercase tracking-wider text-amber-400 font-semibold">
            {userTeam.city} {userTeam.name} · {userTeam.stadium.name}
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight mt-0.5">
            Team Locker Room &amp; Coaches Lounge
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Step inside the coaches war room for tactical installs or review your After-Game Locker Room reaction and Game Ball presentation.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#080C12] border border-white/10">
          <button
            onClick={() => setSubTab('COACH_MEETINGS')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'COACH_MEETINGS'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Coach Discussions
          </button>
          <button
            onClick={() => setSubTab('AFTER_GAME')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'AFTER_GAME'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            After-Game Locker Room
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: COACH DISCUSSIONS & INTERACTIVE LOCKER ROOM GRAPHICS           */}
      {/* ===================================================================== */}
      {subTab === 'COACH_MEETINGS' && (
        <div className="space-y-6">
          {/* Coach Role Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {COACH_ROLES.map((role) => {
              const c = getCoachByRole(userTeam, role);
              const active = selectedRole === role;
              const roleDone = Boolean(completedActions[`dir_active_${scopeKey}_${role}`]);
              const showDcAlert = role === 'DC' && defenseGaveUp30Plus;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    setRecentChoiceBanner(null);
                  }}
                  className={`rounded-xl border p-3 text-left flex items-center gap-3 transition-colors ${
                    active
                      ? 'bg-[#1A2436] border-amber-400'
                      : showDcAlert
                        ? 'bg-[#211319] border-rose-500/60 hover:border-rose-400'
                        : 'bg-[#131A26] border-white/10 hover:border-white/25'
                  }`}
                >
                  <CoachSidelinePortrait coach={c} team={userTeam} isNcaa={isNcaa} size="sm" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono-tabular font-bold text-amber-400 uppercase flex items-center gap-1.5">
                      <span>{getCoachRoleShort(role, isNcaa)} · {c.ovr} OVR</span>
                      {roleDone && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="font-semibold text-xs text-white truncate">{c.name}</div>
                    <div className={`text-[10px] truncate ${showDcAlert ? 'text-rose-400 font-semibold' : 'text-slate-400'}`}>
                      {showDcAlert ? `${latestDefensePointsAllowed} Pts Allowed · Fix` : c.scheme}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Balanced 2-Column Visual Hero Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl bg-[#0D131D] border border-white/15 overflow-hidden items-stretch shadow-2xl">
            {/* Left: Atmospheric Coaches Lounge Image + Active Coach Discussion & Directives */}
            <div className="lg:col-span-7 relative min-h-[410px] flex flex-col justify-between">
              {/* Background Photographic Layer with CSS Gradient Fallback */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(circle at 30% 25%, ${userTeam.primaryColor}33, #090D14 78%)`,
                }}
              >
                {!imgErrorMap['coach_meeting'] && (
                  <img
                    src={LOCKER_ROOM_COACH_MEETING_IMAGE}
                    alt="Coaches discussing locker room gameplan over tactical board"
                    referrerPolicy="no-referrer"
                    onError={() => markImgErr('coach_meeting')}
                    className="w-full h-full object-cover opacity-45"
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(8,12,18,0.45) 0%, rgba(8,12,18,0.82) 48%, rgba(8,12,18,0.97) 100%)',
                  }}
                />
              </div>

              {/* Top Coach Header inside Scene */}
              <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <CoachSidelinePortrait coach={activeCoach} team={userTeam} isNcaa={isNcaa} size="lg" />
                  <div>
                    <div className="text-xs font-mono-tabular font-semibold text-amber-400 uppercase tracking-wider">
                      {getCoachRoleTitle(selectedRole, isNcaa)} · {activeCoach.ovr} OVR
                      {activeCoach.pedigree ? ` · ${activeCoach.pedigree}` : ''}
                    </div>
                    <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-tight mt-0.5">
                      {activeCoach.name}
                    </h2>
                    <div className="text-xs text-slate-300 mt-0.5">
                      Scheme: {activeCoach.scheme} · Specialty: {activeCoach.specialty}
                    </div>
                  </div>
                </div>
                <div className="text-right text-xs font-mono-tabular text-slate-300">
                  <div>{nextOpponent ? `Next: vs ${nextOpponent.abbr}` : 'Offseason Prep'}</div>
                  <div className="text-amber-400 font-semibold">
                    Week {currentWeek} · {userTeam.wins}-{userTeam.losses}
                  </div>
                </div>
              </div>

              {/* Bottom Speech Bubble & Interactive Locker Room Directives */}
              <div className="relative z-10 p-5 sm:p-6 pt-2 space-y-4">
                <div className="rounded-xl bg-[#0A101A]/90 border border-white/15 p-4 space-y-1.5">
                  <div className={`text-[11px] font-mono-tabular font-bold uppercase ${selectedRole === 'DC' && defenseGaveUp30Plus ? 'text-rose-400' : 'text-amber-400'}`}>
                    {coachDialogue.topic}
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed">
                    “{coachDialogue.quote}”
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-300 flex flex-wrap items-center justify-between gap-2">
                    <span>Choose {isNcaa && selectedRole === 'GM' ? 'AD' : roleMeta.shortLabel} Coaching Option (Week {currentWeek})</span>
                    {activeDirectiveApplied && (
                      <span className="text-emerald-400 font-mono-tabular text-[11px]">
                        Selected: {activeDirectiveApplied.title}
                      </span>
                    )}
                  </div>
                  {recentChoiceBanner && (
                    <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{recentChoiceBanner}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {coachDialogue.directives.map((dir) => {
                      const isChosen =
                        activeDirectiveKey === dir.actionKey ||
                        Boolean(completedActions[dir.actionKey]);
                      const isUrgent = Boolean(dir.urgent);
                      const emergencyFixed = Boolean(
                        dir.effectType === 'DEFENSE_IMPROVE' &&
                          dir.gameId &&
                          completedActions[`dir_def_fix_${dir.gameId}`]
                      );
                      return (
                        <button
                          key={dir.actionKey}
                          type="button"
                          onClick={() => {
                            onExecuteDirective({
                              actionKey: dir.actionKey,
                              scopeKey,
                              role: dir.role,
                              title: dir.title,
                              effectType: dir.effectType,
                              summary: `${activeCoach.name} (${dir.role}): ${dir.title} — ${dir.detail}`,
                              gameId: dir.gameId,
                            });
                            setRecentChoiceBanner(
                              dir.effectType === 'DEFENSE_IMPROVE'
                                ? `Defensive Overhaul Activated with DC ${activeCoach.name}: Defense & No-Fly Zone upgraded!`
                                : `${roleMeta.title} option selected: ${dir.title}`
                            );
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                            isUrgent && !isChosen
                              ? 'sm:col-span-2 bg-rose-950/55 border-rose-400/75 hover:border-rose-300 text-white'
                              : isUrgent && isChosen
                                ? 'sm:col-span-2 bg-emerald-950/70 border-emerald-400 text-emerald-100'
                                : isChosen
                                  ? 'bg-emerald-950/65 border-emerald-400/75 text-emerald-100'
                                  : 'bg-[#0B0F17]/90 border-white/15 hover:border-amber-400 text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-xs">
                              {dir.title}
                            </span>
                            {isChosen ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold text-emerald-400 shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                CHOSEN
                              </span>
                            ) : (
                              <span className={`text-[10px] font-mono-tabular font-semibold shrink-0 ${isUrgent ? 'text-rose-300' : 'text-amber-400'}`}>
                                {isUrgent ? 'IMPROVE DEFENSE →' : 'CHOOSE →'}
                              </span>
                            )}
                          </div>
                          <div className={`text-[11px] mt-1 ${isUrgent && !isChosen ? 'text-rose-200' : 'text-amber-400/90'}`}>
                            {dir.detail}
                            {emergencyFixed && ' (Defense Boost Applied)'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Glass Whiteboard Photo + Interactive SVG Tactical Chalkboard */}
            <div className="lg:col-span-5 bg-[#0F1622] border-t lg:border-t-0 lg:border-l border-white/10 p-5 flex flex-col justify-between gap-4">
              <div className="relative h-40 rounded-xl overflow-hidden border border-white/10 bg-[#080C12]">
                {!imgErrorMap['whiteboard'] && (
                  <img
                    src={COACH_WHITEBOARD_TACTICS_IMAGE}
                    alt="Coordinator drawing plays on backlit locker room whiteboard"
                    referrerPolicy="no-referrer"
                    onError={() => markImgErr('whiteboard')}
                    className="w-full h-full object-cover opacity-85"
                  />
                )}
                <div
                  className="absolute inset-0 flex flex-col justify-end p-3.5"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(8,12,18,0.1) 0%, rgba(8,12,18,0.85) 100%)',
                  }}
                >
                  <div className="text-[11px] font-mono-tabular font-bold text-amber-400">
                    COACHES WHITEBOARD · {getCoachRoleShort(activeCoach.role, isNcaa)}
                  </div>
                  <div className="font-display font-bold text-lg text-white leading-tight">
                    {activeCoach.scheme} Blueprint
                  </div>
                </div>
              </div>

              <TacticalWhiteboardGraphic
                role={selectedRole}
                team={userTeam}
                teamOvr={teamRatings.ovr}
                capSpace={capSpace}
                isNcaa={isNcaa}
                selectedDirectiveTitle={activeDirectiveApplied?.title}
              />

              <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-white/10">
                <span>Role Impact: {roleMeta.impactNote}</span>
              </div>
            </div>
          </div>

          {/* TEAM LOCKER STALLS VISUAL GRAPHIC ROW */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <h2 className="font-display font-bold text-xl text-white">
                  Player Locker Stalls &amp; Readiness Board
                </h2>
              </div>
              {focusedLockerPlayer && (
                <div className="text-xs font-mono-tabular text-slate-300">
                  Selected Stall: #{focusedLockerPlayer.jersey} {focusedLockerPlayer.name} ·{' '}
                  {focusedLockerPlayer.position} · {focusedLockerPlayer.ovr} OVR ·{' '}
                  {(focusedLockerPlayer.injuryWeeks ?? 0) > 0
                    ? `Medical Rehab (${focusedLockerPlayer.injuryWeeks}w)`
                    : 'Cleared for Contact'}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {lockerStallPlayers.map((p) => {
                const isSelected = focusedLockerPlayer?.id === p.id;
                const isOut = (p.injuryWeeks ?? 0) > 0 || Boolean(p.onInjuredReserve);
                const lastName = p.name.split(' ').slice(-1)[0].toUpperCase();
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlayerId(p.id)}
                    className={`rounded-xl border overflow-hidden text-center transition-colors ${
                      isSelected
                        ? 'bg-[#1F1711] border-amber-400'
                        : 'bg-[#17120D] border-[#3F2E20] hover:border-amber-500/50'
                    }`}
                  >
                    {/* Oak Locker Nameplate Header */}
                    <div
                      className="px-2 py-1.5 text-[11px] font-mono-tabular font-extrabold tracking-wider text-white border-b border-black/40 truncate"
                      style={{ backgroundColor: userTeam.primaryColor }}
                    >
                      #{p.jersey} {lastName}
                    </div>

                    {/* Hanging Jersey Graphic */}
                    <div className="py-2.5 px-2 bg-gradient-to-b from-[#2A1D13] via-[#1C140E] to-[#120D09]">
                      <LockerJerseySvg
                        jersey={p.jersey}
                        primaryColor={userTeam.primaryColor}
                        secondaryColor={userTeam.secondaryColor}
                        dimmed={isOut}
                      />
                    </div>

                    {/* Locker Bench Status Footer */}
                    <div className="px-2.5 py-2 bg-[#0B0F17] border-t border-white/10 text-[11px] font-mono-tabular">
                      <div className="font-semibold text-white">
                        {p.position} · {p.ovr} OVR
                      </div>
                      <div className={isOut ? 'text-orange-400' : 'text-emerald-400'}>
                        {isOut ? `Out ${p.injuryWeeks ?? 1}w` : 'Ready'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: AFTER-GAME LOCKER ROOM SCENE                                   */}
      {/* ===================================================================== */}
      {subTab === 'AFTER_GAME' && (
        <div className="space-y-6">
          {!postGameMeta ? (
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-8 text-center space-y-4">
              <div className="relative h-56 max-w-2xl mx-auto rounded-xl overflow-hidden border border-white/10">
                {!imgErrorMap['pre_after'] && (
                  <img
                    src={LOCKER_ROOM_COACH_MEETING_IMAGE}
                    alt="Locker room before opening kickoff"
                    referrerPolicy="no-referrer"
                    onError={() => markImgErr('pre_after')}
                    className="w-full h-full object-cover opacity-55"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/50 to-transparent flex flex-col items-center justify-end p-6">
                  <h2 className="font-display font-extrabold text-2xl text-white">
                    No Completed Game Yet This Season
                  </h2>
                  <p className="text-xs text-slate-300 max-w-md mt-1">
                    Play or simulate your next matchup to unlock the After-Game Locker Room celebration, Coach post-game speech, and Game Ball award presentation.
                  </p>
                </div>
              </div>
              <button
                onClick={onGoToGameDay}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                <Play className="w-4 h-4 fill-current" />
                Go to Game Day
              </button>
            </div>
          ) : (
            <>
              {/* Victory / Defeat Photographic Locker Room Hero */}
              <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl bg-[#0D131D] border border-white/15 overflow-hidden items-stretch shadow-2xl">
                <div className="lg:col-span-8 relative min-h-[380px] flex flex-col justify-between">
                  <div
                    className="absolute inset-0"
                    style={{
                      background: postGameMeta.won
                        ? `radial-gradient(circle at 40% 30%, ${userTeam.primaryColor}45, #0B0F17 80%)`
                        : 'radial-gradient(circle at 40% 30%, rgba(30,41,59,0.55), #070B11 82%)',
                    }}
                  >
                    {!imgErrorMap[postGameMeta.won ? 'post_win' : 'post_loss'] && (
                      <img
                        src={
                          postGameMeta.won
                            ? LOCKER_ROOM_POSTGAME_WIN_IMAGE
                            : LOCKER_ROOM_POSTGAME_LOSS_IMAGE
                        }
                        alt={
                          postGameMeta.won
                            ? 'Players and Head Coach celebrating in post-game locker room'
                            : 'Head Coach addressing players in post-game locker room after defeat'
                        }
                        referrerPolicy="no-referrer"
                        onError={() =>
                          markImgErr(postGameMeta.won ? 'post_win' : 'post_loss')
                        }
                        className="w-full h-full object-cover opacity-60"
                      />
                    )}
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(8,12,18,0.35) 0%, rgba(8,12,18,0.75) 55%, rgba(8,12,18,0.97) 100%)',
                      }}
                    />
                  </div>

                  {/* Top Final Score Ribbon */}
                  <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div
                        className={`text-xs font-mono-tabular font-bold uppercase tracking-wider ${
                          postGameMeta.won ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {postGameMeta.game.isPreseason
                          ? `Preseason Week ${postGameMeta.game.week}`
                          : postGameMeta.game.roundName ?? `Week ${postGameMeta.game.week}`}{' '}
                        · {postGameMeta.won ? 'VICTORY LOCKER ROOM' : 'POST-GAME DEBRIEF'}
                        {postGameMeta.game.overtime ? ' · OVERTIME' : ''}
                      </div>
                      <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white mt-0.5 tabular-nums">
                        {userTeam.abbr} {postGameMeta.myPts} — {postGameMeta.opp?.abbr ?? 'OPP'}{' '}
                        {postGameMeta.oppPts}
                      </h2>
                    </div>

                    <div className="text-right text-xs font-mono-tabular text-slate-300">
                      <div>
                        {postGameMeta.isHome ? 'Home Locker Room' : 'Visitor Locker Room'}
                      </div>
                      <div className="text-white font-semibold">
                        HC {postGameMeta.hc.name}
                      </div>
                    </div>
                  </div>

                  {/* Coach Post-Game Speech + Interactive Response Choices */}
                  <div className="relative z-10 p-5 sm:p-6 pt-2 space-y-4">
                    <div className="rounded-xl bg-[#0A101A]/90 border border-white/15 p-4 flex items-start gap-3.5">
                      <CoachSidelinePortrait coach={postGameMeta.hc} team={userTeam} size="sm" />
                      <div>
                        <div className="text-[11px] font-mono-tabular font-bold text-amber-400 uppercase">
                          Head Coach Post-Game Locker Room Speech
                        </div>
                        <p className="text-sm text-slate-100 leading-relaxed mt-1">
                          {postGameMeta.coachSpeech}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                        <span>Set Post-Game Locker Room Tone</span>
                        {completedActions[postGameMeta.speechKey] && (
                          <span className="text-emerald-400 font-mono-tabular text-[11px]">
                            Delivered: {completedActions[postGameMeta.speechKey]}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {postGameSpeechOptions.map((opt) => {
                          const delivered = completedActions[postGameMeta.speechKey] === opt.title;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                onDeliverPostGameSpeech({
                                  actionKey: postGameMeta.speechKey,
                                  gameId: postGameMeta.game.id,
                                  stanceTitle: opt.title,
                                  quote: opt.quote,
                                  fanDelta: opt.fanDelta,
                                  mvpName: postGameMeta.mvpDisplay,
                                })
                              }
                              className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                                delivered
                                  ? 'bg-emerald-950/65 border-emerald-400 text-emerald-200'
                                  : 'bg-[#0B0F17]/90 border-white/15 hover:border-amber-400 text-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-semibold text-xs">{opt.title}</span>
                                {delivered && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                              </div>
                              <div className="text-[11px] text-amber-400/90 mt-1">
                                {opt.fanDelta > 0
                                  ? `+${opt.fanDelta}% Fan Interest · Team Chemistry`
                                  : 'Steady Locker Room'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Game Ball Presentation Graphic */}
                <div className="lg:col-span-4 bg-[#0F1622] border-t lg:border-t-0 lg:border-l border-white/10 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold text-amber-400 uppercase">
                      <Award className="w-4 h-4" />
                      {postGameMeta.won ? 'Game Ball Presentation' : 'Standout Performer'}
                    </div>
                    <div className="rounded-xl bg-[#090E16] border border-amber-500/30 p-4 flex flex-col items-center text-center space-y-2.5">
                      <GameBallTrophySvg
                        teamAbbr={userTeam.abbr}
                        primaryColor={userTeam.primaryColor}
                        secondaryColor={userTeam.secondaryColor}
                        scoreLabel={`${postGameMeta.myPts}-${postGameMeta.oppPts}${postGameMeta.game.overtime ? ' OT' : ''}`}
                      />
                      <div>
                        <div className="font-display font-extrabold text-2xl text-white">
                          {postGameMeta.mvpDisplay}
                        </div>
                        <div className="text-xs font-mono-tabular text-amber-300 mt-0.5">
                          {postGameMeta.mvpLineDisplay}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quarter-by-Quarter Summary */}
                  {postGameMeta.game.quarterScores && (
                    <div className="rounded-lg bg-[#080C12] border border-white/10 p-3">
                      <div className="text-[11px] font-mono-tabular text-slate-400 mb-2">
                        QUARTER-BY-QUARTER BOX
                      </div>
                      <table className="w-full text-xs font-mono-tabular">
                        <thead>
                          <tr className="text-slate-500 border-b border-white/10">
                            <th className="text-left py-1">CLUB</th>
                            {postGameMeta.game.quarterScores.home.map((_, i) => (
                              <th key={i} className="text-center py-1">
                                {i < 4 ? `Q${i + 1}` : i === 4 ? 'OT' : `${i - 3}OT`}
                              </th>
                            ))}
                            <th className="text-right py-1 text-white">F</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-white/5 text-slate-200">
                            <td className="py-1 font-semibold">
                              {teams.find((t) => t.id === postGameMeta.game.awayTeamId)?.abbr ?? 'AWY'}
                            </td>
                            {postGameMeta.game.quarterScores.away.map((pts, i) => (
                              <td key={i} className="text-center py-1">
                                {pts}
                              </td>
                            ))}
                            <td className="text-right py-1 font-bold text-amber-400">
                              {postGameMeta.game.awayScore}
                            </td>
                          </tr>
                          <tr className="text-slate-200">
                            <td className="py-1 font-semibold">
                              {teams.find((t) => t.id === postGameMeta.game.homeTeamId)?.abbr ?? 'HME'}
                            </td>
                            {postGameMeta.game.quarterScores.home.map((pts, i) => (
                              <td key={i} className="text-center py-1">
                                {pts}
                              </td>
                            ))}
                            <td className="text-right py-1 font-bold text-amber-400">
                              {postGameMeta.game.homeScore}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Post-Game Player Locker Stalls Grid */}
              {postGameMeta.entries.length > 0 && (
                <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-amber-400" />
                      <h3 className="font-display font-bold text-xl text-white">
                        Post-Game Locker Room Leaders
                      </h3>
                    </div>
                    <span className="text-xs font-mono-tabular text-slate-400">
                      {userTeam.city} Top Performers
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {postGameMeta.entries.map(({ entry, player }) => {
                      const statLine =
                        entry.passYds > 0
                          ? `${entry.passYds} PASS YDS · ${entry.passTD} TD`
                          : entry.rushYds >= entry.recYds && entry.rushYds > 0
                            ? `${entry.rushYds} RUSH YDS · ${entry.rushTD} TD`
                            : entry.recYds > 0 || entry.rec > 0
                              ? `${entry.rec} REC · ${entry.recYds} YDS · ${entry.recTD} TD`
                              : `${entry.tackles} TKL · ${entry.sacks} SCK · ${entry.defInt} INT`;
                      return (
                        <div
                          key={entry.playerId}
                          className="rounded-xl bg-[#17120D] border border-[#3F2E20] overflow-hidden flex flex-col"
                        >
                          <div
                            className="px-3 py-1.5 text-xs font-mono-tabular font-bold text-white flex items-center justify-between"
                            style={{ backgroundColor: userTeam.primaryColor }}
                          >
                            <span className="truncate">
                              #{player?.jersey ?? 0} {entry.name}
                            </span>
                            <span>{entry.pos}</span>
                          </div>
                          <div className="py-2 bg-gradient-to-b from-[#2A1D13] to-[#120D09]">
                            <LockerJerseySvg
                              jersey={player?.jersey ?? 0}
                              primaryColor={userTeam.primaryColor}
                              secondaryColor={userTeam.secondaryColor}
                            />
                          </div>
                          <div className="p-3 bg-[#0B0F17] border-t border-white/10 text-xs">
                            <div className="font-mono-tabular font-semibold text-amber-400">
                              {statLine}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              {postGameMeta.won
                                ? 'Locked in after victory celebration.'
                                : 'Hitting the film tablet immediately.'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
