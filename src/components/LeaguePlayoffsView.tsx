import React, { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, CheckCircle2, Flame, Newspaper, Play, Shuffle, Trophy } from 'lucide-react';
import { TROPHY_IMAGE_URL } from '../data/nfl2026Teams';
import {
  ChampionRecord,
  NewsItem,
  Player,
  ProBowlSeasonRecord,
  SavedLiveGameState,
  ScheduledGame,
  SeasonAwardsRecord,
  Team,
} from '../types/nfl';
import {
  computeConferenceSeeds,
  computeLeagueTeamRankings,
  computeNflPlayersOfWeek,
  computeNflPowerRankings,
  getTeamRatings,
  selectSeasonAwards,
} from '../utils/franchiseEngine';

interface LeaguePlayoffsViewProps {
  teams: Team[];
  players: Player[];
  userTeamId: string;
  seasonYear: number;
  currentWeek: number;
  schedule: ScheduledGame[];
  news: NewsItem[];
  champions: ChampionRecord[];
  proBowlBySeason: ProBowlSeasonRecord[];
  seasonAwards: SeasonAwardsRecord[];
  superBowlVenue?: string;
  superBowlCity?: string;
  initialTab?: LeagueTab;
  pausedGame?: SavedLiveGameState | null;
  onPlayGame: (game: ScheduledGame) => void;
  onSimGame: (game: ScheduledGame) => void;
  onAdvanceWeek: () => void;
  onStartNewSeason: () => void;
  onToggleProBowlPlayer?: (seasonYear: number, playerId: string) => void;
  onRandomizeSchedule?: () => void;
}

type LeagueTab = 'SCHEDULE' | 'STANDINGS' | 'POWER_RANKINGS' | 'PLAYOFFS' | 'AWARDS' | 'PRO_BOWL' | 'NEWS';

export const LeaguePlayoffsView: React.FC<LeaguePlayoffsViewProps> = ({
  teams,
  players,
  userTeamId,
  seasonYear,
  currentWeek,
  schedule,
  news,
  champions,
  proBowlBySeason,
  seasonAwards,
  superBowlVenue = 'SoFi Stadium',
  superBowlCity = 'Inglewood, CA',
  initialTab,
  pausedGame,
  onPlayGame,
  onSimGame,
  onAdvanceWeek,
  onStartNewSeason,
  onToggleProBowlPlayer,
  onRandomizeSchedule,
}) => {
  const [tab, setTab] = useState<LeagueTab>(initialTab ?? 'PLAYOFFS');
  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    }
  }, [initialTab]);
  const [selectedWeek, setSelectedWeek] = useState<number>(currentWeek);
  const [selectedProBowlYear, setSelectedProBowlYear] = useState<number>(
    proBowlBySeason[0]?.seasonYear ?? seasonYear
  );
  const [selectedAwardsYear, setSelectedAwardsYear] = useState<number>(
    seasonAwards[0]?.seasonYear ?? seasonYear
  );
  const [ballotSearch, setBallotSearch] = useState('');

  const teamMap = useMemo(() => {
    const m = new Map<string, Team>();
    teams.forEach((t) => m.set(t.id, t));
    return m;
  }, [teams]);

  const afcSeeds = useMemo(() => computeConferenceSeeds(teams, 'AFC'), [teams]);
  const nfcSeeds = useMemo(() => computeConferenceSeeds(teams, 'NFC'), [teams]);
  const teamRankMap = useMemo(() => {
    const map = new Map<string, { offRank: number; defRank: number; ovrRank: number }>();
    computeLeagueTeamRankings(teams, players, schedule).forEach((r) => {
      map.set(r.team.id, { offRank: r.offRank, defRank: r.defRank, ovrRank: r.ovrRank });
    });
    return map;
  }, [teams, players, schedule]);

  const powerRankings = useMemo(
    () => computeNflPowerRankings(teams, players, schedule),
    [teams, players, schedule]
  );

  const weeklyStars = useMemo(
    () => computeNflPlayersOfWeek(teams, players),
    [teams, players]
  );

  const weekGames = useMemo(
    () => schedule.filter((g) => g.week === selectedWeek),
    [schedule, selectedWeek]
  );

  const weekByeTeams = useMemo(() => {
    if (selectedWeek > 18) return [];
    const activeIds = new Set<string>();
    weekGames.forEach((g) => {
      activeIds.add(g.homeTeamId);
      activeIds.add(g.awayTeamId);
    });
    return teams.filter((t) => !activeIds.has(t.id));
  }, [selectedWeek, weekGames, teams]);

  const playoffGames = useMemo(
    () => schedule.filter((g) => g.week >= 19),
    [schedule]
  );

  const superBowl = playoffGames.find((g) => g.week === 22);
  const superBowlFinished = superBowl?.played ?? false;

  const weekLabel = (w: number) => {
    if (w <= 18) return `Week ${w}`;
    if (w === 19) return 'Wild Card';
    if (w === 20) return 'Divisional';
    if (w === 21) return 'Conf. Championships';
    return 'Super Bowl LXI';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            League Schedule, Playoff Bracket &amp; Super Bowl LXI
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Track all {teams.length} NFL franchises, AFC/NFC playoff seeding, weekly league discipline wire, and the road to the Lombardi Trophy.
          </p>
        </div>

        {superBowlFinished ? (
          <button
            onClick={onStartNewSeason}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
          >
            Continue to Post-Super Bowl Free Agency →
          </button>
        ) : (
          <button
            onClick={onAdvanceWeek}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
          >
            Simulate {weekLabel(currentWeek)} &amp; Advance
          </button>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10 w-fit">
        {(
          [
            ['PLAYOFFS', 'Playoffs & Super Bowl'],
            ['POWER_RANKINGS', 'Power Rankings & Weekly Stars'],
            ['AWARDS', `Season Awards (${seasonAwards.length})`],
            ['PRO_BOWL', `Pro Bowl Honors (${proBowlBySeason.length})`],
            ['STANDINGS', `${teams.length}-Team Standings`],
            ['SCHEDULE', 'Weekly Schedule'],
            ['NEWS', `League Wire (${news.length})`],
          ] as [LeagueTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* PLAYOFFS & SUPER BOWL HUB */}
      {tab === 'PLAYOFFS' && (
        <div className="space-y-6">
          {/* Super Bowl Feature Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl bg-[#131A26] border border-white/10 overflow-hidden items-stretch">
            <div className="lg:col-span-4 bg-[#070A10] flex items-center justify-center p-6">
              <img
                src={TROPHY_IMAGE_URL}
                alt="Championship Trophy"
                referrerPolicy="no-referrer"
                className="w-52 h-52 object-cover rounded-xl border border-white/10"
              />
            </div>
            <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs text-amber-400 font-semibold">
                  NFL POSTSEASON &amp; SUPER BOWL LXI · HOSTED AT {superBowlVenue} ({superBowlCity})
                </div>
                <h2 className="font-display font-extrabold text-3xl text-white mt-1">
                  {superBowl
                    ? `${teamMap.get(superBowl.awayTeamId)?.city} ${teamMap.get(superBowl.awayTeamId)?.name} vs ${teamMap.get(superBowl.homeTeamId)?.city} ${teamMap.get(superBowl.homeTeamId)?.name}`
                    : currentWeek >= 19
                      ? `Postseason In Progress — ${weekLabel(currentWeek)}`
                      : `Regular Season Week ${currentWeek} of 18`}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  {superBowl
                    ? superBowl.played
                      ? `Final Score: ${teamMap.get(superBowl.awayTeamId)?.abbr} ${superBowl.awayScore} — ${teamMap.get(superBowl.homeTeamId)?.abbr} ${superBowl.homeScore}`
                      : 'Both Conference Champions collide for the Lombardi Trophy. Play visually with full quarters and overtime!'
                    : 'Top 7 teams from both AFC and NFC qualify. #1 seeds earn a Wild Card bye.'}
                </p>
              </div>

              {superBowl && !superBowl.played && (
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => onPlayGame(superBowl)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {pausedGame?.gameId === superBowl.id
                      ? `Continue Super Bowl LXI (${pausedGame.awayScore}–${pausedGame.homeScore})`
                      : 'Play Super Bowl LXI'}
                  </button>
                  <button
                    onClick={() => onSimGame(superBowl)}
                    className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold"
                  >
                    Sim Super Bowl
                  </button>
                </div>
              )}

              {champions.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-1">
                  <div className="text-xs text-slate-400 font-semibold">Championship History</div>
                  {champions.map((c, idx) => {
                    const winT = teamMap.get(c.winnerTeamId);
                    const loseT = teamMap.get(c.loserTeamId);
                    return (
                      <div key={idx} className="text-xs text-slate-200 flex items-center gap-2">
                        <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {c.seasonYear} Champion: <strong>{winT?.city} {winT?.name}</strong> ({c.winnerScore}–{c.loserScore} over {loseT?.abbr}) · MVP: {c.mvpName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Active Playoff Matchups OR Projected 14-Team Seeds */}
          {playoffGames.length > 0 && (
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
              <h3 className="font-display font-bold text-2xl text-white">Playoff Bracket Matchups</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {playoffGames.map((g) => {
                  const home = teamMap.get(g.homeTeamId)!;
                  const away = teamMap.get(g.awayTeamId)!;
                  return (
                    <div key={g.id} className="rounded-lg bg-[#0B0F17] border border-white/10 p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-amber-400 font-semibold">
                        <span>{g.roundName}</span>
                        <span>{g.played ? (g.overtime ? 'FINAL/OT' : 'FINAL') : 'UPCOMING'}</span>
                      </div>
                      <div className="space-y-1.5 text-sm">
                        <div className="flex justify-between items-center">
                          <span className="font-medium text-white">
                            {away.city} {away.name}
                          </span>
                          <span className="font-mono-tabular font-bold text-white">{g.played ? g.awayScore : '-'}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="font-medium text-white">
                            {home.city} {home.name}
                          </span>
                          <span className="font-mono-tabular font-bold text-white">{g.played ? g.homeScore : '-'}</span>
                        </div>
                      </div>
                      {!g.played && (
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => onPlayGame(g)}
                            className="flex-1 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                          >
                            {pausedGame?.gameId === g.id
                              ? `Continue (${pausedGame.awayScore}–${pausedGame.homeScore})`
                              : 'Play Game'}
                          </button>
                          <button
                            onClick={() => onSimGame(g)}
                            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                          >
                            Sim
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* User Playoff Path Status + Projected 14-Team Picture & In The Hunt Bubble */}
          {(() => {
            const userSeed = [...afcSeeds, ...nfcSeeds].find((s) => s.teamId === userTeamId);
            const userTeamObj = teamMap.get(userTeamId);
            const userDiff = userTeamObj ? userTeamObj.pf - userTeamObj.pa : 0;
            return (
              <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-amber-400">
                    {userTeamObj?.city} {userTeamObj?.name} Postseason Standing
                  </div>
                  <div className="text-slate-300 mt-0.5">
                    {userSeed
                      ? `Currently holding #${userSeed.seed} Seed (${userSeed.seed === 1 ? 'First-Round Bye & Home Field' : userSeed.isDivisionWinner ? 'Division Title & Wild Card Host' : 'Wild Card Road Berth'})`
                      : `Outside the Top 7 cutoff (${userTeamObj?.conference ?? 'AFC'}) — chase a Division lead or top 7 Win %`}
                  </div>
                </div>
                <div className="flex items-center gap-4 font-mono-tabular">
                  <span>
                    Record:{' '}
                    <strong className="text-white">
                      {userTeamObj?.wins ?? 0}-{userTeamObj?.losses ?? 0}
                      {userTeamObj?.ties ? `-${userTeamObj.ties}` : ''}
                    </strong>
                  </span>
                  <span>
                    Point Diff:{' '}
                    <strong className={userDiff >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                      {userDiff >= 0 ? `+${userDiff}` : userDiff}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(
              [
                ['AFC Playoff Picture (Top 7)', 'AFC', afcSeeds],
                ['NFC Playoff Picture (Top 7)', 'NFC', nfcSeeds],
              ] as const
            ).map(([title, conf, seeds]) => {
              const seededIds = new Set(seeds.map((s) => s.teamId));
              const inTheHunt = teams
                .filter((t) => t.conference === conf && !seededIds.has(t.id))
                .sort((a, b) => {
                  const ga = Math.max(1, a.wins + a.losses + a.ties);
                  const gb = Math.max(1, b.wins + b.losses + b.ties);
                  const wa = (a.wins + a.ties * 0.5) / ga;
                  const wb = (b.wins + b.ties * 0.5) / gb;
                  return wb - wa || b.pf - b.pa - (a.pf - a.pa);
                })
                .slice(0, 3);
              return (
                <div key={title} className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                  <h3 className="font-display font-bold text-xl text-white">{title}</h3>
                  <div className="space-y-2">
                    {seeds.map((s) => {
                      const t = teamMap.get(s.teamId)!;
                      return (
                        <div
                          key={s.teamId}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                            t.id === userTeamId
                              ? 'bg-amber-500/10 border-amber-400/50'
                              : 'bg-[#0B0F17] border-white/5'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono-tabular text-xs font-bold text-amber-400 w-5">
                              #{s.seed}
                            </span>
                            <span
                              className="w-7 h-7 rounded flex items-center justify-center font-display font-bold text-xs text-white"
                              style={{ backgroundColor: t.primaryColor }}
                            >
                              {t.abbr}
                            </span>
                            <div>
                              <div className="text-sm font-medium text-white">
                                {t.city} {t.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {s.seed === 1 ? 'First-Round Bye' : s.isDivisionWinner ? `${t.division} Leader` : 'Wild Card'}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-tabular text-sm font-semibold text-white">{s.recordLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                  {inTheHunt.length > 0 && (
                    <div className="pt-3 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        In The Hunt (Bubble #8–#10)
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        {inTheHunt.map((ht, idx) => (
                          <div
                            key={ht.id}
                            className={`rounded-lg px-2.5 py-1.5 border flex items-center justify-between ${
                              ht.id === userTeamId
                                ? 'bg-amber-500/10 border-amber-400/45 text-white'
                                : 'bg-[#0B0F17] border-white/5 text-slate-300'
                            }`}
                          >
                            <span className="font-semibold">
                              #{8 + idx} {ht.abbr}
                            </span>
                            <span className="font-mono-tabular text-slate-400">
                              {ht.wins}-{ht.losses}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 32-TEAM STANDINGS */}
      {tab === 'STANDINGS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {(['AFC', 'NFC'] as const).map((conf) => (
            <div key={conf} className="space-y-4">
              {(['East', 'North', 'South', 'West'] as const).map((div) => {
                const divTeams = teams
                  .filter((t) => t.conference === conf && t.division === div)
                  .sort((a, b) => b.wins - a.wins || b.pf - b.pa - (a.pf - a.pa));
                return (
                  <div key={div} className="rounded-xl bg-[#131A26] border border-white/10 overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#0E141E] border-b border-white/10 font-display font-bold text-base text-white">
                      {conf} {div}
                    </div>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/5">
                          <th className="text-left py-2 px-4">Team</th>
                          <th className="text-right py-2 px-2">OVR</th>
                          <th className="text-right py-2 px-2">W</th>
                          <th className="text-right py-2 px-2">L</th>
                          <th className="text-right py-2 px-2">T</th>
                          <th className="text-right py-2 px-2">OFF RK</th>
                          <th className="text-right py-2 px-2">DEF RK</th>
                          <th className="text-right py-2 px-4">DIFF</th>
                        </tr>
                      </thead>
                      <tbody>
                        {divTeams.map((t) => {
                          const rat = getTeamRatings(t, players);
                          const rk = teamRankMap.get(t.id);
                          const diff = t.pf - t.pa;
                          return (
                            <tr
                              key={t.id}
                              className={`border-b border-white/5 ${
                                t.id === userTeamId ? 'bg-amber-500/10' : ''
                              }`}
                            >
                              <td className="py-2 px-4 font-medium text-white">
                                {t.city} {t.name}
                              </td>
                              <td className="py-2 px-2 text-right font-mono-tabular text-amber-400">{rat.ovr}</td>
                              <td className="py-2 px-2 text-right font-mono-tabular text-white">{t.wins}</td>
                              <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">{t.losses}</td>
                              <td className="py-2 px-2 text-right font-mono-tabular text-slate-400">{t.ties}</td>
                              <td className="py-2 px-2 text-right font-mono-tabular text-amber-300">
                                {rk ? `#${rk.offRank}` : '—'}
                              </td>
                              <td className="py-2 px-2 text-right font-mono-tabular text-sky-300">
                                {rk ? `#${rk.defRank}` : '—'}
                              </td>
                              <td
                                className={`py-2 px-4 text-right font-mono-tabular ${
                                  diff >= 0 ? 'text-emerald-400' : 'text-red-400'
                                }`}
                              >
                                {diff >= 0 ? `+${diff}` : diff}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* WEEKLY SCHEDULE */}
      {tab === 'SCHEDULE' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#131A26] border border-white/10 px-4 py-3">
            <div className="text-xs text-slate-300">
              Schedules &amp; bye weeks automatically randomize every new season.
            </div>
            {onRandomizeSchedule && (
              <button
                type="button"
                onClick={onRandomizeSchedule}
                disabled={currentWeek > 1 || schedule.some((g) => g.played && !g.isPlayoff)}
                title={
                  currentWeek > 1 || schedule.some((g) => g.played && !g.isPlayoff)
                    ? 'Available in Week 1 before regular-season games are played (next full randomization occurs automatically next season)'
                    : 'Re-roll all 18 weeks of matchups and bye weeks'
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-400/35 text-amber-300 text-xs font-semibold"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Randomize {seasonYear} Schedule &amp; Bye Weeks
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
            {Array.from({ length: Math.max(18, currentWeek) }, (_, i) => i + 1).map((w) => (
              <button
                key={w}
                onClick={() => setSelectedWeek(w)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular whitespace-nowrap border ${
                  selectedWeek === w
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                    : w === currentWeek
                      ? 'bg-[#131A26] border-amber-500/40 text-amber-300'
                      : 'bg-[#131A26] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {weekLabel(w)}
              </button>
            ))}
          </div>

          {selectedWeek <= 18 && weekByeTeams.length > 0 && (
            <div className="rounded-xl bg-[#131A26] border border-white/10 px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-amber-400">
                Week {selectedWeek} Bye Teams ({weekByeTeams.length}):
              </span>
              {weekByeTeams.map((t) => (
                <span
                  key={t.id}
                  className={`px-2 py-0.5 rounded font-mono-tabular ${
                    t.id === userTeamId
                      ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold'
                      : 'bg-[#0B0F17] border border-white/10 text-slate-300'
                  }`}
                >
                  {t.abbr} · {t.city} {t.name}
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {weekGames.map((g) => {
              const away = teamMap.get(g.awayTeamId)!;
              const home = teamMap.get(g.homeTeamId)!;
              const involvesUser = away.id === userTeamId || home.id === userTeamId;
              return (
                <div
                  key={g.id}
                  className={`rounded-xl p-4 border space-y-3 ${
                    involvesUser ? 'bg-[#172030] border-amber-400/50' : 'bg-[#131A26] border-white/10'
                  }`}
                >
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>{g.roundName ?? `Week ${g.week}`}</span>
                    <span>{g.played ? (g.overtime ? 'FINAL / OT' : 'FINAL') : 'Scheduled'}</span>
                  </div>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white">
                        {away.city} {away.name}
                      </span>
                      <span className="font-mono-tabular font-bold text-white">{g.played ? g.awayScore : '-'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white">
                        {home.city} {home.name}
                      </span>
                      <span className="font-mono-tabular font-bold text-white">{g.played ? g.homeScore : '-'}</span>
                    </div>
                  </div>
                  {!g.played && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => onPlayGame(g)}
                        className="flex-1 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                      >
                        {pausedGame?.gameId === g.id
                          ? `Continue (${pausedGame.awayScore}–${pausedGame.homeScore})`
                          : 'Play Matchup'}
                      </button>
                      <button
                        onClick={() => onSimGame(g)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                      >
                        Sim
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PRO BOWL HONORS (GAME RETIRED, PLAYERS STILL CHOSEN) */}
      {tab === 'PRO_BOWL' && (() => {
        const activeRecord =
          proBowlBySeason.find((r) => r.seasonYear === selectedProBowlYear) ?? proBowlBySeason[0] ?? null;
        const selectedIds = new Set(activeRecord?.selections.map((s) => s.playerId) ?? []);
        const q = ballotSearch.trim().toLowerCase();
        const ballotCandidates = players
          .filter((p) => p.teamId !== null && (!q || p.name.toLowerCase().includes(q)))
          .sort((a, b) => b.ovr - a.ovr)
          .slice(0, 24);

        return (
          <div className="space-y-5">
            <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-amber-400 font-semibold flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" />
                  PRO BOWL GAME RETIRED · ANNUAL PLAYER HONORS
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  Annual AFC &amp; NFC Pro Bowl Selections
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  The on-field Pro Bowl exhibition game has been retired from the NFL calendar, while the league and fans still elect Pro Bowl players every season for career legacy and Hall of Fame voting.
                </p>
              </div>
              {proBowlBySeason.length > 0 && (
                <select
                  value={activeRecord?.seasonYear ?? seasonYear}
                  onChange={(e) => setSelectedProBowlYear(Number(e.target.value))}
                  className="rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-xs text-white"
                >
                  {proBowlBySeason.map((rec) => (
                    <option key={rec.seasonYear} value={rec.seasonYear}>
                      {rec.seasonYear} Pro Bowl Class ({rec.selections.length} Players)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!activeRecord ? (
              <div className="rounded-xl bg-[#131A26] border border-white/10 p-8 text-center space-y-2">
                <Award className="w-8 h-8 text-amber-400 mx-auto" />
                <div className="font-display font-bold text-xl text-white">
                  {seasonYear} Pro Bowl Voting Opens After Week 18
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Finish the 18-week regular season or Super Bowl to reveal this season&apos;s AFC &amp; NFC Pro Bowl selections.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {(['AFC', 'NFC'] as const).map((conf) => {
                    const list = activeRecord.selections.filter((s) => s.conference === conf);
                    return (
                      <div key={conf} className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <h3 className="font-display font-bold text-xl text-white">
                            {activeRecord.seasonYear} {conf} Pro Bowl Roster
                          </h3>
                          <span className="text-xs font-mono-tabular text-amber-400">
                            {list.length} Selected
                          </span>
                        </div>
                        <div className="divide-y divide-white/5 max-h-[380px] overflow-y-auto">
                          {list.map((s) => (
                            <div
                              key={s.playerId}
                              className="py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono-tabular font-bold text-amber-400 w-7">
                                  {s.position}
                                </span>
                                <span className="font-mono-tabular text-slate-400 w-9">{s.teamAbbr}</span>
                                <span className="font-semibold text-white truncate">{s.playerName}</span>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className="font-mono-tabular text-slate-400">{s.statSummary}</span>
                                <span className="font-mono-tabular font-bold text-emerald-400">{s.ovr}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {onToggleProBowlPlayer && activeRecord.seasonYear === proBowlBySeason[0]?.seasonYear && (
                  <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-lg text-white">
                          Choose / Customize {activeRecord.seasonYear} Pro Bowl Players
                        </h3>
                        <p className="text-xs text-slate-400">
                          Click any active player to add or remove their Pro Bowl selection for {activeRecord.seasonYear}.
                        </p>
                      </div>
                      <input
                        type="text"
                        value={ballotSearch}
                        onChange={(e) => setBallotSearch(e.target.value)}
                        placeholder="Search player to add/remove..."
                        className="rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 w-60"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-[260px] overflow-y-auto">
                      {ballotCandidates.map((p) => {
                        const picked = selectedIds.has(p.id);
                        const tm = p.teamId ? teamMap.get(p.teamId) : null;
                        return (
                          <button
                            key={p.id}
                            onClick={() => onToggleProBowlPlayer(activeRecord.seasonYear, p.id)}
                            className={`text-left rounded-lg px-3 py-2 border text-xs flex items-center justify-between transition-colors ${
                              picked
                                ? 'bg-amber-500/15 border-amber-400 text-white'
                                : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="font-semibold truncate">
                                {p.position} {p.name}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono-tabular">
                                {tm?.abbr ?? 'FA'} · {p.ovr} OVR
                              </div>
                            </div>
                            {picked ? (
                              <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                            ) : (
                              <span className="text-[11px] text-amber-400 font-semibold shrink-0">+ Pick</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* SEASON AWARDS & PROGRESSION REWARDS (MVP, COTY, OPOY, DPOY, ROY, OROY, DROY, CPOY) */}
      {tab === 'AWARDS' && (() => {
        const livePreview = selectSeasonAwards(teams, players, seasonYear, false);
        const hasCurrentFinalized = seasonAwards.some((r) => r.seasonYear === seasonYear);
        const availableRecords: SeasonAwardsRecord[] = hasCurrentFinalized
          ? seasonAwards
          : [livePreview, ...seasonAwards];
        const activeRecord =
          availableRecords.find((r) => r.seasonYear === selectedAwardsYear) ?? availableRecords[0];

        return (
          <div className="space-y-5">
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  {activeRecord.finalized
                    ? `${activeRecord.seasonYear} Official AP & NFL Season Honors · Rewards Applied`
                    : `${activeRecord.seasonYear} Live Regular-Season Award Race · Locks After Week 18`}
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  NFL Season Awards &amp; Progression Rewards
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Winners receive permanent rating &amp; awareness breakouts, Hall of Fame legacy bonuses, and Coach of the Year franchise capital + fan interest boosts when Week 18 concludes.
                </p>
              </div>
              <select
                value={activeRecord.seasonYear}
                onChange={(e) => setSelectedAwardsYear(Number(e.target.value))}
                className="rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-xs text-white font-mono-tabular"
              >
                {availableRecords.map((rec) => (
                  <option key={rec.seasonYear} value={rec.seasonYear}>
                    {rec.seasonYear} {rec.finalized ? 'Official Winners' : 'Projected Leaders'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {activeRecord.awards.map((item) => {
                const tm = teamMap.get(item.teamId);
                const isUserClub = item.teamId === userTeamId;
                return (
                  <div
                    key={item.award}
                    className={`rounded-xl bg-[#131A26] border overflow-hidden flex flex-col justify-between ${
                      isUserClub ? 'border-amber-400/60' : 'border-white/10'
                    }`}
                  >
                    <div
                      className="h-1 w-full"
                      style={{ backgroundColor: tm?.primaryColor ?? '#F59E0B' }}
                    />
                    <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-wider">
                          <span className="text-amber-400 font-bold">{item.shortLabel}</span>
                          <span className="text-slate-400">
                            {activeRecord.finalized ? 'Winner' : 'Leader'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{item.title}</div>
                        <div className="font-display font-extrabold text-2xl text-white mt-2">
                          {item.recipientName}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs">
                          <span
                            className="px-2 py-0.5 rounded font-display font-bold text-white"
                            style={{ backgroundColor: tm?.primaryColor ?? '#1E293B' }}
                          >
                            {item.teamAbbr}
                          </span>
                          <span className="text-slate-300 font-medium">
                            {item.roleOrPos} · {item.teamName}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/10 space-y-1.5">
                        <div className="text-xs font-mono-tabular text-slate-200">
                          {item.statSummary}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-emerald-400 font-semibold">
                          Reward: {item.rewardSummary}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* LEAGUE WIRE */}
      {tab === 'NEWS' && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-2xl text-white">League News &amp; Discipline Wire</h2>
          </div>
          {news.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">No league news logged yet. Play or simulate weeks to generate stories.</p>
          ) : (
            <div className="divide-y divide-white/5">
              {news.map((item) => (
                <div key={item.id} className="py-3 flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-tabular text-amber-400">Week {item.week}</span>
                    <span className="text-slate-500">·</span>
                    <span
                      className={
                        item.category === 'SUSPENSION'
                          ? 'text-red-400 font-semibold'
                          : item.category === 'INJURY'
                            ? 'text-orange-400 font-semibold'
                            : item.category === 'OWNER'
                              ? 'text-sky-400 font-semibold'
                              : item.category === 'EXPANSION'
                                ? 'text-amber-400 font-semibold'
                                : item.category === 'TRADE'
                                  ? 'text-purple-400 font-semibold'
                                  : item.category === 'DRAFT'
                                    ? 'text-amber-300 font-semibold'
                                    : 'text-emerald-400 font-semibold'
                      }
                    >
                      {item.category}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-white">{item.headline}</div>
                  <p className="text-xs text-slate-400">{item.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* NFL POWER RANKINGS & PLAYERS OF THE WEEK */}
      {tab === 'POWER_RANKINGS' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    AFC &amp; NFC Players of the Week ({weekLabel(currentWeek)})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Live conference leaders ranked by season production, efficiency, and team wins.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {weeklyStars.map((st) => (
                <div
                  key={`${st.conference}_${st.side}`}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-mono-tabular font-bold text-amber-400 uppercase tracking-wider">
                    {st.conference} {st.side === 'OFFENSE' ? 'Offensive' : 'Defensive'} POTW
                  </div>
                  <div className="font-display font-bold text-xl text-white leading-tight">
                    #{st.player.jersey} {st.player.name}
                  </div>
                  <div className="text-xs text-slate-300">
                    {st.team.city} {st.team.name} · {st.player.position} ({st.player.ovr} OVR)
                  </div>
                  <div className="text-[11px] font-mono-tabular text-emerald-400 pt-1 border-t border-white/5">
                    {st.statLine}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-2xl text-white">
                  Official {seasonYear} NFL Power Rankings (All {teams.length} Clubs)
                </h2>
                <p className="text-xs text-slate-400">
                  Composite ranking combining roster OVR, win percentage, and net point differential.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="text-left py-2.5 px-3">RK</th>
                    <th className="text-left py-2.5 px-3">Franchise</th>
                    <th className="text-center py-2.5 px-3">Conf</th>
                    <th className="text-center py-2.5 px-3">Record</th>
                    <th className="text-center py-2.5 px-3">OVR</th>
                    <th className="text-center py-2.5 px-3">OFF / DEF</th>
                    <th className="text-right py-2.5 px-3">PD</th>
                    <th className="text-right py-2.5 px-3">Score</th>
                    <th className="text-right py-2.5 px-3">Contender Tier</th>
                  </tr>
                </thead>
                <tbody>
                  {powerRankings.map((entry) => {
                    const isUser = entry.team.id === userTeamId;
                    return (
                      <tr
                        key={entry.team.id}
                        className={`border-b border-white/5 ${
                          isUser ? 'bg-amber-500/10' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono-tabular font-bold text-amber-400">
                          #{entry.rank}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-white">
                          {entry.team.city} {entry.team.name}
                          {isUser && <span className="ml-2 text-xs text-amber-400">(You)</span>}
                        </td>
                        <td className="py-2.5 px-3 text-center text-xs text-slate-300">
                          {entry.team.conference} {entry.team.division}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono-tabular text-white">
                          {entry.team.wins}-{entry.team.losses}{entry.team.ties ? `-${entry.team.ties}` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono-tabular font-bold text-sky-300">
                          {entry.ovr}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono-tabular text-xs text-slate-300">
                          #{entry.offRank} / #{entry.defRank}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono-tabular font-semibold ${
                            entry.pointDiff > 0
                              ? 'text-emerald-400'
                              : entry.pointDiff < 0
                                ? 'text-red-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {entry.pointDiff > 0 ? `+${entry.pointDiff}` : entry.pointDiff}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-white">
                          {entry.powerScore.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs">
                          <span
                            className={
                              entry.tierLabel === 'Super Bowl Contender'
                                ? 'text-emerald-400 font-semibold'
                                : entry.tierLabel === 'Playoff Mix'
                                  ? 'text-amber-300 font-medium'
                                  : entry.tierLabel === 'In The Hunt'
                                    ? 'text-sky-300'
                                    : 'text-slate-400'
                            }
                          >
                            {entry.tierLabel}
                          </span>
                        </td>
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
