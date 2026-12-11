import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronRight, Search, Trophy } from 'lucide-react';
import { LiveGameBoxEntry, Player, ScheduledGame, Team } from '../types/nfl';
import { computeLeagueTeamRankings } from '../utils/franchiseEngine';

interface GameStatsViewProps {
  teams: Team[];
  players: Player[];
  schedule: ScheduledGame[];
  userTeamId: string;
  currentWeek: number;
  seasonYear: number;
  onGoToGameDay: () => void;
  onAdvanceWeek: () => void;
}

type StatsSubTab = 'GAMES' | 'LEADERS' | 'TEAMS';
type LeaderCategory = 'PASSING' | 'RUSHING' | 'RECEIVING' | 'DEFENSE' | 'KICKING';
type TeamRankingMode = 'COMBINED' | 'OFFENSE' | 'DEFENSE';
type TeamSortKey =
  | 'ovrRank'
  | 'offRank'
  | 'defRank'
  | 'ppg'
  | 'papg'
  | 'offYpg'
  | 'passYpg'
  | 'rushYpg'
  | 'defYpg'
  | 'defPassYpg'
  | 'defRushYpg'
  | 'pf'
  | 'pa'
  | 'diff'
  | 'totalYds'
  | 'sacks'
  | 'takeaways';

function formatWeekLabel(game: ScheduledGame): string {
  if (game.roundName) return game.roundName;
  if (game.week <= 18) return `Week ${game.week}`;
  if (game.week === 19) return 'Wild Card';
  if (game.week === 20) return 'Divisional';
  if (game.week === 21) return 'Conference';
  return 'Super Bowl';
}

export const GameStatsView: React.FC<GameStatsViewProps> = ({
  teams,
  players,
  schedule,
  userTeamId,
  currentWeek,
  seasonYear,
  onGoToGameDay,
  onAdvanceWeek,
}) => {
  const [subTab, setSubTab] = useState<StatsSubTab>('GAMES');
  const [weekFilter, setWeekFilter] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [myTeamOnly, setMyTeamOnly] = useState(false);
  const [gameSearch, setGameSearch] = useState('');
  const [boxTeamSide, setBoxTeamSide] = useState<'ALL' | 'AWAY' | 'HOME'>('ALL');

  const [leaderCat, setLeaderCat] = useState<LeaderCategory>('PASSING');
  const [leaderSearch, setLeaderSearch] = useState('');
  const [leaderTeamFilter, setLeaderTeamFilter] = useState<string>('ALL');

  const [teamRankMode, setTeamRankMode] = useState<TeamRankingMode>('COMBINED');
  const [teamSort, setTeamSort] = useState<{ key: TeamSortKey; desc: boolean }>({
    key: 'ovrRank',
    desc: false,
  });

  const teamMap = useMemo(() => {
    const map = new Map<string, Team>();
    for (let i = 0; i < teams.length; i++) map.set(teams[i].id, teams[i]);
    return map;
  }, [teams]);

  const playerTeamMap = useMemo(() => {
    const map = new Map<string, string>();
    for (let i = 0; i < players.length; i++) {
      if (players[i].teamId) map.set(players[i].id, players[i].teamId!);
    }
    return map;
  }, [players]);

  const playedGames = useMemo(() => {
    return schedule
      .filter((g) => g.played)
      .sort((a, b) => {
        if (b.week !== a.week) return b.week - a.week;
        const aUser = a.homeTeamId === userTeamId || a.awayTeamId === userTeamId ? 1 : 0;
        const bUser = b.homeTeamId === userTeamId || b.awayTeamId === userTeamId ? 1 : 0;
        return bUser - aUser;
      });
  }, [schedule, userTeamId]);

  const availableWeeks = useMemo(() => {
    const set = new Set<number>();
    playedGames.forEach((g) => set.add(g.week));
    return Array.from(set).sort((a, b) => b - a);
  }, [playedGames]);

  const filteredGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    return playedGames.filter((g) => {
      if (weekFilter !== 'ALL' && g.week !== Number(weekFilter)) return false;
      if (myTeamOnly && g.homeTeamId !== userTeamId && g.awayTeamId !== userTeamId) return false;
      if (teamFilter !== 'ALL' && g.homeTeamId !== teamFilter && g.awayTeamId !== teamFilter) return false;
      if (q) {
        const away = teamMap.get(g.awayTeamId);
        const home = teamMap.get(g.homeTeamId);
        const hay = `${away?.city ?? ''} ${away?.name ?? ''} ${away?.abbr ?? ''} ${home?.city ?? ''} ${home?.name ?? ''} ${home?.abbr ?? ''} ${g.mvpName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [playedGames, weekFilter, myTeamOnly, userTeamId, teamFilter, gameSearch, teamMap]);

  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);

  const selectedGame = useMemo(() => {
    if (filteredGames.length === 0) return null;
    if (selectedGameId) {
      const found = filteredGames.find((g) => g.id === selectedGameId);
      if (found) return found;
    }
    return filteredGames[0];
  }, [filteredGames, selectedGameId]);

  // Split selected game box score by team and stat category
  const boxDetails = useMemo(() => {
    if (!selectedGame || !selectedGame.boxScore) return null;
    const entries = Object.values(selectedGame.boxScore);
    const awayEntries: LiveGameBoxEntry[] = [];
    const homeEntries: LiveGameBoxEntry[] = [];

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const tid = playerTeamMap.get(e.playerId);
      if (tid === selectedGame.awayTeamId) awayEntries.push(e);
      else if (tid === selectedGame.homeTeamId) homeEntries.push(e);
      else homeEntries.push(e);
    }

    const sumTeam = (list: LiveGameBoxEntry[]) => {
      let passYds = 0;
      let rushYds = 0;
      let passTD = 0;
      let rushTD = 0;
      let sacks = 0;
      let intsForced = 0;
      let intsThrown = 0;
      for (let i = 0; i < list.length; i++) {
        passYds += list[i].passYds;
        rushYds += list[i].rushYds;
        passTD += list[i].passTD;
        rushTD += list[i].rushTD;
        sacks += list[i].sacks;
        intsForced += list[i].defInt;
        intsThrown += list[i].intThrown;
      }
      return {
        passYds,
        rushYds,
        totalYds: passYds + rushYds,
        passTD,
        rushTD,
        sacks,
        intsForced,
        intsThrown,
      };
    };

    const visiblePool =
      boxTeamSide === 'AWAY'
        ? awayEntries.map((e) => ({ ...e, side: 'AWAY' as const }))
        : boxTeamSide === 'HOME'
          ? homeEntries.map((e) => ({ ...e, side: 'HOME' as const }))
          : [
              ...awayEntries.map((e) => ({ ...e, side: 'AWAY' as const })),
              ...homeEntries.map((e) => ({ ...e, side: 'HOME' as const })),
            ];

    return {
      awayTotals: sumTeam(awayEntries),
      homeTotals: sumTeam(homeEntries),
      passers: visiblePool
        .filter((e) => e.passYds > 0 || (e.attempts ?? 0) > 0 || e.passTD > 0 || e.intThrown > 0)
        .sort((a, b) => b.passYds - a.passYds),
      rushers: visiblePool
        .filter((e) => e.rushYds !== 0 || e.rushTD > 0)
        .sort((a, b) => b.rushYds - a.rushYds),
      receivers: visiblePool
        .filter((e) => e.rec > 0 || e.recYds > 0 || e.recTD > 0)
        .sort((a, b) => b.recYds - a.recYds),
      defenders: visiblePool
        .filter((e) => e.tackles > 0 || e.sacks > 0 || e.defInt > 0)
        .sort((a, b) => b.sacks * 5 + b.defInt * 6 + b.tackles - (a.sacks * 5 + a.defInt * 6 + a.tackles)),
    };
  }, [selectedGame, playerTeamMap, boxTeamSide]);

  // Season Player Leaders
  const seasonLeaders = useMemo(() => {
    const q = leaderSearch.trim().toLowerCase();
    const pool = players.filter((p) => {
      if (!p.teamId || p.stats.gamesPlayed === 0) return false;
      if (leaderTeamFilter !== 'ALL' && p.teamId !== leaderTeamFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;

      if (leaderCat === 'PASSING') return p.stats.passYards > 0 || p.stats.attempts > 0 || p.stats.passTD > 0;
      if (leaderCat === 'RUSHING') return p.stats.rushYards > 0 || p.stats.rushTD > 0;
      if (leaderCat === 'RECEIVING') return p.stats.receptions > 0 || p.stats.recYards > 0;
      if (leaderCat === 'DEFENSE') return p.stats.tackles > 0 || p.stats.sacks > 0 || p.stats.defInt > 0;
      return p.stats.fgAtt > 0 || p.stats.fgMade > 0;
    });

    pool.sort((a, b) => {
      if (leaderCat === 'PASSING') return b.stats.passYards - a.stats.passYards;
      if (leaderCat === 'RUSHING') return b.stats.rushYards - a.stats.rushYards;
      if (leaderCat === 'RECEIVING') return b.stats.recYards - a.stats.recYards;
      if (leaderCat === 'DEFENSE') {
        const sa = a.stats.sacks * 4 + a.stats.defInt * 5 + a.stats.tackles * 0.4;
        const sb = b.stats.sacks * 4 + b.stats.defInt * 5 + b.stats.tackles * 0.4;
        return sb - sa;
      }
      return b.stats.fgMade - a.stats.fgMade;
    });

    return pool.slice(0, 30);
  }, [players, leaderCat, leaderSearch, leaderTeamFilter]);

  // Team Season Offense & Defense Rankings across all franchises
  const allTeamRankings = useMemo(
    () => computeLeagueTeamRankings(teams, players, schedule),
    [teams, players, schedule]
  );

  const userTeamRanking = useMemo(
    () => allTeamRankings.find((r) => r.team.id === userTeamId) ?? allTeamRankings[0],
    [allTeamRankings, userTeamId]
  );

  const teamRankings = useMemo(() => {
    const rows = [...allTeamRankings];
    rows.sort((a, b) => {
      const diff = a[teamSort.key] - b[teamSort.key];
      return teamSort.desc ? -diff : diff;
    });
    return rows;
  }, [allTeamRankings, teamSort]);

  const toggleTeamSort = (key: TeamSortKey) => {
    const ascDefault =
      key === 'ovrRank' ||
      key === 'offRank' ||
      key === 'defRank' ||
      key === 'papg' ||
      key === 'pa' ||
      key === 'defYpg' ||
      key === 'defPassYpg' ||
      key === 'defRushYpg';
    setTeamSort((prev) => ({
      key,
      desc: prev.key === key ? !prev.desc : !ascDefault,
    }));
  };

  const selectTeamRankMode = (mode: TeamRankingMode) => {
    setTeamRankMode(mode);
    if (mode === 'OFFENSE') {
      setTeamSort({ key: 'offRank', desc: false });
    } else if (mode === 'DEFENSE') {
      setTeamSort({ key: 'defRank', desc: false });
    } else {
      setTeamSort({ key: 'ovrRank', desc: false });
    }
  };

  // Summary KPIs for the top strip
  const leagueSummary = useMemo(() => {
    let totalPts = 0;
    let otCount = 0;
    let highGame: ScheduledGame | null = null;
    let highPts = -1;
    for (let i = 0; i < playedGames.length; i++) {
      const g = playedGames[i];
      const sum = g.homeScore + g.awayScore;
      totalPts += sum;
      if (g.overtime) otCount++;
      if (sum > highPts) {
        highPts = sum;
        highGame = g;
      }
    }
    const avgPts = playedGames.length > 0 ? (totalPts / playedGames.length).toFixed(1) : '0.0';
    return { totalGames: playedGames.length, avgPts, otCount, highGame, highPts };
  }, [playedGames]);

  const selAway = selectedGame ? teamMap.get(selectedGame.awayTeamId) : undefined;
  const selHome = selectedGame ? teamMap.get(selectedGame.homeTeamId) : undefined;

  return (
    <div className="space-y-4">
      {/* Header & Sub-Navigation */}
      <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-400">
            {seasonYear} NFL Season · Week {Math.min(22, currentWeek)} · {playedGames.length} Completed Games
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-0.5">
            Game Stats &amp; League Box Scores
          </h1>
        </div>

        <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10 text-xs">
          {(
            [
              ['GAMES', 'Game Box Scores'],
              ['LEADERS', 'Season Leaders'],
              ['TEAMS', 'Team Rankings'],
            ] as [StatsSubTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 rounded-md font-semibold whitespace-nowrap shrink-0 transition-colors ${
                subTab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip (Single Row, Clean Typographic Metrics) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
          <div className="text-xs text-slate-400">Completed Games</div>
          <div className="font-display font-extrabold text-2xl text-white tabular-nums mt-1">
            {leagueSummary.totalGames}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Regular season &amp; playoffs
          </div>
        </div>
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
          <div className="text-xs text-slate-400">Avg Combined Points</div>
          <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums mt-1">
            {leagueSummary.avgPts}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Points per game</div>
        </div>
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
          <div className="text-xs text-slate-400">Overtime Thrillers</div>
          <div className="font-display font-extrabold text-2xl text-white tabular-nums mt-1">
            {leagueSummary.otCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Decided in OT</div>
        </div>
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
          <div className="text-xs text-slate-400">Highest Scoring Game</div>
          <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums mt-1">
            {leagueSummary.highGame
              ? `${teamMap.get(leagueSummary.highGame.awayTeamId)?.abbr ?? ''} ${leagueSummary.highGame.awayScore}–${leagueSummary.highGame.homeScore} ${teamMap.get(leagueSummary.highGame.homeTeamId)?.abbr ?? ''}`
              : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {leagueSummary.highGame ? `${formatWeekLabel(leagueSummary.highGame)} · ${leagueSummary.highPts} total pts` : 'No games played yet'}
          </div>
        </div>
      </div>

      {/* EMPTY STATE (for Box Scores / Leaders before Week 1 finishes; Team Rankings always available) */}
      {playedGames.length === 0 && subTab !== 'TEAMS' ? (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-10 text-center space-y-3">
          <BarChart3 className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="font-display font-bold text-2xl text-white">No Completed Games Yet</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Play your Week 1 matchup or simulate a week to populate full game box scores, quarter breakdowns, and league stat leaders. You can already preview Offense &amp; Defense team rankings in the Team Rankings tab.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onGoToGameDay}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              Go to Game Day
            </button>
            <button
              onClick={onAdvanceWeek}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm"
            >
              Sim Week 1
            </button>
          </div>
        </div>
      ) : subTab === 'GAMES' ? (
        <>
          {/* Game Filter Toolbar */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={weekFilter}
                onChange={(e) => setWeekFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="ALL">All Weeks ({playedGames.length})</option>
                {availableWeeks.map((w) => (
                  <option key={w} value={String(w)}>
                    {w <= 18
                      ? `Week ${w}`
                      : w === 19
                        ? 'Wild Card'
                        : w === 20
                          ? 'Divisional'
                          : w === 21
                            ? 'Conference'
                            : 'Super Bowl'}
                  </option>
                ))}
              </select>

              <select
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="ALL">All Teams</option>
                {teams
                  .slice()
                  .sort((a, b) => a.city.localeCompare(b.city))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.city} {t.name} ({t.abbr})
                    </option>
                  ))}
              </select>

              <button
                onClick={() => setMyTeamOnly((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                  myTeamOnly
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                My Team Only
              </button>
            </div>

            <div className="relative min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={gameSearch}
                onChange={(e) => setGameSearch(e.target.value)}
                placeholder="Search team or MVP..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* 12-Column Split: Games List + Box Score Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT: Completed Game List */}
            <div className="lg:col-span-5 rounded-xl bg-[#131A26] border border-white/10 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <h2 className="font-display font-bold text-lg text-white">Completed Matchups</h2>
                <span className="text-xs text-slate-400 tabular-nums">{filteredGames.length} games</span>
              </div>
              <div className="divide-y divide-white/5 max-h-[680px] overflow-y-auto">
                {filteredGames.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No completed games match the selected filters.
                  </div>
                ) : (
                  filteredGames.map((g) => {
                    const away = teamMap.get(g.awayTeamId);
                    const home = teamMap.get(g.homeTeamId);
                    const isSelected = selectedGame?.id === g.id;
                    const isUserGame = g.homeTeamId === userTeamId || g.awayTeamId === userTeamId;
                    const awayWon = g.awayScore > g.homeScore;
                    const homeWon = g.homeScore > g.awayScore;

                    return (
                      <button
                        key={g.id}
                        onClick={() => {
                          setSelectedGameId(g.id);
                          setBoxTeamSide('ALL');
                        }}
                        className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-3 ${
                          isSelected ? 'bg-[#1B2536]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                            <span className={isUserGame ? 'text-amber-400 font-semibold' : ''}>
                              {formatWeekLabel(g)}
                            </span>
                            {g.overtime && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-300 font-medium">Final / OT</span>
                              </>
                            )}
                            {isUserGame && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-400">Your Team</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 text-sm">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-6 h-5 rounded text-[10px] font-display font-bold flex items-center justify-center text-white shrink-0"
                                style={{ backgroundColor: away?.primaryColor ?? '#334155' }}
                              >
                                {away?.abbr ?? 'AWY'}
                              </span>
                              <span className={`truncate ${awayWon ? 'font-bold text-white' : 'text-slate-300'}`}>
                                {away?.city} {away?.name}
                              </span>
                            </div>
                            <span className={`font-mono-tabular tabular-nums text-sm ${awayWon ? 'font-bold text-white' : 'text-slate-400'}`}>
                              {g.awayScore}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-sm">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-6 h-5 rounded text-[10px] font-display font-bold flex items-center justify-center text-white shrink-0"
                                style={{ backgroundColor: home?.primaryColor ?? '#334155' }}
                              >
                                {home?.abbr ?? 'HME'}
                              </span>
                              <span className={`truncate ${homeWon ? 'font-bold text-white' : 'text-slate-300'}`}>
                                {home?.city} {home?.name}
                              </span>
                            </div>
                            <span className={`font-mono-tabular tabular-nums text-sm ${homeWon ? 'font-bold text-white' : 'text-slate-400'}`}>
                              {g.homeScore}
                            </span>
                          </div>

                          {g.mvpName && (
                            <div className="text-[11px] text-slate-500 truncate">
                              MVP: {g.mvpName} {g.mvpLine ? `· ${g.mvpLine}` : ''}
                            </div>
                          )}
                        </div>
                        <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-400' : 'text-slate-600'}`} />
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT: Selected Game Full Box Score */}
            <div className="lg:col-span-7 space-y-4">
              {selectedGame && selAway && selHome ? (
                <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-5">
                  {/* Matchup Scoreboard Header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-lg flex items-center justify-center font-display font-extrabold text-sm text-white border border-white/15 shrink-0"
                        style={{ backgroundColor: selAway.primaryColor }}
                      >
                        {selAway.abbr}
                      </div>
                      <div>
                        <div className="font-display font-bold text-lg text-white leading-tight">
                          {selAway.city} {selAway.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {selAway.wins}-{selAway.losses}{selAway.ties > 0 ? `-${selAway.ties}` : ''} · Away
                        </div>
                      </div>
                    </div>

                    <div className="text-center">
                      <div className="text-[11px] text-amber-400 font-medium">
                        {formatWeekLabel(selectedGame)} {selectedGame.overtime ? '· OT' : '· Final'}
                      </div>
                      <div className="font-display font-extrabold text-3xl text-white tabular-nums tracking-tight">
                        {selectedGame.awayScore} – {selectedGame.homeScore}
                      </div>
                      {selectedGame.mvpName && (
                        <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mt-0.5">
                          <Trophy className="w-3 h-3 text-amber-400" />
                          <span>
                            {selectedGame.mvpName} {selectedGame.mvpLine ? `(${selectedGame.mvpLine})` : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-display font-bold text-lg text-white leading-tight">
                          {selHome.city} {selHome.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          Home · {selHome.wins}-{selHome.losses}{selHome.ties > 0 ? `-${selHome.ties}` : ''}
                        </div>
                      </div>
                      <div
                        className="w-11 h-11 rounded-lg flex items-center justify-center font-display font-extrabold text-sm text-white border border-white/15 shrink-0"
                        style={{ backgroundColor: selHome.primaryColor }}
                      >
                        {selHome.abbr}
                      </div>
                    </div>
                  </div>

                  {/* Quarter-by-Quarter Linescore */}
                  {selectedGame.quarterScores && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs font-mono-tabular border-collapse">
                        <thead>
                          <tr className="border-b border-white/10 text-slate-400">
                            <th className="text-left py-2 pr-4 font-sans font-semibold">Team</th>
                            {selectedGame.quarterScores.home.map((_, idx) => (
                              <th key={idx} className="text-right py-2 px-2">
                                {idx < 4 ? `Q${idx + 1}` : idx === 4 ? 'OT' : `${idx - 3}OT`}
                              </th>
                            ))}
                            <th className="text-right py-2 pl-3 text-white">T</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          <tr>
                            <td className="py-2 pr-4 font-sans font-semibold text-white">
                              {selAway.city} {selAway.name}
                            </td>
                            {selectedGame.quarterScores.away.map((pts, idx) => (
                              <td key={idx} className="text-right py-2 px-2 text-slate-300 tabular-nums">
                                {pts}
                              </td>
                            ))}
                            <td className="text-right py-2 pl-3 font-bold text-amber-400 tabular-nums">
                              {selectedGame.awayScore}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2 pr-4 font-sans font-semibold text-white">
                              {selHome.city} {selHome.name}
                            </td>
                            {selectedGame.quarterScores.home.map((pts, idx) => (
                              <td key={idx} className="text-right py-2 px-2 text-slate-300 tabular-nums">
                                {pts}
                              </td>
                            ))}
                            <td className="text-right py-2 pl-3 font-bold text-amber-400 tabular-nums">
                              {selectedGame.homeScore}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Team Comparison & Player Box Scores */}
                  {boxDetails ? (
                    <>
                      {/* Team Totals Comparison */}
                      <div className="border-t border-white/10 pt-4">
                        <h3 className="font-display font-bold text-base text-white mb-2.5">
                          Team Stat Comparison
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                          {(
                            [
                              ['Total Yards', boxDetails.awayTotals.totalYds, boxDetails.homeTotals.totalYds],
                              ['Passing Yards', boxDetails.awayTotals.passYds, boxDetails.homeTotals.passYds],
                              ['Rushing Yards', boxDetails.awayTotals.rushYds, boxDetails.homeTotals.rushYds],
                              ['Total Touchdowns', boxDetails.awayTotals.passTD + boxDetails.awayTotals.rushTD, boxDetails.homeTotals.passTD + boxDetails.homeTotals.rushTD],
                              ['Sacks Recorded', boxDetails.awayTotals.sacks, boxDetails.homeTotals.sacks],
                              ['Interceptions Forced', boxDetails.awayTotals.intsForced, boxDetails.homeTotals.intsForced],
                            ] as [string, number, number][]
                          ).map(([label, awayVal, homeVal]) => (
                            <div
                              key={label}
                              className="flex items-center justify-between py-1.5 border-b border-white/5"
                            >
                              <span className={`font-mono-tabular tabular-nums w-12 ${awayVal > homeVal ? 'text-amber-400 font-bold' : 'text-slate-300'}`}>
                                {awayVal}
                              </span>
                              <span className="text-slate-400 text-center">{label}</span>
                              <span className={`font-mono-tabular tabular-nums w-12 text-right ${homeVal > awayVal ? 'text-amber-400 font-bold' : 'text-slate-300'}`}>
                                {homeVal}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Team Filter for Player Box Score Tables */}
                      <div className="border-t border-white/10 pt-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-base text-white">Player Box Score</h3>
                          <div className="flex items-center gap-1 bg-[#0B0F17] p-0.5 rounded-lg border border-white/10 text-xs">
                            {(
                              [
                                ['ALL', 'Both Teams'],
                                ['AWAY', selAway.abbr],
                                ['HOME', selHome.abbr],
                              ] as ['ALL' | 'AWAY' | 'HOME', string][]
                            ).map(([id, label]) => (
                              <button
                                key={id}
                                onClick={() => setBoxTeamSide(id)}
                                className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                                  boxTeamSide === id ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Passing Table */}
                        {boxDetails.passers.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-white/10 text-slate-400">
                                  <th className="text-left py-1.5 font-semibold">Passing</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">C/ATT</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">YDS</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">TD</th>
                                  <th className="text-right py-1.5 pl-2 font-mono-tabular">INT</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {boxDetails.passers.map((p) => (
                                  <tr key={p.playerId} className="hover:bg-white/[0.02]">
                                    <td className="py-1.5 text-white font-medium">
                                      {p.name}{' '}
                                      <span className="text-slate-500 text-[11px]">
                                        · {p.side === 'AWAY' ? selAway.abbr : selHome.abbr}
                                      </span>
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-slate-300">
                                      {p.completions ?? 0}/{p.attempts ?? 0}
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                                      {p.passYds}
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-emerald-400">
                                      {p.passTD}
                                    </td>
                                    <td className="text-right py-1.5 pl-2 font-mono-tabular tabular-nums text-red-400">
                                      {p.intThrown}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Rushing Table */}
                        {boxDetails.rushers.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-white/10 text-slate-400">
                                  <th className="text-left py-1.5 font-semibold">Rushing</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">POS</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">YDS</th>
                                  <th className="text-right py-1.5 pl-2 font-mono-tabular">TD</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {boxDetails.rushers.map((p) => (
                                  <tr key={p.playerId} className="hover:bg-white/[0.02]">
                                    <td className="py-1.5 text-white font-medium">
                                      {p.name}{' '}
                                      <span className="text-slate-500 text-[11px]">
                                        · {p.side === 'AWAY' ? selAway.abbr : selHome.abbr}
                                      </span>
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular text-slate-400">{p.pos}</td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                                      {p.rushYds}
                                    </td>
                                    <td className="text-right py-1.5 pl-2 font-mono-tabular tabular-nums text-emerald-400">
                                      {p.rushTD}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Receiving Table */}
                        {boxDetails.receivers.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-white/10 text-slate-400">
                                  <th className="text-left py-1.5 font-semibold">Receiving</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">REC</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">YDS</th>
                                  <th className="text-right py-1.5 pl-2 font-mono-tabular">TD</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {boxDetails.receivers.map((p) => (
                                  <tr key={p.playerId} className="hover:bg-white/[0.02]">
                                    <td className="py-1.5 text-white font-medium">
                                      {p.name}{' '}
                                      <span className="text-slate-500 text-[11px]">
                                        · {p.side === 'AWAY' ? selAway.abbr : selHome.abbr}
                                      </span>
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-slate-300">
                                      {p.rec}
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                                      {p.recYds}
                                    </td>
                                    <td className="text-right py-1.5 pl-2 font-mono-tabular tabular-nums text-emerald-400">
                                      {p.recTD}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Defense Table */}
                        {boxDetails.defenders.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-white/10 text-slate-400">
                                  <th className="text-left py-1.5 font-semibold">Defense</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">TKL</th>
                                  <th className="text-right py-1.5 px-2 font-mono-tabular">SCK</th>
                                  <th className="text-right py-1.5 pl-2 font-mono-tabular">INT</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {boxDetails.defenders.map((p) => (
                                  <tr key={p.playerId} className="hover:bg-white/[0.02]">
                                    <td className="py-1.5 text-white font-medium">
                                      {p.name}{' '}
                                      <span className="text-slate-500 text-[11px]">
                                        · {p.side === 'AWAY' ? selAway.abbr : selHome.abbr}
                                      </span>
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-slate-300">
                                      {p.tackles}
                                    </td>
                                    <td className="text-right py-1.5 px-2 font-mono-tabular tabular-nums text-amber-400">
                                      {p.sacks}
                                    </td>
                                    <td className="text-right py-1.5 pl-2 font-mono-tabular tabular-nums text-emerald-400">
                                      {p.defInt}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="border-t border-white/10 pt-4 text-xs text-slate-400">
                      Quarter scoring is shown above. Detailed player box scores are recorded for newly played or simulated games.
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-[#131A26] border border-white/10 p-8 text-center text-sm text-slate-400">
                  Select a completed game to inspect its quarter scoring and player box score.
                </div>
              )}
            </div>
          </div>
        </>
      ) : subTab === 'LEADERS' ? (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10 text-xs">
              {(
                [
                  ['PASSING', 'Passing'],
                  ['RUSHING', 'Rushing'],
                  ['RECEIVING', 'Receiving'],
                  ['DEFENSE', 'Defense'],
                  ['KICKING', 'Kicking'],
                ] as [LeaderCategory, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setLeaderCat(id)}
                  className={`px-3 py-1 rounded-md font-semibold whitespace-nowrap transition-colors ${
                    leaderCat === id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={leaderTeamFilter}
                onChange={(e) => setLeaderTeamFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value="ALL">All Teams</option>
                {teams
                  .slice()
                  .sort((a, b) => a.city.localeCompare(b.city))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.city} {t.name} ({t.abbr})
                    </option>
                  ))}
              </select>
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={leaderSearch}
                  onChange={(e) => setLeaderSearch(e.target.value)}
                  placeholder="Search player..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="text-left py-2 pr-3 font-semibold">#</th>
                  <th className="text-left py-2 pr-4 font-semibold">Player</th>
                  <th className="text-left py-2 px-2 font-semibold">Team</th>
                  <th className="text-right py-2 px-2 font-mono-tabular">GP</th>
                  {leaderCat === 'PASSING' && (
                    <>
                      <th className="text-right py-2 px-2 font-mono-tabular">C/ATT</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">CMP%</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">PASS YDS</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">YPG</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">TD</th>
                      <th className="text-right py-2 pl-2 font-mono-tabular">INT</th>
                    </>
                  )}
                  {leaderCat === 'RUSHING' && (
                    <>
                      <th className="text-right py-2 px-2 font-mono-tabular">RUSH YDS</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">YPG</th>
                      <th className="text-right py-2 pl-2 font-mono-tabular">TD</th>
                    </>
                  )}
                  {leaderCat === 'RECEIVING' && (
                    <>
                      <th className="text-right py-2 px-2 font-mono-tabular">REC</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">REC YDS</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">YPG</th>
                      <th className="text-right py-2 pl-2 font-mono-tabular">TD</th>
                    </>
                  )}
                  {leaderCat === 'DEFENSE' && (
                    <>
                      <th className="text-right py-2 px-2 font-mono-tabular">TKL</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">SACK</th>
                      <th className="text-right py-2 pl-2 font-mono-tabular">INT</th>
                    </>
                  )}
                  {leaderCat === 'KICKING' && (
                    <>
                      <th className="text-right py-2 px-2 font-mono-tabular">FGM</th>
                      <th className="text-right py-2 px-2 font-mono-tabular">FGA</th>
                      <th className="text-right py-2 pl-2 font-mono-tabular">FG%</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {seasonLeaders.map((p, idx) => {
                  const tm = p.teamId ? teamMap.get(p.teamId) : undefined;
                  const isMine = p.teamId === userTeamId;
                  return (
                    <tr key={p.id} className={`hover:bg-white/[0.03] ${isMine ? 'bg-amber-500/[0.06]' : ''}`}>
                      <td className="py-2 pr-3 font-mono-tabular tabular-nums text-slate-400">{idx + 1}</td>
                      <td className="py-2 pr-4 font-semibold text-white">
                        {p.name}{' '}
                        <span className="text-[11px] font-normal text-slate-400">
                          · {p.position} · {p.ovr} OVR
                        </span>
                      </td>
                      <td className="py-2 px-2 text-slate-300 font-medium">{tm?.abbr ?? 'FA'}</td>
                      <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                        {p.stats.gamesPlayed}
                      </td>
                      {leaderCat === 'PASSING' && (
                        <>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                            {p.stats.completions}/{p.stats.attempts}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-sky-300">
                            {p.stats.attempts > 0
                              ? `${((p.stats.completions / p.stats.attempts) * 100).toFixed(1)}%`
                              : '0.0%'}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-bold">
                            {p.stats.passYards.toLocaleString()}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                            {(p.stats.passYards / Math.max(1, p.stats.gamesPlayed)).toFixed(1)}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-emerald-400 font-semibold">
                            {p.stats.passTD}
                          </td>
                          <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-red-400">
                            {p.stats.interceptions}
                          </td>
                        </>
                      )}
                      {leaderCat === 'RUSHING' && (
                        <>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-bold">
                            {p.stats.rushYards.toLocaleString()}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                            {(p.stats.rushYards / Math.max(1, p.stats.gamesPlayed)).toFixed(1)}
                          </td>
                          <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-emerald-400 font-semibold">
                            {p.stats.rushTD}
                          </td>
                        </>
                      )}
                      {leaderCat === 'RECEIVING' && (
                        <>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                            {p.stats.receptions}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-bold">
                            {p.stats.recYards.toLocaleString()}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                            {(p.stats.recYards / Math.max(1, p.stats.gamesPlayed)).toFixed(1)}
                          </td>
                          <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-emerald-400 font-semibold">
                            {p.stats.recTD}
                          </td>
                        </>
                      )}
                      {leaderCat === 'DEFENSE' && (
                        <>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                            {p.stats.tackles}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-amber-400 font-bold">
                            {p.stats.sacks}
                          </td>
                          <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-emerald-400 font-bold">
                            {p.stats.defInt}
                          </td>
                        </>
                      )}
                      {leaderCat === 'KICKING' && (
                        <>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-bold">
                            {p.stats.fgMade}
                          </td>
                          <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                            {p.stats.fgAtt}
                          </td>
                          <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-emerald-400">
                            {p.stats.fgAtt > 0 ? `${Math.round((p.stats.fgMade / p.stats.fgAtt) * 100)}%` : '0%'}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* User Team Season Offense & Defense Ranking Summary */}
          {userTeamRanking && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-amber-400 font-semibold">
                    {userTeamRanking.team.abbr} OFFENSE RANKING
                  </div>
                  <div className="font-display font-extrabold text-3xl text-white tabular-nums mt-0.5">
                    #{userTeamRanking.offRank}{' '}
                    <span className="text-sm font-normal text-slate-400">of {teams.length}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                    {userTeamRanking.gp > 0
                      ? `${userTeamRanking.ppg.toFixed(1)} PPG · ${userTeamRanking.offYpg.toFixed(0)} YPG`
                      : `Pre-Kickoff · ${userTeamRanking.offRating} OFF OVR`}
                  </div>
                </div>
                <button
                  onClick={() => selectTeamRankMode('OFFENSE')}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-amber-400 text-xs text-slate-200 font-semibold whitespace-nowrap"
                >
                  View Offense →
                </button>
              </div>

              <div className="rounded-xl bg-[#131A26] border border-sky-500/35 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-sky-400 font-semibold">
                    {userTeamRanking.team.abbr} DEFENSE RANKING
                  </div>
                  <div className="font-display font-extrabold text-3xl text-white tabular-nums mt-0.5">
                    #{userTeamRanking.defRank}{' '}
                    <span className="text-sm font-normal text-slate-400">of {teams.length}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                    {userTeamRanking.gp > 0
                      ? `${userTeamRanking.papg.toFixed(1)} PAPG · ${userTeamRanking.boxGamesDefended > 0 ? `${userTeamRanking.defYpg.toFixed(0)} YPG Allowed` : `${userTeamRanking.sacks} SCK · ${userTeamRanking.takeaways} INT`}`
                      : `Pre-Kickoff · ${userTeamRanking.defRating} DEF OVR`}
                  </div>
                </div>
                <button
                  onClick={() => selectTeamRankMode('DEFENSE')}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-sky-400 text-xs text-slate-200 font-semibold whitespace-nowrap"
                >
                  View Defense →
                </button>
              </div>

              <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-emerald-400 font-semibold">
                    {userTeamRanking.team.abbr} POWER RANKING
                  </div>
                  <div className="font-display font-extrabold text-3xl text-white tabular-nums mt-0.5">
                    #{userTeamRanking.ovrRank}{' '}
                    <span className="text-sm font-normal text-slate-400">of {teams.length}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                    {userTeamRanking.team.wins}-{userTeamRanking.team.losses}
                    {userTeamRanking.team.ties > 0 ? `-${userTeamRanking.team.ties}` : ''} · DIFF{' '}
                    {userTeamRanking.diff >= 0 ? `+${userTeamRanking.diff}` : userTeamRanking.diff}
                  </div>
                </div>
                <button
                  onClick={() => selectTeamRankMode('COMBINED')}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-white/30 text-xs text-slate-200 font-semibold whitespace-nowrap"
                >
                  All Teams
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-xl text-white">
                  {teamRankMode === 'OFFENSE'
                    ? `Season Offense Rankings (All ${teams.length} Teams)`
                    : teamRankMode === 'DEFENSE'
                      ? `Season Defense Rankings (All ${teams.length} Teams)`
                      : `Team Offense & Defense Rankings (All ${teams.length} Teams)`}
                </h2>
                <p className="text-xs text-slate-400">
                  {teamRankMode === 'OFFENSE'
                    ? 'Ranked #1 to #32+ by Points Per Game, Total Yards/Game, and Roster Offense Rating.'
                    : teamRankMode === 'DEFENSE'
                      ? 'Ranked #1 to #32+ by Fewest Points Allowed/Game, Yards Allowed/Game, and Takeaways.'
                      : 'Live season OFF Rank (#1 highest scoring) and DEF Rank (#1 fewest points allowed). Click any column header to sort.'}
                </p>
              </div>

              <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/10 text-xs">
                {(
                  [
                    ['COMBINED', 'Combined Off & Def'],
                    ['OFFENSE', 'Offense Rank'],
                    ['DEFENSE', 'Defense Rank'],
                  ] as [TeamRankingMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => selectTeamRankMode(mode)}
                    className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors ${
                      teamRankMode === mode ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="text-left py-2 pr-3 font-semibold">#</th>
                    <th className="text-left py-2 pr-4 font-semibold">Team</th>
                    <th className="text-right py-2 px-2 font-mono-tabular">W-L</th>
                    {teamRankMode === 'COMBINED' &&
                      (
                        [
                          ['ovrRank', 'PWR RK'],
                          ['offRank', 'OFF RK'],
                          ['defRank', 'DEF RK'],
                          ['ppg', 'PPG'],
                          ['papg', 'PAPG'],
                          ['offYpg', 'OFF YPG'],
                          ['defYpg', 'DEF YPG'],
                          ['diff', 'DIFF'],
                          ['sacks', 'SCK'],
                          ['takeaways', 'INT'],
                        ] as [TeamSortKey, string][]
                      ).map(([key, label]) => (
                        <th key={key} className="text-right py-2 px-2">
                          <button
                            onClick={() => toggleTeamSort(key)}
                            className={`font-mono-tabular hover:text-white transition-colors whitespace-nowrap ${
                              teamSort.key === key ? 'text-amber-400 font-bold' : ''
                            }`}
                          >
                            {label}
                          </button>
                        </th>
                      ))}
                    {teamRankMode === 'OFFENSE' &&
                      (
                        [
                          ['offRank', 'OFF RK'],
                          ['ppg', 'PPG'],
                          ['offYpg', 'TOT YPG'],
                          ['passYpg', 'PASS YPG'],
                          ['rushYpg', 'RUSH YPG'],
                          ['pf', 'PF'],
                          ['totalYds', 'TOT YDS'],
                        ] as [TeamSortKey, string][]
                      ).map(([key, label]) => (
                        <th key={key} className="text-right py-2 px-2">
                          <button
                            onClick={() => toggleTeamSort(key)}
                            className={`font-mono-tabular hover:text-white transition-colors whitespace-nowrap ${
                              teamSort.key === key ? 'text-amber-400 font-bold' : ''
                            }`}
                          >
                            {label}
                          </button>
                        </th>
                      ))}
                    {teamRankMode === 'DEFENSE' &&
                      (
                        [
                          ['defRank', 'DEF RK'],
                          ['papg', 'PAPG'],
                          ['defYpg', 'YDS ALWD/G'],
                          ['defPassYpg', 'PASS ALWD/G'],
                          ['defRushYpg', 'RUSH ALWD/G'],
                          ['pa', 'PA'],
                          ['sacks', 'SCK'],
                          ['takeaways', 'INT'],
                        ] as [TeamSortKey, string][]
                      ).map(([key, label]) => (
                        <th key={key} className="text-right py-2 px-2">
                          <button
                            onClick={() => toggleTeamSort(key)}
                            className={`font-mono-tabular hover:text-white transition-colors whitespace-nowrap ${
                              teamSort.key === key ? 'text-sky-400 font-bold' : ''
                            }`}
                          >
                            {label}
                          </button>
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {teamRankings.map((row, idx) => {
                    const isMine = row.team.id === userTeamId;
                    const rankBadgeClass = (rk: number) =>
                      rk <= 5
                        ? 'text-emerald-400 font-bold'
                        : rk <= 12
                          ? 'text-amber-400 font-semibold'
                          : rk >= Math.max(20, teams.length - 7)
                            ? 'text-red-400'
                            : 'text-slate-300';
                    return (
                      <tr key={row.team.id} className={`hover:bg-white/[0.03] ${isMine ? 'bg-amber-500/[0.08]' : ''}`}>
                        <td className="py-2 pr-3 font-mono-tabular tabular-nums text-slate-400">{idx + 1}</td>
                        <td className="py-2 pr-4 font-semibold text-white whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="w-5 h-4 rounded text-[9px] font-display font-bold flex items-center justify-center text-white shrink-0"
                              style={{ backgroundColor: row.team.primaryColor }}
                            >
                              {row.team.abbr}
                            </span>
                            <span>
                              {row.team.city} {row.team.name}
                            </span>
                          </span>
                        </td>
                        <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300 whitespace-nowrap">
                          {row.team.wins}-{row.team.losses}
                          {row.team.ties > 0 ? `-${row.team.ties}` : ''}
                        </td>

                        {teamRankMode === 'COMBINED' && (
                          <>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                              #{row.ovrRank}
                            </td>
                            <td className={`text-right py-2 px-2 font-mono-tabular tabular-nums ${rankBadgeClass(row.offRank)}`}>
                              #{row.offRank}
                            </td>
                            <td className={`text-right py-2 px-2 font-mono-tabular tabular-nums ${rankBadgeClass(row.defRank)}`}>
                              #{row.defRank}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white">
                              {row.gp > 0 ? row.ppg.toFixed(1) : `${row.offRating} OVR`}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                              {row.gp > 0 ? row.papg.toFixed(1) : `${row.defRating} OVR`}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-amber-400">
                              {row.gp > 0 ? row.offYpg.toFixed(0) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-sky-400">
                              {row.boxGamesDefended > 0 ? row.defYpg.toFixed(0) : '—'}
                            </td>
                            <td
                              className={`text-right py-2 px-2 font-mono-tabular tabular-nums font-semibold ${
                                row.diff > 0 ? 'text-emerald-400' : row.diff < 0 ? 'text-red-400' : 'text-slate-400'
                              }`}
                            >
                              {row.diff > 0 ? `+${row.diff}` : row.diff}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                              {row.sacks}
                            </td>
                            <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-emerald-400">
                              {row.takeaways}
                            </td>
                          </>
                        )}

                        {teamRankMode === 'OFFENSE' && (
                          <>
                            <td className={`text-right py-2 px-2 font-mono-tabular tabular-nums ${rankBadgeClass(row.offRank)}`}>
                              #{row.offRank}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                              {row.gp > 0 ? row.ppg.toFixed(1) : `${row.offRating} OVR`}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-amber-400 font-semibold">
                              {row.gp > 0 ? row.offYpg.toFixed(1) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                              {row.gp > 0 ? row.passYpg.toFixed(1) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                              {row.gp > 0 ? row.rushYpg.toFixed(1) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-200">
                              {row.pf}
                            </td>
                            <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-slate-400">
                              {row.totalYds.toLocaleString()}
                            </td>
                          </>
                        )}

                        {teamRankMode === 'DEFENSE' && (
                          <>
                            <td className={`text-right py-2 px-2 font-mono-tabular tabular-nums ${rankBadgeClass(row.defRank)}`}>
                              #{row.defRank}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-white font-semibold">
                              {row.gp > 0 ? row.papg.toFixed(1) : `${row.defRating} OVR`}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-sky-400 font-semibold">
                              {row.boxGamesDefended > 0 ? row.defYpg.toFixed(1) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                              {row.boxGamesDefended > 0 ? row.defPassYpg.toFixed(1) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-300">
                              {row.boxGamesDefended > 0 ? row.defRushYpg.toFixed(1) : '—'}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-slate-200">
                              {row.pa}
                            </td>
                            <td className="text-right py-2 px-2 font-mono-tabular tabular-nums text-amber-400">
                              {row.sacks}
                            </td>
                            <td className="text-right py-2 pl-2 font-mono-tabular tabular-nums text-emerald-400 font-semibold">
                              {row.takeaways}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
