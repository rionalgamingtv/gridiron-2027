import React, { useMemo, useState } from 'react';
import { Award, Clock, Search, ShieldCheck, Trophy } from 'lucide-react';
import { Position, RetiredPlayer } from '../types/nfl';

interface HallOfFameViewProps {
  retiredPlayers: RetiredPlayer[];
  currentSeasonYear: number;
  onElectToHallOfFame: (playerId: string) => void;
}

type HofTab = 'ENSHRINED' | 'BALLOT' | 'WAITING';

function formatCareerHeadline(r: RetiredPlayer): string {
  const c = r.careerStats;
  if (r.position === 'QB') {
    return `${c.passYards.toLocaleString()} PASS YDS · ${c.passTD} PASS TD · ${c.interceptions} INT`;
  }
  if (r.position === 'RB') {
    return `${c.rushYards.toLocaleString()} RUSH YDS · ${c.rushTD} RUSH TD · ${c.recYards.toLocaleString()} REC YDS`;
  }
  if (r.position === 'WR' || r.position === 'TE') {
    return `${c.receptions.toLocaleString()} REC · ${c.recYards.toLocaleString()} REC YDS · ${c.recTD} TD`;
  }
  if (r.position === 'K' || r.position === 'P') {
    return `${c.fgMade} / ${c.fgAtt} FG MADE`;
  }
  return `${c.tackles.toLocaleString()} TKL · ${c.sacks} SCK · ${c.defInt} INT`;
}

export const HallOfFameView: React.FC<HallOfFameViewProps> = ({
  retiredPlayers,
  currentSeasonYear,
  onElectToHallOfFame,
}) => {
  const [tab, setTab] = useState<HofTab>('ENSHRINED');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');

  const enshrined = useMemo(
    () =>
      retiredPlayers
        .filter((r) => r.isHallOfFamer)
        .sort((a, b) => (b.hofInductedYear ?? 0) - (a.hofInductedYear ?? 0) || b.hofScore - a.hofScore),
    [retiredPlayers]
  );

  const eligibleBallot = useMemo(
    () =>
      retiredPlayers
        .filter((r) => !r.isHallOfFamer && currentSeasonYear >= r.eligibleSeasonYear)
        .sort((a, b) => b.hofScore - a.hofScore),
    [retiredPlayers, currentSeasonYear]
  );

  const waitingList = useMemo(
    () =>
      retiredPlayers
        .filter((r) => !r.isHallOfFamer && currentSeasonYear < r.eligibleSeasonYear)
        .sort((a, b) => a.eligibleSeasonYear - b.eligibleSeasonYear || b.hofScore - a.hofScore),
    [retiredPlayers, currentSeasonYear]
  );

  const activeList = useMemo(() => {
    const source = tab === 'ENSHRINED' ? enshrined : tab === 'BALLOT' ? eligibleBallot : waitingList;
    const q = search.trim().toLowerCase();
    return source.filter((r) => {
      if (posFilter !== 'ALL' && r.position !== posFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.lastTeamAbbr.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tab, enshrined, eligibleBallot, waitingList, search, posFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            Pro Football Hall of Fame
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Canton enshrinement requires a mandatory 5-year waiting period after retirement (Eligible Year = Retired Year + 5).
          </p>
        </div>

        <div className="rounded-xl bg-[#131A26] border border-white/10 px-5 py-3 flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Gold Jackets</div>
            <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums">
              {enshrined.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">5-Yr Eligible Ballot</div>
            <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
              {eligibleBallot.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">5-Yr Waiting List</div>
            <div className="font-display font-extrabold text-2xl text-white tabular-nums">
              {waitingList.length}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10">
          {(
            [
              ['ENSHRINED', `Hall of Fame Class (${enshrined.length})`],
              ['BALLOT', `Eligible Ballot · 5+ Yrs Retired (${eligibleBallot.length})`],
              ['WAITING', `5-Year Waiting List (${waitingList.length})`],
            ] as [HofTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value as 'ALL' | Position)}
            className="rounded-lg bg-[#131A26] border border-white/10 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
          >
            {(['ALL', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'] as const).map((pos) => (
              <option key={pos} value={pos}>
                {pos === 'ALL' ? 'All Positions' : pos}
              </option>
            ))}
          </select>

          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player or team..."
              className="w-full rounded-lg bg-[#131A26] border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {activeList.length === 0 ? (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-10 text-center space-y-2">
          <Award className="w-8 h-8 text-amber-400 mx-auto" />
          <div className="font-display font-bold text-xl text-white">
            {tab === 'ENSHRINED'
              ? 'No Hall of Fame Inductees Yet'
              : tab === 'BALLOT'
                ? 'No Retired Legends Have Reached 5 Years Yet'
                : 'No Players Currently in the 5-Year Waiting Period'}
          </div>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            {tab === 'ENSHRINED'
              ? 'Complete seasons to accumulate player career stats and retirements. Five years after a player retires, they become eligible for Canton election.'
              : tab === 'BALLOT'
                ? `Retired players must wait 5 full seasons after retirement before appearing on the ${currentSeasonYear} Hall of Fame ballot.`
                : 'Players who retire during each Post-Super Bowl Offseason enter the 5-year waiting list here.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#131A26] border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#0E141E] text-xs text-slate-400">
                  <th className="text-left py-3 px-4">Player</th>
                  <th className="text-left py-3 px-3">Pos</th>
                  <th className="text-left py-3 px-3">Last Team</th>
                  <th className="text-right py-3 px-3">Peak OVR</th>
                  <th className="text-right py-3 px-3">Seasons</th>
                  <th className="text-right py-3 px-3">Pro Bowls</th>
                  <th className="text-right py-3 px-3">Rings</th>
                  <th className="text-left py-3 px-3">Career Production</th>
                  <th className="text-right py-3 px-3">HOF Score</th>
                  <th className="text-right py-3 px-4">Canton Status</th>
                </tr>
              </thead>
              <tbody>
                {activeList.map((r) => {
                  const yearsLeft = Math.max(0, r.eligibleSeasonYear - currentSeasonYear);
                  const pbCount = r.careerStats.proBowls ?? 0;
                  return (
                    <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white flex items-center gap-2">
                          <span>{r.name}</span>
                          {r.isHallOfFamer && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                              <Trophy className="w-2.5 h-2.5" /> HOF {r.hofInductedYear}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Retired {r.retiredSeasonYear} (Age {r.retiredAge}) · Eligible {r.eligibleSeasonYear}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-xs text-slate-300">{r.position}</td>
                      <td className="py-3 px-3 font-mono-tabular text-xs text-slate-300">{r.lastTeamAbbr}</td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-bold text-amber-400">{r.peakOvr}</td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs text-slate-300">
                        {r.careerStats.seasonsPlayed}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs text-sky-300">
                        {pbCount > 0 ? `${pbCount}×` : '0'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs text-white">
                        {r.careerStats.rings > 0 ? `${r.careerStats.rings} SB` : '0'}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono-tabular text-slate-300">
                        {formatCareerHeadline(r)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-white">
                        {r.hofScore}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {r.isHallOfFamer ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                            <ShieldCheck className="w-3.5 h-3.5" /> Enshrined ({r.hofInductedYear})
                          </span>
                        ) : yearsLeft === 0 ? (
                          <button
                            onClick={() => onElectToHallOfFame(r.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                          >
                            Elect to Hall of Fame
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-mono-tabular">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            Wait {yearsLeft} yr{yearsLeft === 1 ? '' : 's'} ({r.eligibleSeasonYear})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
