import React, { useState } from 'react';
import { Player, Team, RetiredPlayer, SeasonAwardsRecord } from '../types/nfl';
import { Award, Trophy, Shield, Zap, TrendingUp, Flag } from 'lucide-react';

interface RecordsViewProps {
  teams: Team[];
  players: Player[];
  retiredPlayers: RetiredPlayer[];
  currentSeasonYear: number;
  seasonAwards: SeasonAwardsRecord[];
}

type RecordCategory =
  | 'QB_YARDS'
  | 'QB_TDS'
  | 'QB_COMPLETIONS'
  | 'RUSH_TDS'
  | 'FG_MADE'
  | 'COACH_WINS'
  | 'SEASON_AWARDS';

export const RecordsView: React.FC<RecordsViewProps> = ({
  teams,
  players,
  retiredPlayers,
  currentSeasonYear,
  seasonAwards,
}) => {
  const [activeCategory, setActiveCategory] = useState<RecordCategory>('QB_YARDS');
  const [timeframe, setTimeframe] = useState<'CAREER' | 'SEASON'>('CAREER');
  const [selectedAwardYear, setSelectedAwardYear] = useState<number>(
    seasonAwards[0]?.seasonYear ?? currentSeasonYear
  );

  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));

  // Gather all players (active + free agents + retired)
  const allPlayersList: {
    id: string;
    name: string;
    position: string;
    teamAbbr: string;
    seasonPassYds: number;
    seasonPassTD: number;
    seasonCompletions: number;
    seasonAttempts: number;
    seasonRushTD: number;
    seasonRushYds: number;
    seasonFgMade: number;
    seasonFgAtt: number;
    careerPassYds: number;
    careerPassTD: number;
    careerCompletions: number;
    careerAttempts: number;
    careerRushTD: number;
    careerRushYds: number;
    careerFgMade: number;
    careerFgAtt: number;
    isRetired: boolean;
  }[] = [];

  players.forEach((p) => {
    const tAbbr = p.teamId ? teamMap.get(p.teamId)?.abbr ?? 'FA' : 'FA';
    const c = p.careerStats;
    const s = p.stats;
    allPlayersList.push({
      id: p.id,
      name: p.name,
      position: p.position,
      teamAbbr: tAbbr,
      seasonPassYds: s.passYards,
      seasonPassTD: s.passTD,
      seasonCompletions: s.completions,
      seasonAttempts: s.attempts,
      seasonRushTD: s.rushTD,
      seasonRushYds: s.rushYards,
      seasonFgMade: s.fgMade,
      seasonFgAtt: s.fgAtt,
      careerPassYds: (c?.passYards ?? 0) + s.passYards,
      careerPassTD: (c?.passTD ?? 0) + s.passTD,
      careerCompletions: (c?.completions ?? 0) + s.completions,
      careerAttempts: (c?.attempts ?? 0) + s.attempts,
      careerRushTD: (c?.rushTD ?? 0) + s.rushTD,
      careerRushYds: (c?.rushYards ?? 0) + s.rushYards,
      careerFgMade: (c?.fgMade ?? 0) + s.fgMade,
      careerFgAtt: (c?.fgAtt ?? 0) + s.fgAtt,
      isRetired: false,
    });
  });

  retiredPlayers.forEach((rp) => {
    const c = rp.careerStats;
    allPlayersList.push({
      id: rp.id,
      name: rp.name,
      position: rp.position,
      teamAbbr: rp.lastTeamAbbr || 'RET',
      seasonPassYds: 0,
      seasonPassTD: 0,
      seasonCompletions: 0,
      seasonAttempts: 0,
      seasonRushTD: 0,
      seasonRushYds: 0,
      seasonFgMade: 0,
      seasonFgAtt: 0,
      careerPassYds: c.passYards,
      careerPassTD: c.passTD,
      careerCompletions: c.completions ?? Math.round(c.passYards / 11.2),
      careerAttempts: c.attempts ?? Math.round((c.completions ?? Math.round(c.passYards / 11.2)) * 1.55),
      careerRushTD: c.rushTD,
      careerRushYds: c.rushYards,
      careerFgMade: c.fgMade,
      careerFgAtt: c.fgAtt,
      isRetired: true,
    });
  });

  // Gather coaches for coach wins
  const coachesList: {
    name: string;
    teamAbbr: string;
    teamName: string;
    careerWins: number;
    careerLosses: number;
    seasonWins: number;
    seasonLosses: number;
  }[] = [];

  teams.forEach((t) => {
    const hc = t.coaches.hc;
    const cWins = hc.careerWins ?? 0;
    const cLosses = hc.careerLosses ?? 0;
    coachesList.push({
      name: hc.name,
      teamAbbr: t.abbr,
      teamName: `${t.city} ${t.name}`,
      careerWins: cWins + t.wins,
      careerLosses: cLosses + t.losses,
      seasonWins: t.wins,
      seasonLosses: t.losses,
    });
  });

  // Filter and sort based on active category & timeframe
  let displayRows: {
    rank: number;
    name: string;
    posOrTeam: string;
    teamAbbr: string;
    primaryVal: number;
    secondaryVal: string;
    badge?: string;
  }[] = [];

  if (activeCategory === 'COACH_WINS') {
    const sortedCoaches = [...coachesList].sort((a, b) =>
      timeframe === 'CAREER' ? b.careerWins - a.careerWins : b.seasonWins - a.seasonWins
    );
    displayRows = sortedCoaches.map((c, idx) => ({
      rank: idx + 1,
      name: c.name,
      posOrTeam: c.teamName,
      teamAbbr: c.teamAbbr,
      primaryVal: timeframe === 'CAREER' ? c.careerWins : c.seasonWins,
      secondaryVal:
        timeframe === 'CAREER'
          ? `Record: ${c.careerWins}-${c.careerLosses}`
          : `Record: ${c.seasonWins}-${c.seasonLosses}`,
    }));
  } else {
    let filtered = allPlayersList;
    if (activeCategory.startsWith('QB_')) {
      filtered = allPlayersList.filter((p) => p.position === 'QB' || p.careerPassYds > 500 || p.seasonPassYds > 200);
    } else if (activeCategory === 'RUSH_TDS') {
      filtered = allPlayersList.filter((p) => p.position === 'RB' || p.position === 'QB' || p.careerRushTD > 2 || p.seasonRushTD > 0);
    } else if (activeCategory === 'FG_MADE') {
      filtered = allPlayersList.filter((p) => p.position === 'K' || p.careerFgMade > 0 || p.seasonFgMade > 0);
    }

    const sorted = [...filtered].sort((a, b) => {
      if (activeCategory === 'QB_YARDS') {
        return timeframe === 'CAREER' ? b.careerPassYds - a.careerPassYds : b.seasonPassYds - a.seasonPassYds;
      }
      if (activeCategory === 'QB_TDS') {
        return timeframe === 'CAREER' ? b.careerPassTD - a.careerPassTD : b.seasonPassTD - a.seasonPassTD;
      }
      if (activeCategory === 'QB_COMPLETIONS') {
        return timeframe === 'CAREER' ? b.careerCompletions - a.careerCompletions : b.seasonCompletions - a.seasonCompletions;
      }
      if (activeCategory === 'RUSH_TDS') {
        return timeframe === 'CAREER' ? b.careerRushTD - a.careerRushTD : b.seasonRushTD - a.seasonRushTD;
      }
      if (activeCategory === 'FG_MADE') {
        return timeframe === 'CAREER' ? b.careerFgMade - a.careerFgMade : b.seasonFgMade - a.seasonFgMade;
      }
      return 0;
    });

    displayRows = sorted.slice(0, 25).map((p, idx) => {
      let val = 0;
      let sec = '';
      if (activeCategory === 'QB_YARDS') {
        val = timeframe === 'CAREER' ? p.careerPassYds : p.seasonPassYds;
        const att = timeframe === 'CAREER' ? p.careerAttempts : p.seasonAttempts;
        const comp = timeframe === 'CAREER' ? p.careerCompletions : p.seasonCompletions;
        const td = timeframe === 'CAREER' ? p.careerPassTD : p.seasonPassTD;
        sec = `${comp}/${att} Comp · ${td} Pass TDs`;
      } else if (activeCategory === 'QB_TDS') {
        val = timeframe === 'CAREER' ? p.careerPassTD : p.seasonPassTD;
        const yds = timeframe === 'CAREER' ? p.careerPassYds : p.seasonPassYds;
        sec = `${yds.toLocaleString()} Pass Yds`;
      } else if (activeCategory === 'QB_COMPLETIONS') {
        val = timeframe === 'CAREER' ? p.careerCompletions : p.seasonCompletions;
        const att = timeframe === 'CAREER' ? p.careerAttempts : p.seasonAttempts;
        const pct = att > 0 ? Math.round((val / att) * 100) : 0;
        sec = `${pct}% Comp (${val}/${att})`;
      } else if (activeCategory === 'RUSH_TDS') {
        val = timeframe === 'CAREER' ? p.careerRushTD : p.seasonRushTD;
        const yds = timeframe === 'CAREER' ? p.careerRushYds : p.seasonRushYds;
        sec = `${yds.toLocaleString()} Rush Yds`;
      } else if (activeCategory === 'FG_MADE') {
        val = timeframe === 'CAREER' ? p.careerFgMade : p.seasonFgMade;
        const att = timeframe === 'CAREER' ? p.careerFgAtt : p.seasonFgAtt;
        const pct = att > 0 ? Math.round((val / att) * 100) : 0;
        sec = `${pct}% FG (${val}/${att})`;
      }

      return {
        rank: idx + 1,
        name: p.name,
        posOrTeam: p.position,
        teamAbbr: p.teamAbbr,
        primaryVal: val,
        secondaryVal: sec,
        badge: p.isRetired ? 'Retired' : undefined,
      };
    });
  }

  const categoryLabels: Record<RecordCategory, { title: string; subtitle: string; icon: React.ReactNode }> = {
    QB_YARDS: {
      title: 'Passing Yards',
      subtitle: 'Most passing yards by a quarterback in franchise history',
      icon: <TrendingUp className="w-5 h-5 text-amber-400" />,
    },
    QB_TDS: {
      title: 'Quarterback Touchdowns',
      subtitle: 'Most passing touchdowns thrown by a quarterback',
      icon: <Trophy className="w-5 h-5 text-amber-400" />,
    },
    QB_COMPLETIONS: {
      title: 'Pass Completions',
      subtitle: 'Most completed passes by a quarterback',
      icon: <Zap className="w-5 h-5 text-amber-400" />,
    },
    RUSH_TDS: {
      title: 'Rushing Touchdowns',
      subtitle: 'Most rushing touchdowns scored by running backs and ball carriers',
      icon: <Award className="w-5 h-5 text-amber-400" />,
    },
    FG_MADE: {
      title: 'Field Goals Made',
      subtitle: 'Most successful field goals kicked across seasons',
      icon: <Shield className="w-5 h-5 text-amber-400" />,
    },
    COACH_WINS: {
      title: 'Head Coach Wins',
      subtitle: 'Most victories accumulated by NFL head coaches',
      icon: <Flag className="w-5 h-5 text-amber-400" />,
    },
    SEASON_AWARDS: {
      title: 'Season-End Awards',
      subtitle: 'Annual MVP, Coach of the Year, Rookie of the Year, OROY, DROY & Comeback Player of the Year',
      icon: <Award className="w-5 h-5 text-amber-400" />,
    },
  };

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-6 text-slate-100">
      {/* Top Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#131A26] border border-white/10 rounded-2xl p-6 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold tracking-wider uppercase">
            <Trophy className="w-4 h-4" /> NFL Hall of Records &amp; Historical Leaders
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-1">
            League Record Book
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Tracking all-time career and single-season records across active rosters, free agents, and retired legends through the {currentSeasonYear} season.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[#0B0F17] p-1.5 rounded-xl border border-white/10 shrink-0">
          <button
            onClick={() => setTimeframe('CAREER')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              timeframe === 'CAREER'
                ? 'bg-amber-500 text-slate-950 shadow-lg'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All-Time Career Records
          </button>
          <button
            onClick={() => setTimeframe('SEASON')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              timeframe === 'SEASON'
                ? 'bg-amber-500 text-slate-950 shadow-lg'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Single-Season Records
          </button>
        </div>
      </div>

      {/* Category Pills Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {(
          [
            ['QB_YARDS', 'Passing Yards'],
            ['QB_TDS', 'Passing TDs'],
            ['QB_COMPLETIONS', 'Completions'],
            ['RUSH_TDS', 'Rushing TDs'],
            ['FG_MADE', 'Field Goals Made'],
            ['COACH_WINS', 'Coach Wins'],
            ['SEASON_AWARDS', `Season Awards (${seasonAwards.length})`],
          ] as [RecordCategory, string][]
        ).map(([cat, label]) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-2.5 rounded-xl font-semibold text-xs transition-all whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activeCategory === cat
                ? 'bg-amber-500 text-slate-950 font-bold shadow-lg shadow-amber-500/20'
                : 'bg-[#131A26] border border-white/10 text-slate-300 hover:bg-[#1C2636] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeCategory === 'SEASON_AWARDS' ? (
        <div className="space-y-5">
          <div className="bg-[#131A26] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <Award className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-white">
                  Annual NFL Season Awards Ledger
                </h2>
                <p className="text-xs text-slate-400">
                  Official MVP, Coach of the Year, OPOY, DPOY, Rookie of the Year, Offensive/Defensive Rookie of the Year &amp; Comeback Player of the Year winners and progression rewards.
                </p>
              </div>
            </div>
            {seasonAwards.length > 0 && (
              <select
                value={
                  seasonAwards.find((r) => r.seasonYear === selectedAwardYear)?.seasonYear ??
                  seasonAwards[0].seasonYear
                }
                onChange={(e) => setSelectedAwardYear(Number(e.target.value))}
                className="rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-xs text-white font-mono"
              >
                {seasonAwards.map((rec) => (
                  <option key={rec.seasonYear} value={rec.seasonYear}>
                    {rec.seasonYear} Season Awards
                  </option>
                ))}
              </select>
            )}
          </div>

          {seasonAwards.length === 0 ? (
            <div className="bg-[#131A26] border border-white/10 rounded-2xl p-10 text-center space-y-2">
              <Award className="w-8 h-8 text-amber-400 mx-auto" />
              <div className="font-display font-bold text-xl text-white">
                {currentSeasonYear} Season Awards Announced After Week 18
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Complete the 18-week regular season to crown MVP, Coach of the Year, OPOY, DPOY, Rookie of the Year, Offensive &amp; Defensive Rookie of the Year, and Comeback Player of the Year. Check Standings &amp; Playoffs → Season Awards for live mid-season leaders.
              </p>
            </div>
          ) : (() => {
            const rec =
              seasonAwards.find((r) => r.seasonYear === selectedAwardYear) ?? seasonAwards[0];
            return (
              <div className="bg-[#131A26] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0B0F17]/80 border-b border-white/10 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Award</th>
                      <th className="py-3.5 px-4">Winner</th>
                      <th className="py-3.5 px-4">Club / Role</th>
                      <th className="py-3.5 px-4">Season Stat Line</th>
                      <th className="py-3.5 px-6 text-right">Season-End Reward</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-sm">
                    {rec.awards.map((item) => (
                      <tr key={item.award} className="hover:bg-white/5">
                        <td className="py-3.5 px-4">
                          <div className="font-mono text-xs font-bold text-amber-400">
                            {item.shortLabel}
                          </div>
                          <div className="text-xs text-slate-400">{item.title}</div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-white">
                          {item.recipientName}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-xs text-amber-300 font-bold mr-2">
                            {item.teamAbbr}
                          </span>
                          <span className="text-xs text-slate-300">{item.roleOrPos}</span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                          {item.statSummary}
                        </td>
                        <td className="py-3.5 px-6 text-right font-mono text-xs text-emerald-400 font-semibold">
                          {item.rewardSummary}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      ) : (
        <>

      {/* Active Category Header Card */}
      <div className="bg-[#131A26] border border-white/10 rounded-xl p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
            {categoryLabels[activeCategory].icon}
          </div>
          <div>
            <h2 className="font-display font-bold text-lg text-white">
              {timeframe === 'CAREER' ? 'All-Time Career' : 'Single-Season'} — {categoryLabels[activeCategory].title}
            </h2>
            <p className="text-xs text-slate-400">{categoryLabels[activeCategory].subtitle}</p>
          </div>
        </div>
        <div className="text-right hidden sm:block">
          <div className="text-xs text-slate-400 font-medium">Record Book Standard</div>
          <div className="text-xs font-mono font-bold text-amber-400">
            {displayRows[0] ? `${displayRows[0].name} (${displayRows[0].primaryVal.toLocaleString()})` : 'No Records Set'}
          </div>
        </div>
      </div>

      {/* Records Leaderboard Table */}
      <div className="bg-[#131A26] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B0F17]/80 border-b border-white/10 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-4 text-center w-16">Rank</th>
                <th className="py-3.5 px-4">Player / Head Coach</th>
                <th className="py-3.5 px-4">Position / Club</th>
                <th className="py-3.5 px-4 text-right">
                  {timeframe === 'CAREER' ? 'Career Total' : 'Season Total'}
                </th>
                <th className="py-3.5 px-6 text-right">Stat Breakdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {displayRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 text-sm">
                    No qualifying record data available yet for this category. Play or simulate games to set franchise records!
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => (
                  <tr
                    key={`${row.rank}-${row.name}`}
                    className={`transition-colors hover:bg-white/5 ${
                      row.rank === 1 ? 'bg-amber-500/10 font-bold text-white' : 'text-slate-200'
                    }`}
                  >
                    <td className="py-3.5 px-4 text-center">
                      {row.rank === 1 ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-500 text-slate-950 font-black text-xs shadow-md">
                          1
                        </span>
                      ) : row.rank === 2 ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-300 text-slate-950 font-bold text-xs">
                          2
                        </span>
                      ) : row.rank === 3 ? (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-700/60 text-white font-bold text-xs">
                          3
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono text-xs">{row.rank}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{row.name}</span>
                        {row.badge && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/10 text-slate-300">
                            {row.badge}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-xs text-amber-300 font-bold">
                          {row.teamAbbr}
                        </span>
                        <span className="text-xs text-slate-400">{row.posOrTeam}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-amber-400 text-base">
                      {row.primaryVal.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono text-xs text-slate-400">
                      {row.secondaryVal}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
