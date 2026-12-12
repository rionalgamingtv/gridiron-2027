import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  CheckCircle2,
  FileSignature,
  Flag,
  HeartPulse,
  Search,
  ShieldAlert,
  Tag,
  UserMinus,
} from 'lucide-react';
import { SALARY_CAP_2026 } from '../data/nfl2026Teams';
import { DraftPick, NflShopOffer, Player, Position, SuspensionReason, Team } from '../types/nfl';
import {
  calculateExtensionChance,
  calculateTeamPayroll,
  canActivateFromInjuredReserve,
  canMoveToInjuredReserve,
  generatePlayerShopOffers,
  getFranchiseTagCost,
  getPositionStarterId,
  isPlayerUnavailable,
} from '../utils/franchiseEngine';

interface RosterCapViewProps {
  teams: Team[];
  players: Player[];
  userTeamId: string;
  seasonYear?: number;
  currentWeek?: number;
  franchiseTagUsedYear?: number;
  draftPicks?: DraftPick[];
  onCutPlayer: (playerId: string) => void;
  onRestructurePlayer: (playerId: string) => void;
  onSuspendPlayer: (playerId: string, weeks: number, reason: SuspensionReason) => void;
  onAppealSuspension: (playerId: string) => void;
  onSetStarterOverride?: (teamId: string, position: Position, playerId: string) => void;
  onMoveToIR?: (playerId: string) => void;
  onActivateFromIR?: (playerId: string) => void;
  onApplyFranchiseTag?: (playerId: string) => void;
  onToggleCaptain?: (playerId: string) => void;
  onToggleTradeBlock?: (playerId: string) => void;
  onElevatePracticeSquad?: (candidate: {
    name: string;
    position: Position;
    age: number;
    ovr: number;
    spd: number;
    str: number;
    awr: number;
  }) => void;
  onExtendPlayer?: (playerId: string, extraYears: number, newSalary: number) => { accepted: boolean; message: string };
  onShopPlayerTrade?: (params: {
    partnerTeamId: string;
    userPlayerIds: string[];
    partnerPlayerIds: string[];
    userPickIds: string[];
    partnerPickIds: string[];
  }) => void;
}

const POS_FILTERS: ('ALL' | Position)[] = ['ALL', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];
const ALL_POSITIONS: Position[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P'];

const PRACTICE_SQUAD_PROSPECT_BANK: {
  name: string;
  position: Position;
  age: number;
  ovr: number;
  spd: number;
  str: number;
  awr: number;
  note: string;
}[] = [
  { name: 'Jalen Brooks', position: 'WR', age: 23, ovr: 72, spd: 91, str: 68, awr: 71, note: 'Vertical slot speed & gunner upside' },
  { name: 'Malik Benson', position: 'CB', age: 22, ovr: 73, spd: 90, str: 70, awr: 72, note: 'Press-man nickel cover corner' },
  { name: 'Trevor Keegan', position: 'OL', age: 24, ovr: 72, spd: 68, str: 88, awr: 75, note: 'Power-gap guard depth call-up' },
  { name: 'Kendre Miller', position: 'RB', age: 23, ovr: 74, spd: 89, str: 77, awr: 73, note: 'Explosive one-cut slasher & 3rd down back' },
  { name: 'Brennan Armstrong', position: 'QB', age: 24, ovr: 70, spd: 82, str: 72, awr: 74, note: 'Lefty RPO emergency QB3' },
  { name: 'DeWayne Carter', position: 'DL', age: 23, ovr: 73, spd: 77, str: 87, awr: 74, note: 'Interior rotational 3-tech rusher' },
  { name: 'Ivan Pace Jr.', position: 'LB', age: 24, ovr: 74, spd: 85, str: 80, awr: 76, note: 'A-gap blitzer & special teams demon' },
  { name: 'Dallin Holker', position: 'TE', age: 24, ovr: 71, spd: 82, str: 78, awr: 72, note: 'Seam stretch move tight end' },
  { name: 'Kamren Kinchens', position: 'S', age: 22, ovr: 73, spd: 88, str: 73, awr: 76, note: 'Ball-hawking single-high free safety' },
];

export const RosterCapView: React.FC<RosterCapViewProps> = ({
  teams,
  players,
  userTeamId,
  seasonYear = 2026,
  currentWeek = 1,
  franchiseTagUsedYear,
  draftPicks,
  onCutPlayer,
  onRestructurePlayer,
  onSuspendPlayer,
  onAppealSuspension,
  onSetStarterOverride,
  onMoveToIR,
  onActivateFromIR,
  onApplyFranchiseTag,
  onToggleCaptain,
  onToggleTradeBlock,
  onElevatePracticeSquad,
  onExtendPlayer,
  onShopPlayerTrade,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(userTeamId);
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [onlyTradeBlock, setOnlyTradeBlock] = useState<boolean>(false);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'TEAM' | 'PRACTICE_SQUAD' | 'INJURIES' | 'SUSPENSIONS'>('TEAM');
  const [injuryScope, setInjuryScope] = useState<'ALL' | 'USER' | 'IR'>('ALL');
  const [suspendModalPlayer, setSuspendModalPlayer] = useState<Player | null>(null);
  const [suspendReason, setSuspendReason] = useState<SuspensionReason>('Team Conduct Violation');
  const [suspendWeeks, setSuspendWeeks] = useState<number>(2);
  const [starterNotice, setStarterNotice] = useState<string | null>(null);
  const [extendModalPlayer, setExtendModalPlayer] = useState<Player | null>(null);
  const [extendYears, setExtendYears] = useState<number>(3);
  const [extendSalary, setExtendSalary] = useState<number>(12);
  const [contractNotice, setContractNotice] = useState<{ accepted: boolean; text: string } | null>(null);
  const [shopModalPlayer, setShopModalPlayer] = useState<Player | null>(null);
  const [shopOffers, setShopOffers] = useState<NflShopOffer[]>([]);

  const activeTeam = teams.find((t) => t.id === selectedTeamId) ?? teams[0];
  const isUserTeam = activeTeam.id === userTeamId;
  const captainIds = useMemo(() => activeTeam.captainIds ?? [], [activeTeam.captainIds]);
  const captainSet = useMemo(() => new Set(captainIds), [captainIds]);
  const tradeBlockIds = useMemo(() => activeTeam.tradeBlockPlayerIds ?? [], [activeTeam.tradeBlockPlayerIds]);
  const tradeBlockSet = useMemo(() => new Set(tradeBlockIds), [tradeBlockIds]);
  const payroll = useMemo(() => calculateTeamPayroll(activeTeam, players), [activeTeam, players]);

  const allTeamPlayers = useMemo(
    () => players.filter((p) => p.teamId === activeTeam.id),
    [players, activeTeam.id]
  );

  // Determine the currently flagged STARTER id for every position on activeTeam
  const starterIdByPos = useMemo(() => {
    const map: Partial<Record<Position, string>> = {};
    for (const pos of ALL_POSITIONS) {
      const sid = getPositionStarterId(activeTeam, pos, allTeamPlayers);
      if (sid) map[pos] = sid;
    }
    return map;
  }, [activeTeam, allTeamPlayers]);

  const starterIdSet = useMemo(
    () => new Set(Object.values(starterIdByPos).filter(Boolean) as string[]),
    [starterIdByPos]
  );

  const teamRoster = useMemo(() => {
    return allTeamPlayers
      .filter((p) => posFilter === 'ALL' || p.position === posFilter)
      .filter((p) => !onlyTradeBlock || tradeBlockSet.has(p.id))
      .filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => {
        const aStart = starterIdSet.has(a.id) ? 1 : 0;
        const bStart = starterIdSet.has(b.id) ? 1 : 0;
        if (a.position === b.position && aStart !== bStart) return bStart - aStart;
        return b.ovr - a.ovr;
      });
  }, [allTeamPlayers, posFilter, onlyTradeBlock, tradeBlockSet, search, starterIdSet]);

  const leagueSuspended = useMemo(() => {
    return players
      .filter((p) => p.suspensionWeeks > 0)
      .sort((a, b) => b.suspensionWeeks - a.suspensionWeeks);
  }, [players]);

  const leagueInjured = useMemo(() => {
    return players
      .filter((p) => (p.injuryWeeks ?? 0) > 0 || Boolean(p.onInjuredReserve))
      .sort((a, b) => {
        const aIr = a.onInjuredReserve ? 1 : 0;
        const bIr = b.onInjuredReserve ? 1 : 0;
        if (aIr !== bIr) return bIr - aIr;
        return (b.injuryWeeks ?? 0) - (a.injuryWeeks ?? 0);
      });
  }, [players]);

  const userInjuredCount = useMemo(
    () => leagueInjured.filter((p) => p.teamId === userTeamId).length,
    [leagueInjured, userTeamId]
  );

  const activeTeamInjurySummary = useMemo(() => {
    const out = allTeamPlayers.filter((p) => (p.injuryWeeks ?? 0) > 0 && !p.onInjuredReserve).length;
    const ir = allTeamPlayers.filter((p) => Boolean(p.onInjuredReserve)).length;
    const irEligible = allTeamPlayers.filter((p) => canMoveToInjuredReserve(p)).length;
    const irReady = allTeamPlayers.filter((p) => canActivateFromInjuredReserve(p)).length;
    return { out, ir, irEligible, irReady };
  }, [allTeamPlayers]);

  const filteredLeagueInjured = useMemo(() => {
    if (injuryScope === 'USER') return leagueInjured.filter((p) => p.teamId === userTeamId);
    if (injuryScope === 'IR') return leagueInjured.filter((p) => Boolean(p.onInjuredReserve));
    return leagueInjured;
  }, [leagueInjured, injuryScope, userTeamId]);

  const capPercent = Math.min(100, Math.round((payroll.totalCapUsed / SALARY_CAP_2026) * 100));

  const handleActivateStarter = (player: Player) => {
    if (!onSetStarterOverride || isPlayerUnavailable(player)) return;
    const prevStarterId = starterIdByPos[player.position];
    const prevStarter = prevStarterId ? allTeamPlayers.find((p) => p.id === prevStarterId) : undefined;
    onSetStarterOverride(activeTeam.id, player.position, player.id);
    if (prevStarter && prevStarter.id !== player.id) {
      setStarterNotice(
        `#${player.jersey} ${player.name} is now flagged as your starting ${player.position} (replaced #${prevStarter.jersey} ${prevStarter.name}). Click Set Starter on #${prevStarter.jersey} ${prevStarter.name} anytime to bring them back in.`
      );
    } else {
      setStarterNotice(`#${player.jersey} ${player.name} is flagged as your active ${player.position} starter.`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            Roster, Depth Starters &amp; Salary Cap
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Flag active game starters, manage the ${SALARY_CAP_2026.toFixed(1)}M NFL salary cap, and monitor league discipline.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#131A26] border border-white/10 text-xs">
            <button
              onClick={() => setViewMode('TEAM')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                viewMode === 'TEAM' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Team Roster
            </button>
            <button
              onClick={() => setViewMode('PRACTICE_SQUAD')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                viewMode === 'PRACTICE_SQUAD'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Practice Squad
            </button>
            <button
              onClick={() => setViewMode('INJURIES')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                viewMode === 'INJURIES' ? 'bg-orange-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Injury Report &amp; IR ({leagueInjured.length})
            </button>
            <button
              onClick={() => setViewMode('SUSPENSIONS')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                viewMode === 'SUSPENSIONS' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              League Suspensions ({leagueSuspended.length})
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'PRACTICE_SQUAD' ? (() => {
        const userClub = teams.find((t) => t.id === userTeamId) ?? activeTeam;
        const userRosterNames = new Set(
          players.filter((p) => p.teamId === userClub.id).map((p) => p.name.toLowerCase())
        );
        const psUsed = userClub.psElevationsWeek === currentWeek ? userClub.psElevationsCount ?? 0 : 0;
        const psLeft = Math.max(0, 2 - psUsed);
        const userCap = calculateTeamPayroll(userClub, players).capSpace;
        const psCandidates = PRACTICE_SQUAD_PROSPECT_BANK.filter(
          (c) => !userRosterNames.has(c.name.toLowerCase())
        ).slice(0, 6);

        return (
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-2xl text-white">
                  {userClub.city} Practice Squad &amp; Weekly Call-Ups
                </h2>
                <p className="text-xs text-slate-400">
                  Elevate up to 2 developmental players per week to the active 53-man roster on $1.0M vet/rookie minimum deals.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono-tabular">
                <span className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-emerald-500/35 text-emerald-300 font-semibold">
                  {psLeft} / 2 Week {currentWeek} Call-Ups Left
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-slate-300">
                  Cap Space: ${userCap.toFixed(1)}M
                </span>
              </div>
            </div>

            {psCandidates.length === 0 ? (
              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-6 text-center text-xs text-slate-400">
                All current Practice Squad standouts have already been elevated to the active roster.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {psCandidates.map((cand) => {
                  const canCallUp = Boolean(onElevatePracticeSquad) && psLeft > 0 && userCap >= 1.0;
                  return (
                    <div
                      key={cand.name}
                      className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-white">{cand.name}</span>
                          <span className="text-xs font-mono-tabular font-bold text-amber-400">
                            {cand.position} · {cand.ovr} OVR
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-400">
                          Age {cand.age} · SPD {cand.spd} · STR {cand.str} · AWR {cand.awr}
                        </div>
                        <p className="text-xs text-slate-300 pt-1">{cand.note}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!canCallUp}
                        onClick={() => onElevatePracticeSquad?.(cand)}
                        className={`w-full px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                          canCallUp
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {psLeft <= 0
                          ? 'Weekly Call-Up Limit Reached'
                          : userCap < 1.0
                            ? 'Need $1.0M Cap Space'
                            : 'Elevate to 53-Man ($1.0M)'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })() : viewMode === 'TEAM' ? (
        <>
          {/* Team Selector & Cap Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-lg flex items-center justify-center font-display font-extrabold text-base text-white border border-white/15 shrink-0"
                    style={{ backgroundColor: activeTeam.primaryColor }}
                  >
                    {activeTeam.abbr}
                  </div>
                  <div>
                    <div className="font-display font-bold text-xl text-white">
                      {activeTeam.city} {activeTeam.name}
                    </div>
                    <div className="text-xs text-slate-400">
                      {activeTeam.conference} {activeTeam.division} · HC: {activeTeam.coaches.hc.name}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Inspect Any NFL Franchise ({teams.length} Teams)</label>
                <select
                  value={selectedTeamId}
                  onChange={(e) => {
                    setSelectedTeamId(e.target.value);
                    setStarterNotice(null);
                  }}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.city} {t.name} ({t.abbr}){t.id === userTeamId ? ' — Your Team' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-400">Available Cap Space</span>
                  <div
                    className={`font-display font-extrabold text-3xl tabular-nums ${
                      payroll.capSpace < 5 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    ${payroll.capSpace.toFixed(1)}M
                  </div>
                </div>
                <div className="flex items-center gap-6 text-xs font-mono-tabular">
                  <div>
                    <div className="text-slate-400">NFL Cap</div>
                    <div className="text-white font-semibold">${SALARY_CAP_2026.toFixed(1)}M</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Active Roster</div>
                    <div className="text-white font-semibold">${payroll.activeRosterSalary.toFixed(1)}M</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Depth (35)</div>
                    <div className="text-white font-semibold">${payroll.depthAllocation.toFixed(1)}M</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Dead Money</div>
                    <div className="text-amber-400 font-semibold">${payroll.deadMoney.toFixed(1)}M</div>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                  <span>Total Cap Committed: ${payroll.totalCapUsed.toFixed(1)}M</span>
                  <span className="font-mono-tabular">{capPercent}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#0B0F17] border border-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all ${capPercent > 96 ? 'bg-red-500' : 'bg-amber-500'}`}
                    style={{ width: `${capPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {(activeTeamInjurySummary.out > 0 || activeTeamInjurySummary.ir > 0) && (
            <div className="rounded-lg bg-orange-950/30 border border-orange-500/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-orange-200">
                <HeartPulse className="w-4 h-4 text-orange-400 shrink-0" />
                <span>
                  <span className="font-semibold text-white">{activeTeam.abbr} Medical Status:</span>{' '}
                  {activeTeamInjurySummary.out} Injured Out · {activeTeamInjurySummary.ir} On Injured Reserve (IR)
                  {isUserTeam && activeTeamInjurySummary.irEligible > 0 && (
                    <span className="text-amber-300 font-semibold ml-2">
                      · {activeTeamInjurySummary.irEligible} Severe Injury IR-Eligible
                    </span>
                  )}
                  {isUserTeam && activeTeamInjurySummary.irReady > 0 && (
                    <span className="text-emerald-300 font-semibold ml-2">
                      · {activeTeamInjurySummary.irReady} Ready to Activate from IR
                    </span>
                  )}
                </span>
              </div>
              <button
                onClick={() => {
                  setViewMode('INJURIES');
                  setInjuryScope(isUserTeam ? 'USER' : 'ALL');
                }}
                className="text-orange-300 hover:text-white font-semibold whitespace-nowrap"
              >
                Open IR &amp; Medical Wire →
              </button>
            </div>
          )}

          {isUserTeam && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-[#131A26] border border-amber-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-200">
                  <Tag className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <span className="font-semibold text-white">{seasonYear} Franchise Tag:</span>{' '}
                    {franchiseTagUsedYear === seasonYear
                      ? `Used on ${allTeamPlayers.find((p) => p.franchiseTaggedSeasonYear === seasonYear)?.name ?? 'Franchise Player'}`
                      : 'Available (apply to expiring 1-yr deals)'}
                  </span>
                </div>
                <span className="text-slate-400 font-mono-tabular">
                  Expiring: {allTeamPlayers.filter((p) => p.yearsLeft <= 1).length} · Extendable: {allTeamPlayers.filter((p) => p.yearsLeft <= 2).length}
                </span>
              </div>

              <div className="rounded-lg bg-[#131A26] border border-white/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-200">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <span className="font-semibold text-white">Team Captains ({captainIds.length}/3):</span>{' '}
                    {captainIds.length > 0
                      ? allTeamPlayers
                          .filter((p) => captainSet.has(p.id))
                          .map((p) => `${p.position} ${p.name}`)
                          .join(', ')
                      : 'None named (+2 AWR boost per captain)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyTradeBlock((v) => !v)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${
                    onlyTradeBlock
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  Trade Block ({tradeBlockIds.length})
                </button>
              </div>
            </div>
          )}

          {contractNotice && (
            <div
              className={`rounded-lg px-4 py-2.5 flex items-center justify-between gap-3 text-xs border ${
                contractNotice.accepted
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileSignature className="w-4 h-4 shrink-0" />
                <span>{contractNotice.text}</span>
              </div>
              <button
                onClick={() => setContractNotice(null)}
                className="text-slate-300 hover:text-white whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {starterNotice && (
            <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/40 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-200">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{starterNotice}</span>
              </div>
              <button
                onClick={() => setStarterNotice(null)}
                className="text-emerald-300 hover:text-white whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#131A26] border border-white/10">
              {POS_FILTERS.map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosFilter(pos)}
                  className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap ${
                    posFilter === pos ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player name..."
                className="w-full rounded-lg bg-[#131A26] border border-white/10 pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Roster Table */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0E141E] text-xs text-slate-400">
                    <th className="text-left py-3 px-4">Player</th>
                    <th className="text-left py-3 px-3">Pos</th>
                    <th className="text-right py-3 px-3">Age</th>
                    <th className="text-right py-3 px-3">OVR</th>
                    <th className="text-right py-3 px-3">SPD</th>
                    <th className="text-right py-3 px-3">Disc</th>
                    <th className="text-right py-3 px-3">Cap Hit</th>
                    <th className="text-right py-3 px-3">Yrs</th>
                    <th className="text-left py-3 px-3">Depth / Status</th>
                    {isUserTeam && <th className="text-right py-3 px-4">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {teamRoster.map((p) => {
                    const isSusp = p.suspensionWeeks > 0;
                    const isOnIR = Boolean(p.onInjuredReserve);
                    const injWeeks = p.injuryWeeks ?? 0;
                    const isInjured = injWeeks > 0 || isOnIR;
                    const irEligible = canMoveToInjuredReserve(p);
                    const irReady = canActivateFromInjuredReserve(p);
                    const isUnavailable = isPlayerUnavailable(p);
                    const isStarter = !isUnavailable && starterIdSet.has(p.id);
                    const isCaptain = captainSet.has(p.id);
                    const isOnBlock = tradeBlockSet.has(p.id);
                    return (
                      <tr
                        key={p.id}
                        className={`border-b border-white/5 transition-colors ${
                          isOnIR
                            ? 'bg-rose-950/15 hover:bg-rose-950/25'
                            : isStarter
                              ? 'bg-emerald-950/15 hover:bg-emerald-950/25'
                              : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isCaptain && (
                              <span
                                className="inline-flex items-center justify-center w-5 h-5 rounded bg-amber-500 text-slate-950 font-display font-extrabold text-[11px] shrink-0"
                                title="Team Captain (+2 AWR leadership bonus)"
                              >
                                C
                              </span>
                            )}
                            <span className="font-medium text-white">
                              #{p.jersey} {p.name}
                            </span>
                            {isStarter && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold tracking-wide">
                                <Flag className="w-2.5 h-2.5 fill-current" />
                                STARTER
                              </span>
                            )}
                            {isOnBlock && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px] font-bold tracking-wide">
                                ON BLOCK
                              </span>
                            )}
                            {isOnIR && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold tracking-wide">
                                IR
                              </span>
                            )}
                          </div>
                          {p.stats.gamesPlayed > 0 && (
                            <div className="text-[11px] text-slate-400 font-mono-tabular">
                              {p.position === 'QB'
                                ? `${p.stats.passYards} PYD · ${p.stats.passTD} TD`
                                : p.position === 'RB'
                                  ? `${p.stats.rushYards} RYD · ${p.stats.rushTD} TD`
                                  : p.position === 'WR' || p.position === 'TE'
                                    ? `${p.stats.receptions} REC · ${p.stats.recYards} YD`
                                    : `${p.stats.tackles} TKL · ${p.stats.sacks} SCK`}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-300">{p.position}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-400">{p.age}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-amber-400">{p.ovr}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-300">{p.spd}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-xs">
                          <span className={p.discipline < 80 ? 'text-amber-400' : 'text-slate-400'}>{p.discipline}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-white">
                          ${p.salary.toFixed(1)}M
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-400">{p.yearsLeft}</td>
                        <td className="py-2.5 px-3 text-xs">
                          {isSusp ? (
                            <span className="text-red-400 font-medium">
                              Suspended {p.suspensionWeeks}w · {p.suspensionReason}
                            </span>
                          ) : isOnIR ? (
                            irReady ? (
                              <span className="text-emerald-400 font-semibold">
                                IR · Healthy &amp; Eligible to Activate
                              </span>
                            ) : (
                              <span className="text-rose-300 font-medium">
                                Injured Reserve · {injWeeks > 0 ? `${injWeeks}w inj` : 'Healed'} (Min {p.irMinimumReturnWeeks ?? 0}w) · {p.injuryType}
                              </span>
                            )
                          ) : isInjured ? (
                            <span className={injWeeks >= 4 ? 'text-rose-300 font-medium' : 'text-orange-300 font-medium'}>
                              Out {injWeeks}w · {p.injuryType} ({p.injurySeverity})
                            </span>
                          ) : isStarter ? (
                            <span className="text-emerald-400 font-semibold">Starter · Active</span>
                          ) : (
                            <span className="text-slate-400">Backup · Active</span>
                          )}
                        </td>
                        {isUserTeam && (
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isSusp ? (
                                <button
                                  onClick={() => onAppealSuspension(p.id)}
                                  className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs"
                                >
                                  Appeal
                                </button>
                              ) : isOnIR ? (
                                <>
                                  {irReady && onActivateFromIR ? (
                                    <button
                                      onClick={() => onActivateFromIR(p.id)}
                                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                      title="Return healthy player from Injured Reserve to active roster"
                                    >
                                      Activate from IR
                                    </button>
                                  ) : (
                                    <span className="px-2 py-1 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-mono-tabular">
                                      IR ({Math.max(injWeeks, p.irMinimumReturnWeeks ?? 0)}w)
                                    </span>
                                  )}
                                  <button
                                    onClick={() => onCutPlayer(p.id)}
                                    className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs inline-flex items-center gap-1"
                                    title="Release player to Free Agency"
                                  >
                                    <UserMinus className="w-3 h-3" /> Cut
                                  </button>
                                </>
                              ) : isInjured ? (
                                <>
                                  {irEligible && onMoveToIR ? (
                                    <button
                                      onClick={() => onMoveToIR(p.id)}
                                      className="px-2.5 py-1 rounded bg-rose-600/30 hover:bg-rose-600/45 border border-rose-500/45 text-rose-200 text-xs font-semibold"
                                      title="Place severely injured player (4+ weeks) on Injured Reserve"
                                    >
                                      Place on IR
                                    </button>
                                  ) : (
                                    <span className="px-2 py-1 rounded bg-orange-500/15 text-orange-300 text-xs font-mono-tabular">
                                      Out {injWeeks}w
                                    </span>
                                  )}
                                  <button
                                    onClick={() => onCutPlayer(p.id)}
                                    className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs inline-flex items-center gap-1"
                                    title="Release player to Free Agency"
                                  >
                                    <UserMinus className="w-3 h-3" /> Cut
                                  </button>
                                </>
                              ) : (
                                <>
                                  {isStarter ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Starter
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => handleActivateStarter(p)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                                      title={`Activate #${p.jersey} ${p.name} as starting ${p.position}`}
                                    >
                                      <Flag className="w-3 h-3" />
                                      Set Starter
                                    </button>
                                  )}
                                  {p.salary >= 8 && (
                                    <button
                                      onClick={() => onRestructurePlayer(p.id)}
                                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                                      title="Restructure contract to create current-year cap space"
                                    >
                                      Restructure
                                    </button>
                                  )}
                                  {p.yearsLeft <= 2 && onExtendPlayer && (
                                    <button
                                      onClick={() => {
                                        setExtendModalPlayer(p);
                                        setExtendYears(3);
                                        setExtendSalary(Math.max(1.5, Number((p.askingPrice || p.salary).toFixed(1))));
                                      }}
                                      className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-semibold"
                                      title="Negotiate a multi-year NFL contract extension"
                                    >
                                      Extend
                                    </button>
                                  )}
                                  {p.yearsLeft <= 1 &&
                                    onApplyFranchiseTag &&
                                    franchiseTagUsedYear !== seasonYear && (
                                      <button
                                        onClick={() => {
                                          onApplyFranchiseTag(p.id);
                                          setContractNotice({
                                            accepted: true,
                                            text: `Applied ${seasonYear} Franchise Tag to ${p.position} ${p.name} ($${getFranchiseTagCost(p.position).toFixed(1)}M tender).`,
                                          });
                                        }}
                                        className="px-2 py-1 rounded bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-xs font-semibold"
                                        title={`Apply ${seasonYear} Franchise Tag ($${getFranchiseTagCost(p.position).toFixed(1)}M)`}
                                      >
                                        Tag ${getFranchiseTagCost(p.position).toFixed(1)}M
                                      </button>
                                    )}
                                  <button
                                    onClick={() => setSuspendModalPlayer(p)}
                                    className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs"
                                    title="Issue Team Disciplinary Suspension"
                                  >
                                    Discipline
                                  </button>
                                  {onToggleCaptain && (
                                    <button
                                      onClick={() => onToggleCaptain(p.id)}
                                      disabled={!isCaptain && captainIds.length >= 3}
                                      className={`px-2 py-1 rounded text-xs font-bold border transition-colors ${
                                        isCaptain
                                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                                          : captainIds.length >= 3
                                            ? 'bg-[#0B0F17] border-white/5 text-slate-600 cursor-not-allowed'
                                            : 'bg-[#0B0F17] border-white/15 text-slate-300 hover:border-amber-400 hover:text-amber-300'
                                      }`}
                                      title="Assign/remove Team Captain patch (up to 3 captains; +2 AWR leadership boost)"
                                    >
                                      {isCaptain ? 'C✓' : 'C'}
                                    </button>
                                  )}
                                  {onToggleTradeBlock && (
                                    <button
                                      onClick={() => onToggleTradeBlock(p.id)}
                                      className={`px-2 py-1 rounded text-xs font-semibold border transition-colors ${
                                        isOnBlock
                                          ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                                          : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                                      }`}
                                      title="Place or remove player from the NFL Trade Block"
                                    >
                                      {isOnBlock ? 'Unblock' : 'Block'}
                                    </button>
                                  )}
                                  {onShopPlayerTrade && draftPicks && (
                                    <button
                                      onClick={() => {
                                        const offers = generatePlayerShopOffers({
                                          player: p,
                                          userTeam: activeTeam,
                                          teams,
                                          allPlayers: players,
                                          draftPicks,
                                          upcomingDraftYear: seasonYear + 1,
                                        });
                                        setShopOffers(offers);
                                        setShopModalPlayer(p);
                                      }}
                                      className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs inline-flex items-center gap-1"
                                      title="Solicit instant NFL GM trade offers for this player"
                                    >
                                      <ArrowLeftRight className="w-3 h-3" /> Shop
                                    </button>
                                  )}
                                  <button
                                    onClick={() => onCutPlayer(p.id)}
                                    className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs inline-flex items-center gap-1"
                                    title="Release player to Free Agency"
                                  >
                                    <UserMinus className="w-3 h-3" /> Cut
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : viewMode === 'INJURIES' ? (
        /* LEAGUE INJURY REPORT & INJURED RESERVE (IR) */
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-orange-400" />
                <h2 className="font-display font-bold text-2xl text-white">
                  NFL Medical Wire &amp; Injured Reserve (IR)
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Injuries of 4+ weeks (Severe / Season-Ending) qualify for Injured Reserve (IR) with a mandatory 4-week minimum stay before activation.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-white/10 text-xs">
              <button
                onClick={() => setInjuryScope('ALL')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap ${
                  injuryScope === 'ALL' ? 'bg-orange-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                All League ({leagueInjured.length})
              </button>
              <button
                onClick={() => setInjuryScope('USER')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap ${
                  injuryScope === 'USER' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                My Team ({userInjuredCount})
              </button>
              <button
                onClick={() => setInjuryScope('IR')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap ${
                  injuryScope === 'IR' ? 'bg-rose-600 text-white font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                On IR ({leagueInjured.filter((p) => Boolean(p.onInjuredReserve)).length})
              </button>
            </div>
          </div>

          {filteredLeagueInjured.length === 0 ? (
            <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-8 text-center text-sm text-slate-400">
              No active injuries or IR designations match this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="text-left py-2.5">Player</th>
                    <th className="text-left py-2.5">Team</th>
                    <th className="text-left py-2.5">Pos / OVR</th>
                    <th className="text-left py-2.5">Injury &amp; Severity</th>
                    <th className="text-left py-2.5">Designation</th>
                    <th className="text-right py-2.5">Recovery</th>
                    <th className="text-right py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeagueInjured.map((p) => {
                    const team = teams.find((t) => t.id === p.teamId);
                    const isUser = p.teamId === userTeamId;
                    const irEligible = canMoveToInjuredReserve(p);
                    const irReady = canActivateFromInjuredReserve(p);
                    const injWks = p.injuryWeeks ?? 0;
                    return (
                      <tr key={p.id} className="border-b border-white/5">
                        <td className="py-3 font-medium text-white">
                          #{p.jersey} {p.name}
                        </td>
                        <td className="py-3 text-slate-300">{team ? `${team.city} ${team.name}` : 'Free Agent'}</td>
                        <td className="py-3 font-mono-tabular text-xs text-slate-400">
                          {p.position} · {p.ovr}
                        </td>
                        <td className="py-3 text-xs">
                          <span className="text-white font-medium">{p.injuryType ?? 'Football Injury'}</span>
                          <span
                            className={`ml-2 font-semibold ${
                              p.injurySeverity === 'Season-Ending' || p.injurySeverity === 'Severe'
                                ? 'text-rose-400'
                                : p.injurySeverity === 'Moderate'
                                  ? 'text-orange-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            ({p.injurySeverity ?? 'Moderate'})
                          </span>
                        </td>
                        <td className="py-3 text-xs">
                          {p.onInjuredReserve ? (
                            <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 font-semibold">
                              Injured Reserve (IR)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-200 font-medium">
                              Inactive / Out
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right font-mono-tabular text-xs">
                          {p.onInjuredReserve ? (
                            irReady ? (
                              <span className="text-emerald-400 font-semibold">Cleared</span>
                            ) : (
                              <span className="text-rose-300 font-semibold">
                                {injWks}w inj · {p.irMinimumReturnWeeks ?? 0}w IR min
                              </span>
                            )
                          ) : (
                            <span className="text-amber-400 font-semibold">{injWks} Weeks</span>
                          )}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          {isUser ? (
                            irReady && onActivateFromIR ? (
                              <button
                                onClick={() => onActivateFromIR(p.id)}
                                className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                              >
                                Activate from IR
                              </button>
                            ) : irEligible && onMoveToIR ? (
                              <button
                                onClick={() => onMoveToIR(p.id)}
                                className="px-3 py-1 rounded bg-rose-600/30 hover:bg-rose-600/45 border border-rose-500/45 text-rose-200 text-xs font-semibold"
                              >
                                Place on IR
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {p.onInjuredReserve ? 'Recovering on IR' : 'Day-to-Day / Week-to-Week'}
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-slate-500">
                              {p.onInjuredReserve ? 'Club IR List' : 'Medical Out'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* LEAGUE SUSPENSIONS WIRE */
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-400" />
            <h2 className="font-display font-bold text-2xl text-white">
              NFL Conduct, Drug &amp; Integrity Suspension Wire
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Players suspended for PED/drug policy, substance abuse, or off-field conduct violations are barred from live game snaps until reinstated.
          </p>

          {leagueSuspended.length === 0 ? (
            <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-8 text-center text-sm text-slate-400">
              No active league suspensions this week. Advance weeks in the season to monitor league conduct developments, or issue team discipline from your roster.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="text-left py-2.5">Player</th>
                    <th className="text-left py-2.5">Team</th>
                    <th className="text-left py-2.5">Pos / OVR</th>
                    <th className="text-left py-2.5">Violation</th>
                    <th className="text-right py-2.5">Remaining</th>
                    <th className="text-right py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leagueSuspended.map((p) => {
                    const team = teams.find((t) => t.id === p.teamId);
                    return (
                      <tr key={p.id} className="border-b border-white/5">
                        <td className="py-3 font-medium text-white">{p.name}</td>
                        <td className="py-3 text-slate-300">{team ? `${team.city} ${team.name}` : 'Free Agent'}</td>
                        <td className="py-3 font-mono-tabular text-xs text-slate-400">
                          {p.position} · {p.ovr}
                        </td>
                        <td className="py-3 text-red-300 text-xs">{p.suspensionReason}</td>
                        <td className="py-3 text-right font-mono-tabular text-amber-400 font-semibold">
                          {p.suspensionWeeks} Weeks
                        </td>
                        <td className="py-3 text-right">
                          {p.teamId === userTeamId ? (
                            <button
                              onClick={() => onAppealSuspension(p.id)}
                              className="px-3 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs"
                            >
                              File Appeal
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">League Enforced</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TEAM DISCIPLINE / SUSPENSION MODAL */}
      {suspendModalPlayer && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-display font-bold text-xl text-white">
                Disciplinary Action: {suspendModalPlayer.name}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Suspend this player for drug/substance violations or off-field conduct. Suspended players cannot take the field during live games.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Violation Category</label>
                <select
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value as SuspensionReason)}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                >
                  <option value="Team Conduct Violation">Team Conduct Violation</option>
                  <option value="PED / Drug Policy Violation">PED / Drug Policy Violation</option>
                  <option value="Substance Abuse Policy">Substance Abuse Policy</option>
                  <option value="Personal Conduct / Off-Field Incident">Personal Conduct / Off-Field Incident</option>
                  <option value="League Integrity / Gambling Policy">League Integrity / Gambling Policy</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Suspension Length: <span className="font-mono-tabular text-amber-400">{suspendWeeks} Weeks</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={suspendWeeks}
                  onChange={(e) => setSuspendWeeks(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSuspendModalPlayer(null)}
                className="px-4 py-2 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onSuspendPlayer(suspendModalPlayer.id, suspendWeeks, suspendReason);
                  setSuspendModalPlayer(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
              >
                Issue Suspension
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NFL CONTRACT EXTENSION NEGOTIATOR MODAL */}
      {extendModalPlayer && onExtendPlayer && (() => {
        const minOffer = Math.max(1.0, Number(((extendModalPlayer.askingPrice || extendModalPlayer.salary) * 0.75).toFixed(1)));
        const maxOffer = Math.max(minOffer + 4, Number(((extendModalPlayer.askingPrice || extendModalPlayer.salary) * 1.5).toFixed(1)));
        const signChance = calculateExtensionChance(extendModalPlayer, extendYears, extendSalary, activeTeam.wins);
        const capDelta = Number((extendSalary - extendModalPlayer.salary).toFixed(1));
        return (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-4">
              <div className="flex items-center gap-2 text-sky-400">
                <FileSignature className="w-5 h-5" />
                <h3 className="font-display font-bold text-xl text-white">
                  Contract Extension: {extendModalPlayer.name}
                </h3>
              </div>
              <div className="text-xs text-slate-300">
                {extendModalPlayer.position} · Age {extendModalPlayer.age} · {extendModalPlayer.ovr} OVR · Current ${extendModalPlayer.salary.toFixed(1)}M / yr ({extendModalPlayer.yearsLeft}y left)
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Extension Length</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[2, 3, 4].map((yrs) => (
                      <button
                        key={yrs}
                        type="button"
                        onClick={() => setExtendYears(yrs)}
                        className={`py-2 rounded-lg border text-xs font-semibold ${
                          extendYears === yrs
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        +{yrs} Years
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Annual Salary Offer</span>
                    <span className="font-mono-tabular font-bold text-emerald-400">${extendSalary.toFixed(1)}M / yr</span>
                  </div>
                  <input
                    type="range"
                    min={minOffer}
                    max={maxOffer}
                    step={0.5}
                    value={extendSalary}
                    onChange={(e) => setExtendSalary(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 mt-1 font-mono-tabular">
                    <span>Market Ask: ${(extendModalPlayer.askingPrice || extendModalPlayer.salary).toFixed(1)}M</span>
                    <span>
                      Cap Impact: {capDelta >= 0 ? `+$${capDelta.toFixed(1)}M` : `-$${Math.abs(capDelta).toFixed(1)}M`}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Player Acceptance Probability</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      signChance >= 75 ? 'text-emerald-400' : signChance >= 50 ? 'text-amber-400' : 'text-red-400'
                    }`}
                  >
                    {signChance}%
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setExtendModalPlayer(null)}
                  className="px-4 py-2 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const res = onExtendPlayer(extendModalPlayer.id, extendYears, extendSalary);
                    setContractNotice({ accepted: res.accepted, text: res.message });
                    setExtendModalPlayer(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Offer {extendYears}-Yr / ${(extendYears * extendSalary).toFixed(1)}M Extension
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* NFL TRADE BLOCK / SHOP PLAYER OFFERS MODAL */}
      {shopModalPlayer && onShopPlayerTrade && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <ArrowLeftRight className="w-5 h-5" />
                <h3 className="font-display font-bold text-xl text-white">
                  Shop {shopModalPlayer.position} {shopModalPlayer.name} ({shopModalPlayer.ovr} OVR)
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-slate-400">
                ${shopModalPlayer.salary.toFixed(1)}M · {shopModalPlayer.yearsLeft}y left
              </span>
            </div>

            {shopOffers.length === 0 ? (
              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-5 text-center text-xs text-slate-400">
                No rival NFL front offices currently have sufficient cap space or positional need to bid on this contract.
              </div>
            ) : (
              <div className="space-y-2.5">
                {shopOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-white">
                          {offer.partnerTeam.city} {offer.partnerTeam.name} ({offer.partnerTeam.wins}-{offer.partnerTeam.losses})
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="font-mono-tabular text-amber-400">
                          {offer.fairnessPct}% Value
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-emerald-300">
                        Offering: {offer.summaryLabel}
                      </div>
                      <div className="text-[11px] text-slate-400">{offer.pitch}</div>
                    </div>
                    <button
                      onClick={() => {
                        onShopPlayerTrade({
                          partnerTeamId: offer.partnerTeam.id,
                          userPlayerIds: [shopModalPlayer.id],
                          partnerPlayerIds: offer.partnerPlayerIds,
                          userPickIds: [],
                          partnerPickIds: offer.partnerPickIds,
                        });
                        setContractNotice({
                          accepted: true,
                          text: `Trade Accepted! Sent ${shopModalPlayer.name} to ${offer.partnerTeam.abbr} for ${offer.summaryLabel}.`,
                        });
                        setShopModalPlayer(null);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0"
                    >
                      Accept Deal
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                onClick={() => setShopModalPlayer(null)}
                className="px-4 py-2 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
              >
                Close Trade Block
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
