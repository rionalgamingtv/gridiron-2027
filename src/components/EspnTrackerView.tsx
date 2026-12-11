import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Newspaper, Radio, RefreshCw, Tv } from 'lucide-react';
import { LeagueMode } from '../types/nfl';
import {
  EspnFakeNewsItem,
  EspnScoreGame,
  EspnSport,
  EspnWireSnapshot,
} from '../utils/espnTrackerEngine';

interface EspnTickerStripProps {
  wire: EspnWireSnapshot;
  leagueMode: LeagueMode;
  isOnTrackerTab: boolean;
  onRandomize: () => void;
  onOpenFullTracker: () => void;
}

const SPORT_ACCENT: Record<EspnSport, string> = {
  NFL: 'text-amber-400',
  MLB: 'text-emerald-400',
  NBA: 'text-orange-400',
  NCAA: 'text-sky-400',
};

const SPORT_BG_BRAND: Record<EspnSport, string> = {
  NFL: 'bg-amber-500/15 text-amber-300',
  MLB: 'bg-emerald-500/15 text-emerald-300',
  NBA: 'bg-orange-500/15 text-orange-300',
  NCAA: 'bg-sky-500/15 text-sky-300',
};

export const EspnTickerStrip: React.FC<EspnTickerStripProps> = ({
  wire,
  leagueMode,
  isOnTrackerTab,
  onRandomize,
  onOpenFullTracker,
}) => {
  const [tickerIndex, setTickerIndex] = useState(0);
  const [scoreIndex, setScoreIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const headlines = wire.headlines;
  const scores = wire.scores;

  useEffect(() => {
    setTickerIndex(0);
    setScoreIndex(0);
  }, [wire.seedNonce]);

  useEffect(() => {
    if (paused || headlines.length === 0) return;
    const timer = window.setInterval(() => {
      setTickerIndex((i) => (i + 1) % headlines.length);
      if (scores.length > 0) {
        setScoreIndex((i) => (i + 1) % scores.length);
      }
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused, headlines.length, scores.length]);

  const currentStory: EspnFakeNewsItem | undefined = headlines[tickerIndex % Math.max(1, headlines.length)];
  const currentScore: EspnScoreGame | undefined = scores[scoreIndex % Math.max(1, scores.length)];

  if (!currentStory) return null;

  return (
    <section
      aria-label="ESPN Breaking News and Scoreboard Ticker"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="mb-4 rounded-xl bg-[#101622] border border-white/10 px-4 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600 text-white font-display font-extrabold text-[11px] tracking-wider uppercase">
          <Tv className="w-3.5 h-3.5" />
          <span>ESPN WIRE</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-slate-400 truncate">
            <span className={`font-bold ${SPORT_ACCENT[currentStory.sport]}`}>
              {currentStory.sport}
            </span>
            {' · '}
            <span className="text-red-400 font-semibold">{currentStory.urgency}</span>
            {' · '}
            <span>{currentStory.category}</span>
            {' · '}
            <span>{currentStory.timestamp}</span>
          </div>
          <button
            type="button"
            onClick={onOpenFullTracker}
            className="text-left text-xs sm:text-sm font-semibold text-white hover:text-amber-300 transition-colors truncate block w-full mt-0.5"
            title={currentStory.headline}
          >
            {currentStory.headline}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0 pt-1.5 lg:pt-0 border-t border-white/5 lg:border-t-0">
        {currentScore && (
          <button
            type="button"
            onClick={() => setScoreIndex((i) => (i + 1) % Math.max(1, scores.length))}
            className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#0B0F17] border border-white/10 text-[11px] font-mono-tabular text-slate-200 hover:border-white/25 transition-colors"
            title="Click to cycle next score"
          >
            <span className={`font-bold ${SPORT_ACCENT[currentScore.sport]}`}>
              {currentScore.sport}
            </span>
            <span className="text-slate-300">
              {currentScore.awayTeam.split(' ').slice(-1)[0]}{' '}
              <strong className="text-white">{currentScore.awayScore}</strong>
              {' - '}
              {currentScore.homeTeam.split(' ').slice(-1)[0]}{' '}
              <strong className="text-white">{currentScore.homeScore}</strong>
            </span>
            <span className="text-slate-400">· {currentScore.status}</span>
          </button>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setTickerIndex((i) => (i - 1 + Math.max(1, headlines.length)) % Math.max(1, headlines.length))
            }
            className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            aria-label="Previous ESPN headline"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTickerIndex((i) => (i + 1) % Math.max(1, headlines.length))}
            className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            aria-label="Next ESPN headline"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRandomize}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/15 text-[11px] font-semibold text-slate-200 transition-colors"
            title="Randomize fake news reports and scores"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Randomize</span>
          </button>
          {!isOnTrackerTab && (
            <button
              type="button"
              onClick={onOpenFullTracker}
              className="px-2.5 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-[11px] font-bold text-white whitespace-nowrap transition-colors"
            >
              {leagueMode === 'NCAA' ? 'ESPN Desk →' : 'Full Wire →'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

interface EspnTrackerViewProps {
  wire: EspnWireSnapshot;
  leagueMode: LeagueMode;
  seasonYear: number;
  currentWeek: number;
  onRandomize: () => void;
}

const SPORT_FILTERS: { id: 'ALL' | EspnSport; label: string }[] = [
  { id: 'ALL', label: 'All Leagues' },
  { id: 'NFL', label: 'NFL' },
  { id: 'MLB', label: 'Baseball (MLB)' },
  { id: 'NBA', label: 'Basketball (NBA)' },
  { id: 'NCAA', label: 'NCAA' },
];

export const EspnTrackerView: React.FC<EspnTrackerViewProps> = ({
  wire,
  leagueMode,
  seasonYear,
  currentWeek,
  onRandomize,
}) => {
  const [sportFilter, setSportFilter] = useState<'ALL' | EspnSport>('ALL');
  const [autoRefreshScores, setAutoRefreshScores] = useState(false);

  useEffect(() => {
    if (!autoRefreshScores) return;
    const timer = window.setInterval(() => {
      onRandomize();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autoRefreshScores, onRandomize]);

  const filteredHeadlines = useMemo(() => {
    if (sportFilter === 'ALL') return wire.headlines;
    return wire.headlines.filter((h) => h.sport === sportFilter);
  }, [wire.headlines, sportFilter]);

  const filteredScores = useMemo(() => {
    if (sportFilter === 'ALL') return wire.scores;
    return wire.scores.filter((s) => s.sport === sportFilter);
  }, [wire.scores, sportFilter]);

  const leadStory = filteredHeadlines[0];
  const secondaryStories = filteredHeadlines.slice(1);

  return (
    <div className="space-y-5">
      {/* HEADER BAR */}
      <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="text-xs font-mono-tabular uppercase tracking-wider text-red-400 font-bold">
            ESPN NATIONAL DESK · {leagueMode === 'NCAA' ? 'NCAA DYNASTY EDITION' : 'NFL FRANCHISE EDITION'} · {seasonYear} WEEK {currentWeek}
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-0.5">
            ESPN Breaking Fake News &amp; Multi-Sport Scoreboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Live randomized wire covering NFL, MLB Baseball, NBA Basketball, and NCAA headlines, ownership shakeups, expansion alerts, and box scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRefreshScores((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              autoRefreshScores
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{autoRefreshScores ? 'Auto-Randomize: ON' : 'Auto-Randomize: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onRandomize}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Randomize News &amp; Scores</span>
          </button>
        </div>
      </div>

      {/* CLICKABLE SPORT FILTER BUTTONS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {SPORT_FILTERS.map((f) => {
            const active = sportFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setSportFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-[#131A26] border border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs font-mono-tabular text-slate-400">
          {filteredHeadlines.length} Reports · {filteredScores.length} Scoreboards
        </div>
      </div>

      {/* BREAKING FAKE NEWS WIRE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-red-400" />
              <span>Breaking Fake News Desk</span>
            </h2>
            <span className="text-xs font-mono-tabular text-slate-400">
              Wire Edition #{wire.seedNonce + 1}
            </span>
          </div>

          {leadStory && (
            <article className="rounded-xl bg-[#131A26] border border-red-500/35 p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                <span className="uppercase tracking-wider">
                  <span className={`font-extrabold ${SPORT_ACCENT[leadStory.sport]}`}>
                    {leadStory.sport}
                  </span>
                  <span className="text-slate-500"> · </span>
                  <span className="text-red-400 font-bold">{leadStory.urgency}</span>
                  <span className="text-slate-500"> · </span>
                  <span className="text-slate-300">{leadStory.category}</span>
                </span>
                <span className="text-slate-400">{leadStory.timestamp}</span>
              </div>

              <h3 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-snug">
                {leadStory.headline}
              </h3>

              <p className="text-sm text-slate-300 leading-relaxed">
                {leadStory.summary}
              </p>

              <div className="pt-1 text-xs font-mono-tabular text-slate-400">
                Reported by <span className="text-slate-200 font-semibold">{leadStory.reporter}</span>
              </div>
            </article>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {secondaryStories.map((item) => (
              <article
                key={item.id}
                className="rounded-xl bg-[#131A26] border border-white/10 p-4 flex flex-col justify-between gap-2.5 hover:border-white/20 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                    <span className="uppercase tracking-wider truncate">
                      <span className={`font-bold ${SPORT_ACCENT[item.sport]}`}>
                        {item.sport}
                      </span>
                      <span className="text-slate-500"> · </span>
                      <span className={item.urgency === 'BREAKING' ? 'text-red-400 font-semibold' : 'text-slate-300'}>
                        {item.category}
                      </span>
                    </span>
                    <span className="text-slate-500 shrink-0">{item.timestamp}</span>
                  </div>

                  <h4 className="font-display font-bold text-sm sm:text-base text-white leading-snug">
                    {item.headline}
                  </h4>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    {item.summary}
                  </p>
                </div>

                <div className="text-[11px] font-mono-tabular text-slate-500 pt-1 border-t border-white/5">
                  {item.reporter}
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* MULTI-SPORT SCOREBOARD RAIL */}
        <div className="xl:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Tv className="w-4 h-4 text-amber-400" />
              <span>National Scoreboard</span>
            </h2>
            <span className="text-xs font-mono-tabular text-slate-400">
              NFL · MLB · NBA · NCAA
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
            {filteredScores.map((game) => {
              const awayLeading = game.awayScore > game.homeScore;
              const homeLeading = game.homeScore > game.awayScore;
              return (
                <div
                  key={game.id}
                  className="rounded-xl bg-[#131A26] border border-white/10 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${SPORT_BG_BRAND[game.sport]}`}>
                        {game.sport}
                      </span>
                      <span className="text-slate-300 font-semibold">{game.status}</span>
                    </div>
                    <span className="text-slate-400 truncate max-w-[175px]">{game.note}</span>
                  </div>

                  <div className="space-y-1 text-sm font-mono-tabular">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 pr-2">
                        <span className={awayLeading ? 'text-white font-bold' : 'text-slate-300'}>
                          {game.awayTeam}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-500">({game.awayRecord})</span>
                      </div>
                      <span className={`text-base font-extrabold tabular-nums ${awayLeading ? 'text-amber-400' : 'text-slate-400'}`}>
                        {game.awayScore}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="min-w-0 pr-2">
                        <span className={homeLeading ? 'text-white font-bold' : 'text-slate-300'}>
                          {game.homeTeam}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-500">({game.homeRecord})</span>
                      </div>
                      <span className={`text-base font-extrabold tabular-nums ${homeLeading ? 'text-amber-400' : 'text-slate-400'}`}>
                        {game.homeScore}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
