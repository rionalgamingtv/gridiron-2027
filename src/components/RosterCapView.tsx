import React, { useMemo, useState } from 'react';
import { AlertTriangle, Search, ShieldAlert, UserMinus } from 'lucide-react';
import { SALARY_CAP_2026 } from '../data/nfl2026Teams';
import { Player, Position, SuspensionReason, Team } from '../types/nfl';
import { calculateTeamPayroll } from '../utils/franchiseEngine';

interface RosterCapViewProps {
  teams: Team[];
  players: Player[];
  userTeamId: string;
  onCutPlayer: (playerId: string) => void;
  onRestructurePlayer: (playerId: string) => void;
  onSuspendPlayer: (playerId: string, weeks: number, reason: SuspensionReason) => void;
  onAppealSuspension: (playerId: string) => void;
}

const POS_FILTERS: ('ALL' | Position)[] = ['ALL', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];

export const RosterCapView: React.FC<RosterCapViewProps> = ({
  teams,
  players,
  userTeamId,
  onCutPlayer,
  onRestructurePlayer,
  onSuspendPlayer,
  onAppealSuspension,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(userTeamId);
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'TEAM' | 'SUSPENSIONS'>('TEAM');
  const [suspendModalPlayer, setSuspendModalPlayer] = useState<Player | null>(null);
  const [suspendReason, setSuspendReason] = useState<SuspensionReason>('Team Conduct Violation');
  const [suspendWeeks, setSuspendWeeks] = useState<number>(2);

  const activeTeam = teams.find((t) => t.id === selectedTeamId) ?? teams[0];
  const isUserTeam = activeTeam.id === userTeamId;
  const payroll = useMemo(() => calculateTeamPayroll(activeTeam, players), [activeTeam, players]);

  const teamRoster = useMemo(() => {
    return players
      .filter((p) => p.teamId === activeTeam.id)
      .filter((p) => posFilter === 'ALL' || p.position === posFilter)
      .filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => b.ovr - a.ovr);
  }, [players, activeTeam.id, posFilter, search]);

  const leagueSuspended = useMemo(() => {
    return players
      .filter((p) => p.suspensionWeeks > 0)
      .sort((a, b) => b.suspensionWeeks - a.suspensionWeeks);
  }, [players]);

  const capPercent = Math.min(100, Math.round((payroll.totalCapUsed / SALARY_CAP_2026) * 100));

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            2026–2027 Roster &amp; Salary Cap
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Inspect active depth charts, manage the ${SALARY_CAP_2026.toFixed(1)}M NFL salary cap, and monitor league discipline.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#131A26] border border-white/10 text-xs">
            <button
              onClick={() => setViewMode('TEAM')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                viewMode === 'TEAM' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Team Roster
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

      {viewMode === 'TEAM' ? (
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
                  onChange={(e) => setSelectedTeamId(e.target.value)}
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
                    <div className="text-slate-400">Starters</div>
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
                    <th className="text-left py-3 px-3">Status</th>
                    {isUserTeam && <th className="text-right py-3 px-4">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {teamRoster.map((p) => {
                    const isSusp = p.suspensionWeeks > 0;
                    return (
                      <tr
                        key={p.id}
                        className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-white">
                            #{p.jersey} {p.name}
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
                          ) : (
                            <span className="text-emerald-400">Active</span>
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
                              ) : (
                                <>
                                  {p.salary >= 8 && (
                                    <button
                                      onClick={() => onRestructurePlayer(p.id)}
                                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                                      title="Restructure contract to create current-year cap space"
                                    >
                                      Restructure
                                    </button>
                                  )}
                                  <button
                                    onClick={() => setSuspendModalPlayer(p)}
                                    className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs"
                                    title="Issue Team Disciplinary Suspension"
                                  >
                                    Discipline
                                  </button>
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
    </div>
  );
};
