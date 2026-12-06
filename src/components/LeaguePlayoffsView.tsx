import React, { useMemo, useState } from 'react';
import { Calendar, Newspaper, Play, Trophy } from 'lucide-react';
import { TROPHY_IMAGE_URL } from '../data/nfl2026Teams';
import { ChampionRecord, NewsItem, Player, SavedLiveGameState, ScheduledGame, Team } from '../types/nfl';
import { computeConferenceSeeds, getTeamRatings } from '../utils/franchiseEngine';

interface LeaguePlayoffsViewProps {
  teams: Team[];
  players: Player[];
  userTeamId: string;
  currentWeek: number;
  schedule: ScheduledGame[];
  news: NewsItem[];
  champions: ChampionRecord[];
  pausedGame?: SavedLiveGameState | null;
  onPlayGame: (game: ScheduledGame) => void;
  onSimGame: (game: ScheduledGame) => void;
  onAdvanceWeek: () => void;
  onStartNewSeason: () => void;
}

type LeagueTab = 'SCHEDULE' | 'STANDINGS' | 'PLAYOFFS' | 'NEWS';

export const LeaguePlayoffsView: React.FC<LeaguePlayoffsViewProps> = ({
  teams,
  players,
  userTeamId,
  currentWeek,
  schedule,
  news,
  champions,
  pausedGame,
  onPlayGame,
  onSimGame,
  onAdvanceWeek,
  onStartNewSeason,
}) => {
  const [tab, setTab] = useState<LeagueTab>(currentWeek >= 19 ? 'PLAYOFFS' : 'PLAYOFFS');
  const [selectedWeek, setSelectedWeek] = useState<number>(currentWeek);

  const teamMap = useMemo(() => {
    const m = new Map<string, Team>();
    teams.forEach((t) => m.set(t.id, t));
    return m;
  }, [teams]);

  const afcSeeds = useMemo(() => computeConferenceSeeds(teams, 'AFC'), [teams]);
  const nfcSeeds = useMemo(() => computeConferenceSeeds(teams, 'NFC'), [teams]);

  const weekGames = useMemo(
    () => schedule.filter((g) => g.week === selectedWeek),
    [schedule, selectedWeek]
  );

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
            Begin 2027–2028 Offseason &amp; New Season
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
                <div className="text-xs text-amber-400 font-semibold">NFL POSTSEASON &amp; SUPER BOWL LXI</div>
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

          {/* Projected / Final Playoff Picture */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(
              [
                ['AFC Playoff Picture (Top 7)', afcSeeds],
                ['NFC Playoff Picture (Top 7)', nfcSeeds],
              ] as const
            ).map(([title, seeds]) => (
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
              </div>
            ))}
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
                          <th className="text-right py-2 px-4">DIFF</th>
                        </tr>
                      </thead>
                      <tbody>
                        {divTeams.map((t) => {
                          const rat = getTeamRatings(t, players);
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
    </div>
  );
};
