import React, { useMemo, useState } from 'react';
import { Ban, Calendar, CheckCircle2, Globe2, Lock, MapPin, Mic2, Plus, Shuffle, Sparkles, Trash2, Trophy, Tv } from 'lucide-react';
import {
  HalftimeShowConfig,
  LeagueMode,
  LeaguePhase,
  NflBlacklistEntry,
  PendingExpansion,
  Player,
  Position,
  Team,
} from '../types/nfl';
import {
  CLASSIC_SUPER_BOWL_STADIUMS,
  HALFTIME_STAGE_THEMES,
  HALFTIME_STAR_POOL,
  LEAGUE_PHASE_META,
  MAX_FRANCHISE_SEASONS,
  NFL_DRAFT_HOST_CITIES,
  generateRandomHalftimeShow,
  normalizeBlacklistName,
  pickNextDraftHost,
} from '../utils/franchiseEngine';
import { ExpansionHubView } from './ExpansionHubView';

interface NflOperationsViewProps {
  leagueMode?: LeagueMode;
  teams: Team[];
  players?: Player[];
  seasonYear: number;
  franchiseSeasonNumber: number;
  currentWeek: number;
  leaguePhase: LeaguePhase;
  draftYear: number;
  draftHostCity: string;
  draftHostVenue: string;
  superBowlVenue: string;
  superBowlCity: string;
  pendingExpansions: PendingExpansion[];
  halftimeShow: HalftimeShowConfig;
  halftimeHistory: HalftimeShowConfig[];
  blacklist?: NflBlacklistEntry[];
  onUpdateHalftimeShow: (config: HalftimeShowConfig) => void;
  onUpdateDraftHost: (city: string, venue: string) => void;
  onUpdateSuperBowlSite: (venue: string, city: string) => void;
  onAddExpansionNow: (spec: PendingExpansion, takeControl: boolean) => void;
  onScheduleExpansion: (spec: PendingExpansion) => void;
  onActivateScheduledNow: (pendingId: string, takeControl: boolean) => void;
  onCancelScheduled: (pendingId: string) => void;
  onAddBlacklistEntry?: (entry: { name: string; position?: Position; reason: string }) => void;
  onRemoveBlacklistEntry?: (entryId: string) => void;
  onReturnToFranchise: () => void;
}

type OpsSubTab = 'HALFTIME' | 'SUPER_BOWL_SITE' | 'EXPANSION' | 'BLACKLIST' | 'CALENDAR';

const CALENDAR_MILESTONES: {
  phase: LeaguePhase;
  timing: string;
  title: string;
  detail: string;
}[] = [
  {
    phase: 'REGULAR_SEASON',
    timing: 'September – Early January',
    title: 'NFL Regular Season (Weeks 1–18)',
    detail: '18-week regular season across all franchises leading to the 14-team NFL Playoffs.',
  },
  {
    phase: 'PLAYOFFS',
    timing: 'Mid January – Early February',
    title: 'Playoffs, Super Bowl & Pro Bowl Honors',
    detail: 'Single-elimination bracket ending in the Super Bowl. The Pro Bowl game is retired, while AFC & NFC Pro Bowl players are honored.',
  },
  {
    phase: 'OFFSEASON_POST_SB',
    timing: 'Mid February (Post-Super Bowl)',
    title: 'Free Agency Begins Immediately',
    detail: 'Right after the Super Bowl, expiring contracts hit Free Agency, retirements process, and 5-year Hall of Fame ballots open.',
  },
  {
    phase: 'COMBINE_MID_MARCH',
    timing: 'March (Indianapolis)',
    title: 'NFL Scouting Combine',
    detail: 'Top draft prospects run the 40-yard dash, bench press, and agility drills.',
  },
  {
    phase: 'DRAFT_LATE_APRIL',
    timing: 'Late April (Rotating Cities)',
    title: '7-Round NFL Draft',
    detail: 'Hosted in a different NFL city every spring. Draft rookie classes to 4-year contracts.',
  },
  {
    phase: 'TRAINING_CAMP_JULY',
    timing: 'June 1 Fiscal Year · July Camp',
    title: 'July Training Camp',
    detail: 'June 1 resets the league salary cap and debuts expansion teams; Training Camp opens in July.',
  },
  {
    phase: 'PRESEASON',
    timing: 'August (4-Week Exhibition)',
    title: '4-Week Exhibition (3 Games + Week 4 Bye)',
    detail: 'Teams play 3 preseason exhibition games in Weeks 1–3, followed by a league-wide Week 4 Bye before Regular Season Kickoff.',
  },
];

export const NflOperationsView: React.FC<NflOperationsViewProps> = ({
  leagueMode = 'NFL',
  teams,
  players = [],
  seasonYear,
  franchiseSeasonNumber,
  currentWeek,
  leaguePhase,
  draftYear,
  draftHostCity,
  draftHostVenue,
  superBowlVenue,
  superBowlCity,
  pendingExpansions,
  halftimeShow,
  halftimeHistory,
  blacklist = [],
  onUpdateHalftimeShow,
  onUpdateDraftHost,
  onUpdateSuperBowlSite,
  onAddExpansionNow,
  onScheduleExpansion,
  onActivateScheduledNow,
  onCancelScheduled,
  onAddBlacklistEntry,
  onRemoveBlacklistEntry,
  onReturnToFranchise,
}) => {
  const isNcaa = leagueMode === 'NCAA';
  const [subTab, setSubTab] = useState<OpsSubTab>(() => (isNcaa ? 'CALENDAR' : 'HALFTIME'));
  const [opsNotice, setOpsNotice] = useState<string | null>(null);
  const [blSelectedId, setBlSelectedId] = useState<string>('CUSTOM');
  const [blName, setBlName] = useState('');
  const [blPosition, setBlPosition] = useState<Position>('QB');
  const [blReason, setBlReason] = useState('');

  const availableToBlacklist = useMemo(() => {
    const blockedSet = new Set(blacklist.map((b) => normalizeBlacklistName(b.name)));
    return [...players]
      .filter((p) => !blockedSet.has(normalizeBlacklistName(p.name)))
      .sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name))
      .slice(0, 120);
  }, [players, blacklist]);

  const handleAddBlacklistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isNcaa || !onAddBlacklistEntry) return;
    const trimmedName = blName.trim();
    if (!trimmedName) return;
    const alreadyExists = blacklist.some(
      (b) => normalizeBlacklistName(b.name) === normalizeBlacklistName(trimmedName)
    );
    if (alreadyExists) {
      setOpsNotice(`${trimmedName} is already on the NFL Blacklist.`);
      return;
    }
    const cleanReason =
      blReason.trim() || 'Placed on NFL Commissioner Ineligible / Blacklist.';
    onAddBlacklistEntry({
      name: trimmedName,
      position: blPosition,
      reason: cleanReason,
    });
    setOpsNotice(`${trimmedName} added to the NFL Blacklist and barred from signing.`);
    setBlSelectedId('CUSTOM');
    setBlName('');
    setBlReason('');
  };

  const handleRandomizeShow = () => {
    if (isNcaa) return;
    const rolled = generateRandomHalftimeShow(seasonYear, false);
    onUpdateHalftimeShow(rolled);
    setOpsNotice(
      `Rolled random star lineup: ${rolled.headliner} featuring ${rolled.guestStars.join(' & ')} (${rolled.stageTheme}).`
    );
  };

  const handleLockShow = () => {
    if (isNcaa) return;
    const lockedConfig: HalftimeShowConfig = { ...halftimeShow, locked: true };
    onUpdateHalftimeShow(lockedConfig);
    setOpsNotice(
      `Locked in Super Bowl Halftime Show for ${seasonYear}: ${lockedConfig.headliner} with ${lockedConfig.guestStars.join(' & ')}!`
    );
  };

  const seasonPct = Math.min(100, Math.round((franchiseSeasonNumber / MAX_FRANCHISE_SEASONS) * 100));

  return (
    <div className="space-y-6">
      {/* NFL Operations Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-amber-400">
            {isNcaa
              ? 'NCAA FBS LEAGUE OPERATIONS · COLLEGE POSTSEASON SYSTEM'
              : 'NFL COMMISSIONER OFFICE · LEAGUE-WIDE OPERATIONS'}
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight mt-0.5">
            {isNcaa ? 'College Operations Center' : 'NFL Operations Center'}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isNcaa
              ? 'Super Bowl Halftime Show, Super Bowl Site Selector, and Expansion Commission are locked in NCAA College Football mode (postseason uses the 12-team CFP & Bowl System).'
              : 'Independent from single-club Franchise Mode: produce the Super Bowl Halftime Show with random stars, choose the Super Bowl site, commission Expansion franchises, and oversee the 100-season calendar.'}
          </p>
        </div>

        <button
          onClick={onReturnToFranchise}
          className="px-4 py-2 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-white/15 text-xs font-semibold text-white whitespace-nowrap"
        >
          {isNcaa ? '← Back to College Dynasty' : '← Back to Franchise Mode'}
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10 w-fit">
        <button
          onClick={() => setSubTab('HALFTIME')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            subTab === 'HALFTIME'
              ? isNcaa
                ? 'bg-slate-800 border border-amber-500/40 text-amber-300'
                : 'bg-amber-500 text-slate-950'
              : isNcaa
              ? 'text-slate-500 hover:text-slate-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {isNcaa ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Mic2 className="w-3.5 h-3.5" />}
          Super Bowl Halftime Show {isNcaa ? '(Locked)' : ''}
        </button>
        <button
          onClick={() => setSubTab('SUPER_BOWL_SITE')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            subTab === 'SUPER_BOWL_SITE'
              ? isNcaa
                ? 'bg-slate-800 border border-amber-500/40 text-amber-300'
                : 'bg-amber-500 text-slate-950'
              : isNcaa
              ? 'text-slate-500 hover:text-slate-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {isNcaa ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Trophy className="w-3.5 h-3.5" />}
          Super Bowl Site Selector {isNcaa ? '(Locked)' : ''}
        </button>
        <button
          onClick={() => setSubTab('EXPANSION')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            subTab === 'EXPANSION'
              ? isNcaa
                ? 'bg-slate-800 border border-amber-500/40 text-amber-300'
                : 'bg-amber-500 text-slate-950'
              : isNcaa
              ? 'text-slate-500 hover:text-slate-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {isNcaa ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Globe2 className="w-3.5 h-3.5" />}
          {isNcaa ? 'Expansion Commission (Locked)' : `Expansion Commission (${teams.length} Teams)`}
        </button>
        <button
          onClick={() => setSubTab('BLACKLIST')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            subTab === 'BLACKLIST'
              ? isNcaa
                ? 'bg-slate-800 border border-amber-500/40 text-amber-300'
                : 'bg-amber-500 text-slate-950'
              : isNcaa
              ? 'text-slate-500 hover:text-slate-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          {isNcaa ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Ban className="w-3.5 h-3.5" />}
          {isNcaa ? 'League Blacklist (Locked)' : `League Blacklist (${blacklist.length})`}
        </button>
        <button
          onClick={() => setSubTab('CALENDAR')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
            subTab === 'CALENDAR' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          League Calendar &amp; 100-Season Roadmap
        </button>
      </div>

      {opsNotice && (
        <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/35 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{opsNotice}</span>
          </div>
          <button onClick={() => setOpsNotice(null)} className="text-emerald-300 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: SUPER BOWL HALFTIME SHOW PRODUCER */}
      {subTab === 'HALFTIME' && isNcaa && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
              NFL-Only Feature · Locked in NCAA Mode
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              Super Bowl Halftime Show Is Locked
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              The Super Bowl Halftime Show producer is only available in NFL Franchise Mode. In NCAA College Football mode, postseason broadcasts feature university marching bands, bowl traditions, and the 12-Team College Football Playoff.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setSubTab('CALENDAR')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              View League Calendar
            </button>
            <button
              onClick={onReturnToFranchise}
              className="px-4 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white"
            >
              Return to College Dynasty
            </button>
          </div>
        </div>
      )}

      {subTab === 'HALFTIME' && !isNcaa && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Producer Card */}
            <div className="lg:col-span-7 rounded-xl bg-[#131A26] border border-white/10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="text-xs text-amber-400 font-semibold">
                    {seasonYear} SUPER BOWL BROADCAST SPECTACLE
                  </div>
                  <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                    Pick Halftime Show &amp; Random Stars
                  </h2>
                </div>

                <button
                  onClick={handleRandomizeShow}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Randomize Stars
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Headlining Superstar</label>
                  <select
                    value={halftimeShow.headliner}
                    onChange={(e) => {
                      const star = HALFTIME_STAR_POOL.find((s) => s.name === e.target.value);
                      onUpdateHalftimeShow({
                        ...halftimeShow,
                        headliner: e.target.value,
                        headlinerGenre: star?.genre ?? halftimeShow.headlinerGenre,
                        locked: false,
                      });
                    }}
                    className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                  >
                    {HALFTIME_STAR_POOL.map((star) => (
                      <option key={star.name} value={star.name}>
                        {star.name} ({star.genre} · Pop {star.popularity})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Stage &amp; Visual Production</label>
                  <select
                    value={halftimeShow.stageTheme}
                    onChange={(e) =>
                      onUpdateHalftimeShow({
                        ...halftimeShow,
                        stageTheme: e.target.value,
                        locked: false,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                  >
                    {HALFTIME_STAGE_THEMES.map((theme) => (
                      <option key={theme} value={theme}>
                        {theme}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Surprise Guest Star #1</label>
                  <select
                    value={halftimeShow.guestStars[0] ?? HALFTIME_STAR_POOL[1].name}
                    onChange={(e) =>
                      onUpdateHalftimeShow({
                        ...halftimeShow,
                        guestStars: [e.target.value, halftimeShow.guestStars[1] ?? HALFTIME_STAR_POOL[2].name],
                        locked: false,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                  >
                    {HALFTIME_STAR_POOL.filter((s) => s.name !== halftimeShow.headliner).map((star) => (
                      <option key={star.name} value={star.name}>
                        {star.name} ({star.genre})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Surprise Guest Star #2</label>
                  <select
                    value={halftimeShow.guestStars[1] ?? HALFTIME_STAR_POOL[2].name}
                    onChange={(e) =>
                      onUpdateHalftimeShow({
                        ...halftimeShow,
                        guestStars: [halftimeShow.guestStars[0] ?? HALFTIME_STAR_POOL[1].name, e.target.value],
                        locked: false,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                  >
                    {HALFTIME_STAR_POOL.filter(
                      (s) => s.name !== halftimeShow.headliner && s.name !== halftimeShow.guestStars[0]
                    ).map((star) => (
                      <option key={star.name} value={star.name}>
                        {star.name} ({star.genre})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  {halftimeShow.locked
                    ? 'Official Super Bowl Halftime lineup is locked in for this season.'
                    : 'Roll random stars or hand-pick artists, then lock in your Halftime lineup.'}
                </div>
                <button
                  onClick={handleLockShow}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                    halftimeShow.locked
                      ? 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-300'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {halftimeShow.locked ? 'Halftime Lineup Locked' : 'Lock In Halftime Show'}
                </button>
              </div>
            </div>

            {/* Live Broadcast Preview */}
            <div className="lg:col-span-5 rounded-xl bg-[#0E141E] border border-amber-500/30 p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-amber-400 font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    HALFTIME MARQUEE PREVIEW
                  </span>
                  <span className="font-mono-tabular text-slate-400">Super Bowl {seasonYear}</span>
                </div>

                <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                  <div className="text-xs text-slate-400">HEADLINING LIVE AT MIDFIELD</div>
                  <div className="font-display font-extrabold text-3xl text-white">
                    {halftimeShow.headliner}
                  </div>
                  <div className="text-xs text-amber-400 font-medium">
                    {halftimeShow.headlinerGenre} · Featuring {halftimeShow.guestStars.join(' & ')}
                  </div>
                  <div className="text-xs text-slate-300 pt-2 border-t border-white/10">
                    Stage Production: <span className="text-white font-medium">{halftimeShow.stageTheme}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Tv className="w-3.5 h-3.5 text-sky-400" />
                    Projected Viewers
                  </div>
                  <div className="font-display font-extrabold text-2xl text-white mt-1 tabular-nums">
                    {halftimeShow.projectedViewersM}M
                  </div>
                </div>
                <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
                  <div className="text-[11px] text-slate-400">League Fan Boost</div>
                  <div className="font-display font-extrabold text-2xl text-emerald-400 mt-1 tabular-nums">
                    +{halftimeShow.ratingBoost}%
                  </div>
                </div>
              </div>
            </div>
          </div>

          {halftimeHistory.length > 0 && (
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
              <h3 className="font-display font-bold text-xl text-white">Past Super Bowl Halftime Shows</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {halftimeHistory.slice(0, 12).map((h) => (
                  <div key={h.seasonYear} className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-bold text-amber-400">{h.seasonYear} Super Bowl</span>
                      <span className="font-mono-tabular text-slate-400">{h.projectedViewersM}M Viewers</span>
                    </div>
                    <div className="font-semibold text-white text-sm">{h.headliner}</div>
                    <div className="text-slate-400">Guests: {h.guestStars.join(', ')}</div>
                    <div className="text-slate-500">{h.stageTheme}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: SUPER BOWL SITE SELECTOR */}
      {subTab === 'SUPER_BOWL_SITE' && isNcaa && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
              NFL-Only Feature · Locked in NCAA Mode
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              Super Bowl Site Selector Is Locked
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Super Bowl host stadium selection is exclusive to NFL Franchise Mode. In NCAA College Football mode, postseason games are hosted across New Year&apos;s Six Bowl venues and the 12-Team CFP bracket.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setSubTab('CALENDAR')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              View League Calendar
            </button>
            <button
              onClick={onReturnToFranchise}
              className="px-4 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white"
            >
              Return to College Dynasty
            </button>
          </div>
        </div>
      )}

      {subTab === 'SUPER_BOWL_SITE' && !isNcaa && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs text-amber-400 font-semibold">
                  NFL COMMISSIONER OFFICE · SUPER BOWL HOST VENUE SELECTION
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  Current Host: {superBowlVenue} ({superBowlCity})
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Choose the Super Bowl site from legendary classic stadiums (Georgia Dome, The Kingdome, Metrodome, Orange Bowl, Rose Bowl, etc.) or all 32 modern NFL team stadiums.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-display font-bold text-lg text-white">Classic Super Bowl &amp; Historic Stadiums</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {CLASSIC_SUPER_BOWL_STADIUMS.map((st) => {
                  const isSelected = superBowlVenue === st.name;
                  return (
                    <div
                      key={st.id}
                      onClick={() => {
                        onUpdateSuperBowlSite(st.name, st.city);
                        setOpsNotice(`Assigned Super Bowl host venue to the historic ${st.name} in ${st.city}!`);
                      }}
                      className={`rounded-xl p-4 border cursor-pointer transition-all space-y-2 ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-[#0B0F17] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono-tabular font-bold text-amber-400">Classic Venue</span>
                        <span className="text-[11px] text-slate-400">{st.capacity.toLocaleString()} cap</span>
                      </div>
                      <div className="font-display font-bold text-base text-white">{st.name}</div>
                      <div className="text-xs text-slate-300">{st.city} · Roof: {st.roof}</div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{st.historyNote}</p>
                      {isSelected && (
                        <div className="text-[11px] font-bold text-emerald-400 pt-1">✓ Active Super Bowl Host Site</div>
                      )}
                    </div>
                  );
                })}
              </div>

              <h3 className="font-display font-bold text-lg text-white pt-4">All 32 Modern NFL Team Stadiums</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {teams.map((team) => {
                  const venueName = team.stadium.name;
                  const venueCity = `${team.city}, ${team.state ?? team.conference}`;
                  const isSelected = superBowlVenue === venueName;
                  return (
                    <div
                      key={team.id}
                      onClick={() => {
                        onUpdateSuperBowlSite(venueName, venueCity);
                        setOpsNotice(`Assigned Super Bowl host venue to ${venueName} (${venueCity})!`);
                      }}
                      className={`rounded-xl p-4 border cursor-pointer transition-all space-y-2 ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-[#0B0F17] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono-tabular text-sky-400 font-semibold">{team.city} {team.name}</span>
                        <span className="text-[11px] text-slate-400">{team.stadium.capacity.toLocaleString()} cap</span>
                      </div>
                      <div className="font-display font-bold text-base text-white">{venueName}</div>
                      <div className="text-xs text-slate-300">{venueCity} · Roof: {team.stadium.roof}</div>
                      {isSelected && (
                        <div className="text-[11px] font-bold text-emerald-400 pt-1">✓ Active Super Bowl Host Site</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXPANSION COMMISSION */}
      {subTab === 'EXPANSION' && isNcaa && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
              NFL-Only Feature · Locked in NCAA Mode
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              Expansion Commission Is Locked
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You cannot expand a college team. NCAA FBS conferences and member universities cannot commission pro expansion franchises or add expansion teams in College Football mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setSubTab('CALENDAR')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              View League Calendar
            </button>
            <button
              onClick={onReturnToFranchise}
              className="px-4 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white"
            >
              Return to College Dynasty
            </button>
          </div>
        </div>
      )}

      {subTab === 'EXPANSION' && !isNcaa && (
        <ExpansionHubView
          teams={teams}
          seasonYear={seasonYear}
          currentWeek={currentWeek}
          pendingExpansions={pendingExpansions}
          onAddExpansionNow={onAddExpansionNow}
          onScheduleExpansion={onScheduleExpansion}
          onActivateScheduledNow={onActivateScheduledNow}
          onCancelScheduled={onCancelScheduled}
        />
      )}

      {/* TAB: NFL LEAGUE BLACKLIST */}
      {subTab === 'BLACKLIST' && isNcaa && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
              NFL-Only Feature · Locked in NCAA Mode
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              NFL League Blacklist Is Locked
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              The NFL League Blacklist applies exclusively to NFL Commissioner Operations and Free Agency. College rosters follow NCAA eligibility and Transfer Portal rules.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setSubTab('CALENDAR')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              View League Calendar
            </button>
            <button
              onClick={onReturnToFranchise}
              className="px-4 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white"
            >
              Return to College Dynasty
            </button>
          </div>
        </div>
      )}

      {subTab === 'BLACKLIST' && !isNcaa && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs text-red-400 font-semibold">
                  NFL Commissioner Disciplinary &amp; Signing Ban Registry
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  NFL League Blacklist
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Players on this list cannot be signed by any NFL franchise in Free Agency. Remove a player to lift their signing restriction, or add any player below.
                </p>
              </div>
              <div className="text-right font-mono-tabular">
                <div className="text-xs text-slate-400">Barred Players</div>
                <div className="font-display font-extrabold text-2xl text-red-400 tabular-nums">
                  {blacklist.length}
                </div>
              </div>
            </div>

            {/* Add Player to Blacklist Form */}
            <form
              onSubmit={handleAddBlacklistSubmit}
              className="rounded-lg bg-[#0B0F17] border border-white/10 p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-white">Add Player to Blacklist</div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Pick Player or Enter Custom
                  </label>
                  <select
                    value={blSelectedId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBlSelectedId(val);
                      if (val !== 'CUSTOM') {
                        const chosen = players.find((p) => p.id === val);
                        if (chosen) {
                          setBlName(chosen.name);
                          setBlPosition(chosen.position);
                        }
                      }
                    }}
                    className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="CUSTOM">Custom Name / Manual Entry</option>
                    {availableToBlacklist.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.position} · {p.ovr} OVR)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">Player Name</label>
                  <input
                    type="text"
                    value={blName}
                    onChange={(e) => {
                      setBlName(e.target.value);
                      if (blSelectedId !== 'CUSTOM') setBlSelectedId('CUSTOM');
                    }}
                    placeholder="e.g. Player Name"
                    className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="md:col-span-1">
                  <label className="block text-[11px] text-slate-400 mb-1">Pos</label>
                  <select
                    value={blPosition}
                    onChange={(e) => setBlPosition(e.target.value as Position)}
                    className="w-full rounded-lg bg-[#131A26] border border-white/15 px-2 py-2 text-xs text-white"
                  >
                    {(['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'] as Position[]).map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] text-slate-400 mb-1">Ban / Ineligibility Reason</label>
                  <input
                    type="text"
                    value={blReason}
                    onChange={(e) => setBlReason(e.target.value)}
                    placeholder="Reason for signing ban..."
                    className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={!blName.trim()}
                    className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </form>

            {/* Blacklist Table */}
            {blacklist.length === 0 ? (
              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-8 text-center text-sm text-slate-400">
                No players are currently on the NFL Blacklist. Use the Add form above to place a player on the restricted list.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#0B0F17]">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-[#0E141E] text-xs text-slate-400">
                      <th className="text-left py-3 px-4">Player</th>
                      <th className="text-left py-3 px-3">Pos</th>
                      <th className="text-left py-3 px-4">League Ruling &amp; Reason</th>
                      <th className="text-right py-3 px-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blacklist.map((entry) => (
                      <tr key={entry.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                          {entry.name}
                          <div className="text-[11px] font-normal text-red-400">
                            Cannot Be Signed
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-xs text-slate-300">
                          {entry.position ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-300 leading-relaxed max-w-xl">
                          {entry.reason}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              onRemoveBlacklistEntry?.(entry.id);
                              setOpsNotice(`${entry.name} removed from the NFL Blacklist and is now eligible to be signed.`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#131A26] hover:bg-slate-800 text-xs font-semibold text-slate-200 hover:text-white transition-colors whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                            Remove
                          </button>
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

      {/* TAB 3: LEAGUE CALENDAR & 100-SEASON ROADMAP */}
      {subTab === 'CALENDAR' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-amber-400 font-semibold">100-SEASON FRANCHISE HORIZON</div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  Season {franchiseSeasonNumber} of {MAX_FRANCHISE_SEASONS} ({seasonYear}–{seasonYear + 1})
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Active Calendar Window: <strong className="text-white">{LEAGUE_PHASE_META[leaguePhase].calendarWindow}</strong> —{' '}
                  {LEAGUE_PHASE_META[leaguePhase].label}
                </p>
              </div>
              <div className="text-right font-mono-tabular">
                <div className="text-xs text-slate-400">Dynasty Completion</div>
                <div className="font-display font-extrabold text-2xl text-emerald-400">{seasonPct}%</div>
              </div>
            </div>

            <div className="h-3 rounded-full bg-[#0B0F17] border border-white/10 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all"
                style={{ width: `${Math.max(2, seasonPct)}%` }}
              />
            </div>
          </div>

          {/* NFL Draft Host City Commissioner Selection */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-amber-400 font-semibold flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {draftYear} NFL DRAFT HOST SITE (ROTATES ANNUALLY)
              </div>
              <div className="font-display font-bold text-2xl text-white mt-0.5">
                {draftHostCity}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{draftHostVenue}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={draftHostCity}
                onChange={(e) => {
                  const found = NFL_DRAFT_HOST_CITIES.find((c) => c.city === e.target.value);
                  if (found) onUpdateDraftHost(found.city, found.venue);
                }}
                className="rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-xs text-white"
              >
                {NFL_DRAFT_HOST_CITIES.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city} — {c.venue}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  const next = pickNextDraftHost(draftHostCity, draftYear + Math.floor(Math.random() * 10));
                  onUpdateDraftHost(next.city, next.venue);
                  setOpsNotice(`Assigned ${draftYear} NFL Draft host city to ${next.city} (${next.venue}).`);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Rotate Host City
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CALENDAR_MILESTONES.map((m, idx) => {
              const isActive = m.phase === leaguePhase;
              return (
                <div
                  key={m.phase}
                  className={`rounded-xl p-5 border space-y-2 ${
                    isActive
                      ? 'bg-[#182232] border-amber-400'
                      : 'bg-[#131A26] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular text-amber-400 font-semibold">
                      0{idx + 1}. {m.timing}
                    </span>
                    {isActive && (
                      <span className="text-[11px] font-bold text-emerald-400">ACTIVE PHASE</span>
                    )}
                  </div>
                  <div className="font-display font-bold text-lg text-white">{m.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{m.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
