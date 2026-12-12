import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Coins,
  FastForward,
  Flame,
  GraduationCap,
  Lock,
  MapPin,
  Play,
  RefreshCw,
  Shield,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  NCAA_BOWL_SLATE,
  NCAA_CONFERENCES,
  NCAA_SCHOLARSHIP_LIMIT,
  NIL_SPONSOR_POOL,
} from '../data/ncaa2026Teams';
import {
  ChampionRecord,
  NcaaConferenceId,
  NcaaPollEntry,
  NilDealRecord,
  Player,
  Position,
  ProBowlSeasonRecord,
  SavedLiveGameState,
  ScheduledGame,
  SeasonAwardsRecord,
  Team,
} from '../types/nfl';
import { getTeamRatings } from '../utils/franchiseEngine';
import {
  computeHeismanWatch,
  computeNcaaRecruitingClassRankings,
  computeTeamPositionNeeds,
  projectCfp12Seeds,
  resolveRivalryGames,
} from '../utils/ncaaEngine';

/* ============================================================================
 * 1. NCAA RANKINGS, CONFERENCE STANDINGS, LOCKED SCHEDULE & 12-TEAM CFP BOWLS
 * ==========================================================================*/

interface NcaaRankingsBowlsViewProps {
  teams: Team[];
  players: Player[];
  userTeamId: string;
  seasonYear: number;
  currentWeek: number;
  schedule: ScheduledGame[];
  rankings: NcaaPollEntry[];
  champions: ChampionRecord[];
  allAmericaBySeason: ProBowlSeasonRecord[];
  seasonAwards: SeasonAwardsRecord[];
  initialTab?: 'CFP_BOWLS' | 'POLL' | 'CONFERENCES' | 'SCHEDULE' | 'HEISMAN_RIVALRIES' | 'AWARDS';
  pausedGame?: SavedLiveGameState | null;
  onPlayGame: (game: ScheduledGame) => void;
  onSimGame: (game: ScheduledGame) => void;
  onAdvanceWeek: () => void;
  onRandomizeOocSchedule: () => void;
  onStartNextNcaaSeason: () => void;
  onHostCollegeGameday?: () => void;
  onHostWhiteoutNight?: () => void;
}

export const NcaaRankingsBowlsView: React.FC<NcaaRankingsBowlsViewProps> = ({
  teams,
  players,
  userTeamId,
  seasonYear,
  currentWeek,
  schedule,
  rankings,
  champions,
  allAmericaBySeason,
  seasonAwards,
  initialTab = 'CFP_BOWLS',
  pausedGame,
  onPlayGame,
  onSimGame,
  onAdvanceWeek,
  onRandomizeOocSchedule,
  onStartNextNcaaSeason,
  onHostCollegeGameday,
  onHostWhiteoutNight,
}) => {
  const [subTab, setSubTab] = useState<'CFP_BOWLS' | 'POLL' | 'CONFERENCES' | 'SCHEDULE' | 'HEISMAN_RIVALRIES' | 'AWARDS'>(
    initialTab
  );
  const [showAll134, setShowAll134] = useState(false);
  const [selectedConf, setSelectedConf] = useState<NcaaConferenceId>('SEC');
  const [selectedWeek, setSelectedWeek] = useState<number>(Math.min(18, currentWeek));
  const [onlyUserSchedule, setOnlyUserSchedule] = useState<boolean>(true);
  const [selectedAwardYear, setSelectedAwardYear] = useState<number>(
    seasonAwards[0]?.seasonYear ?? seasonYear
  );

  const heismanWatch = useMemo(
    () => computeHeismanWatch(teams, players, rankings, 5),
    [teams, players, rankings]
  );

  const rivalryStatuses = useMemo(
    () => resolveRivalryGames(teams, schedule),
    [teams, schedule]
  );

  const rivalryByGameId = useMemo(() => {
    const map = new Map<string, { title: string; trophyName: string }>();
    rivalryStatuses.forEach((st) => {
      if (st.scheduledGame) {
        map.set(st.scheduledGame.id, { title: st.rivalry.title, trophyName: st.rivalry.trophyName });
      }
    });
    return map;
  }, [rivalryStatuses]);

  const teamMap = useMemo(() => {
    const m = new Map<string, Team>();
    teams.forEach((t) => m.set(t.id, t));
    return m;
  }, [teams]);

  const rankMap = useMemo(() => {
    const m = new Map<string, number>();
    rankings.forEach((r) => m.set(r.teamId, r.rank));
    return m;
  }, [rankings]);

  const pollShown = showAll134 ? rankings : rankings.slice(0, 25);

  const confStandings = useMemo(() => {
    return teams
      .filter((t) => (t.ncaaConference ?? 'IND') === selectedConf)
      .sort((a, b) => {
        const aCw = a.confWins ?? 0;
        const aCl = a.confLosses ?? 0;
        const bCw = b.confWins ?? 0;
        const bCl = b.confLosses ?? 0;
        const aPct = aCw + aCl > 0 ? aCw / (aCw + aCl) : 0.5;
        const bPct = bCw + bCl > 0 ? bCw / (bCw + bCl) : 0.5;
        if (bPct !== aPct) return bPct - aPct;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999);
      });
  }, [teams, selectedConf, rankMap]);

  const week14Champs = useMemo(
    () => schedule.filter((g) => g.week === 14 && g.isConferenceChampionship),
    [schedule]
  );

  const cfpGames = useMemo(
    () => schedule.filter((g) => g.isCfpPlayoff),
    [schedule]
  );

  const bowlGames = useMemo(
    () => schedule.filter((g) => g.isBowlGame && !g.isCfpPlayoff),
    [schedule]
  );

  // Projected 12-Team CFP Seed List
  const projectedCfpSeeds = useMemo(() => {
    const confChampIds = new Set<string>();
    const confChamps: Team[] = [];
    if (week14Champs.some((g) => g.played)) {
      week14Champs
        .filter((g) => g.played)
        .forEach((g) => {
          const wId = g.homeScore >= g.awayScore ? g.homeTeamId : g.awayTeamId;
          const t = teamMap.get(wId);
          if (t) {
            confChamps.push(t);
            confChampIds.add(t.id);
          }
        });
    } else {
      (Object.keys(NCAA_CONFERENCES) as NcaaConferenceId[]).forEach((cId) => {
        if (!NCAA_CONFERENCES[cId].hasChampGame) return;
        const top = teams
          .filter((t) => t.ncaaConference === cId)
          .sort((a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999))[0];
        if (top) {
          confChamps.push(top);
          confChampIds.add(top.id);
        }
      });
    }
    const sortedChamps = [...confChamps].sort(
      (a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999)
    );
    const top4Byes = sortedChamps.slice(0, 4);
    const champ5 = sortedChamps.slice(4, 5);
    const autoSet = new Set([...top4Byes, ...champ5].map((t) => t.id));
    const atLarge = rankings
      .map((r) => teamMap.get(r.teamId)!)
      .filter((t) => t && !autoSet.has(t.id))
      .slice(0, 7);
    const rest = [...champ5, ...atLarge].sort(
      (a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999)
    );
    return [...top4Byes, ...rest].slice(0, 12).map((team, idx) => ({
      seed: idx + 1,
      team,
      apRank: rankMap.get(team.id) ?? 99,
      isBye: idx < 4,
      isAutoBid: autoSet.has(team.id),
    }));
  }, [week14Champs, teams, rankings, teamMap, rankMap]);

  const scheduleForWeek = useMemo(() => {
    return schedule.filter(
      (g) =>
        g.week === selectedWeek &&
        (!onlyUserSchedule || g.homeTeamId === userTeamId || g.awayTeamId === userTeamId)
    );
  }, [schedule, selectedWeek, onlyUserSchedule, userTeamId]);

  const canRandomizeOoc = currentWeek === 1 && !schedule.some((g) => g.played);
  const natChampDone = schedule.some((g) => g.week === 18 && g.played);

  const activeAwardsRecord =
    seasonAwards.find((r) => r.seasonYear === selectedAwardYear) ?? seasonAwards[0];
  const activeAllAmerica =
    allAmericaBySeason.find((r) => r.seasonYear === selectedAwardYear) ?? allAmericaBySeason[0];

  const renderMatchupRow = (g: ScheduledGame) => {
    const away = teamMap.get(g.awayTeamId);
    const home = teamMap.get(g.homeTeamId);
    if (!away || !home) return null;
    const awayRk = rankMap.get(away.id);
    const homeRk = rankMap.get(home.id);
    const involvesUser = away.id === userTeamId || home.id === userTeamId;
    const isPaused = pausedGame?.gameId === g.id && !g.played;

    return (
      <div
        key={g.id}
        className={`rounded-lg p-3 border flex flex-wrap items-center justify-between gap-3 ${
          involvesUser
            ? 'bg-[#192336] border-amber-500/45'
            : 'bg-[#0B0F17] border-white/10'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {g.bowlName ? (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold">
                {g.bowlName}
              </span>
            ) : g.lockedConferenceGame ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 font-semibold">
                <Lock className="w-2.5 h-2.5" />
                LOCKED CONF ({NCAA_CONFERENCES[g.ncaaConference ?? 'IND']?.shortName})
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-slate-300 font-semibold">
                NON-CONFERENCE (OOC)
              </span>
            )}
            {rivalryByGameId.get(g.id) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-300 font-bold">
                <Trophy className="w-2.5 h-2.5" />
                {rivalryByGameId.get(g.id)!.title} ({rivalryByGameId.get(g.id)!.trophyName})
              </span>
            )}
            {g.bowlVenue && <span className="text-slate-400 truncate">{g.bowlVenue}</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-white">
              {awayRk && awayRk <= 25 ? `#${awayRk} ` : ''}
              {away.city} {away.name}
            </span>
            <span className="text-xs font-mono-tabular text-slate-400">
              ({away.wins}-{away.losses})
            </span>
            <span className="text-slate-500 text-xs">@</span>
            <span className="font-semibold text-white">
              {homeRk && homeRk <= 25 ? `#${homeRk} ` : ''}
              {home.city} {home.name}
            </span>
            <span className="text-xs font-mono-tabular text-slate-400">
              ({home.wins}-{home.losses})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {g.played ? (
            <div className="font-mono-tabular font-bold text-sm text-amber-400 px-2.5 py-1 rounded bg-[#131A26] border border-white/10">
              {away.abbr} {g.awayScore} – {g.homeScore} {home.abbr}
            </div>
          ) : (
            <>
              <button
                onClick={() => onPlayGame(g)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                <Play className="w-3 h-3 fill-current" />
                {isPaused ? 'Resume' : 'Play'}
              </button>
              <button
                onClick={() => onSimGame(g)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
              >
                Sim
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono-tabular text-amber-400 font-semibold uppercase tracking-wider">
            {seasonYear} NCAA FBS DIVISION I · {teams.length} PROGRAMS · WEEK {currentWeek} OF 18
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white mt-0.5">
            College Football Rankings, Locked Schedule &amp; CFP Bowls
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Weekly AP Top 25 &amp; CFP Selection · Locked Conference Slate · Conference Championship Week 14 · 40+ Bowls &amp; 12-Team Playoff
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {natChampDone ? (
            <button
              onClick={onStartNextNcaaSeason}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Advance to {seasonYear + 1} Signing Day &amp; Next Season →
            </button>
          ) : (
            <button
              onClick={onAdvanceWeek}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              <FastForward className="w-3.5 h-3.5" />
              Sim Week {currentWeek} &amp; Advance
            </button>
          )}
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#131A26] p-1.5 rounded-xl border border-white/10 text-xs">
        {(
          [
            ['CFP_BOWLS', '12-Team CFP & Bowls'],
            ['HEISMAN_RIVALRIES', 'Heisman Watch & Rivalries'],
            ['POLL', 'AP Top 25 & 134 Rankings'],
            ['CONFERENCES', 'Conferences & Champs'],
            ['SCHEDULE', 'Schedule (Locked Conf)'],
            ['AWARDS', 'Season Awards & All-America'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 rounded-lg font-semibold transition-colors ${
              subTab === id
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: CFP BRACKET, WEEK 14 CONF CHAMPS & 40+ BOWLS */}
      {subTab === 'CFP_BOWLS' && (
        <div className="space-y-4">
          {/* User CFP Resume & Bowl Eligibility Strip */}
          {(() => {
            const uTeam = teamMap.get(userTeamId);
            if (!uTeam) return null;
            const uRank = rankMap.get(uTeam.id);
            const cfpSlot = projectedCfpSeeds.find((s) => s.team.id === uTeam.id);
            const winsNeededForBowl = Math.max(0, 6 - uTeam.wins);
            const top25Wins = schedule.filter((g) => {
              if (!g.played) return false;
              const isUserHome = g.homeTeamId === uTeam.id;
              const isUserAway = g.awayTeamId === uTeam.id;
              if (!isUserHome && !isUserAway) return false;
              const userWon = isUserHome ? g.homeScore > g.awayScore : g.awayScore > g.homeScore;
              if (!userWon) return false;
              const oppId = isUserHome ? g.awayTeamId : g.homeTeamId;
              const oppRk = rankMap.get(oppId);
              return Boolean(oppRk && oppRk <= 25);
            }).length;
            return (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">Program Resume</div>
                    <div className="font-display font-bold text-lg text-white mt-0.5">
                      {uTeam.city} {uTeam.name} ({uTeam.wins}-{uTeam.losses})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">AP / CFP Standing</div>
                    <div className="font-display font-bold text-lg text-amber-400 mt-0.5 tabular-nums">
                      {uRank && uRank <= 25 ? `Ranked #${uRank} AP` : `Unranked (#${uRank ?? '—'})`}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Quality Wins / Losses</div>
                    <div className="font-display font-bold text-lg text-white mt-0.5 tabular-nums">
                      {(() => {
                        const myPoll = rankings.find((r) => r.teamId === uTeam.id);
                        const qw = myPoll?.qualityWins ?? top25Wins;
                        const t10 = myPoll?.top10Wins ?? 0;
                        const bl = myPoll?.badLosses ?? 0;
                        return `${qw} Q-Win${qw === 1 ? '' : 's'}${t10 > 0 ? ` (${t10} T10)` : ''} · ${bl} Bad L`;
                      })()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Bowl Eligibility (6-Win Rule)</div>
                    <div className={`font-display font-bold text-lg mt-0.5 ${winsNeededForBowl === 0 ? 'text-emerald-400' : 'text-sky-300'}`}>
                      {winsNeededForBowl === 0 ? 'Bowl Eligible ✓' : `${winsNeededForBowl} More Win${winsNeededForBowl > 1 ? 's' : ''} Needed`}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">12-Team CFP Outlook</div>
                    <div className={`font-display font-bold text-lg mt-0.5 ${cfpSlot ? 'text-emerald-400' : 'text-slate-300'}`}>
                      {cfpSlot
                        ? cfpSlot.isBye
                          ? `Projected #${cfpSlot.seed} (1st Rd Bye)`
                          : `Projected #${cfpSlot.seed} Seed`
                        : winsNeededForBowl === 0
                          ? 'Bowl Tier Bound'
                          : 'Outside CFP Top 12'}
                    </div>
                  </div>
                </div>

                {(onHostCollegeGameday || onHostWhiteoutNight) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                    {onHostCollegeGameday && (
                      <div className="rounded-xl bg-[#131A26] border border-amber-500/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 font-display font-bold text-sm text-white">
                            <Sparkles className="w-4 h-4 text-amber-400" />
                            Saturday Campus GameDay ({seasonYear})
                          </div>
                          <p className="text-slate-400">
                            National pregame stage in {uTeam.city} once per season (+4% Fan Interest, +$1.8M NIL Collective, +15 Recruiting Pts).
                          </p>
                        </div>
                        {uTeam.ncaaGamedayHostedYear === seasonYear ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Hosted in {seasonYear}
                          </span>
                        ) : (
                          <button
                            onClick={onHostCollegeGameday}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold whitespace-nowrap"
                          >
                            <Flame className="w-3.5 h-3.5" />
                            Host Campus GameDay
                          </button>
                        )}
                      </div>
                    )}

                    {onHostWhiteoutNight && (
                      <div className="rounded-xl bg-[#131A26] border border-sky-400/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 font-display font-bold text-sm text-white">
                            <Star className="w-4 h-4 text-sky-300" />
                            White-Out Night Atmosphere ({seasonYear})
                          </div>
                          <p className="text-slate-400">
                            Stage a primetime White-Out crowd in {uTeam.city} once per season (+5% Fan Interest, +1 AWR to starters, +10 Recruiting Pts).
                          </p>
                        </div>
                        {uTeam.ncaaWhiteoutHostedYear === seasonYear ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            White-Out Staged
                          </span>
                        ) : (
                          <button
                            onClick={onHostWhiteoutNight}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold whitespace-nowrap"
                          >
                            <Star className="w-3.5 h-3.5" />
                            Host White-Out Night
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 12-Team CFP Seedings */}
          <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <h2 className="font-display font-bold text-xl text-white">
                  12-Team College Football Playoff {currentWeek >= 15 ? 'Bracket' : 'Projected Seeds'}
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">
                Top 4 Conf Champions earn 1st-Round Byes · #5–#8 Host Campus 1st Round
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {projectedCfpSeeds.map((entry) => (
                <div
                  key={entry.team.id}
                  className={`rounded-lg p-3 border flex items-center justify-between gap-2 ${
                    entry.team.id === userTeamId
                      ? 'bg-[#1D283A] border-amber-400'
                      : 'bg-[#0B0F17] border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-mono-tabular font-bold">
                        #{entry.seed}
                      </span>
                      <span className="text-slate-400 truncate">
                        {NCAA_CONFERENCES[entry.team.ncaaConference ?? 'IND']?.shortName}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-white truncate mt-1">
                      {entry.team.city} {entry.team.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-tabular">
                      {entry.team.wins}-{entry.team.losses} · AP #{entry.apRank}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                      entry.isBye
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    }`}
                  >
                    {entry.isBye ? 'BYE' : 'R1'}
                  </span>
                </div>
              ))}
            </div>

            {/* Projected First Round Campus Matchups & First Four Out Bubble */}
            {(() => {
              const { seeds, firstFourOut } = projectCfp12Seeds(teams, rankings);
              const pairings: [number, number][] = [
                [4, 11],
                [5, 10],
                [6, 9],
                [7, 8],
              ];
              return (
                <div className="pt-3 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
                  <div className="lg:col-span-8 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      Projected First-Round Campus Matchups
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {pairings.map(([hiIdx, loIdx]) => {
                        const host = seeds[hiIdx];
                        const visitor = seeds[loIdx];
                        if (!host || !visitor) return null;
                        return (
                          <div
                            key={`${hiIdx}_${loIdx}`}
                            className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <span className="text-slate-200 truncate">
                              #{visitor.seed} {visitor.team.abbr} @ #{host.seed} {host.team.abbr}
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0 truncate max-w-[120px]">
                              {host.team.stadium.name.split(' ')[0]}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="lg:col-span-4 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                      CFP Bubble · First Four Out
                    </div>
                    <div className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2 space-y-1">
                      {firstFourOut.map((fo) => (
                        <div key={fo.team.id} className="flex items-center justify-between text-[11px]">
                          <span className={fo.team.id === userTeamId ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                            #{fo.pollRank} {fo.team.city}
                          </span>
                          <span className="font-mono-tabular text-slate-400">
                            {fo.team.wins}-{fo.team.losses}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {cfpGames.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Active &amp; Completed CFP Bracket Games
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {cfpGames.map(renderMatchupRow)}
                </div>
              </div>
            )}
          </div>

          {/* Conference Championship Slate (Week 14) */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl text-white">
                Week 14 Conference Championship Games
              </h3>
              <span className="text-xs text-slate-400">
                {week14Champs.length > 0 ? `${week14Champs.length} Title Games` : 'Auto-Generated After Week 13'}
              </span>
            </div>
            {week14Champs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {week14Champs.map(renderMatchupRow)}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Complete Weeks 1–13 to lock in Conference Championship Week 14 matchups between each conference&apos;s top 2 teams.
              </p>
            )}
          </div>

          {/* 40+ NCAA Bowl Games Slate */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-xl text-white">
                NCAA Bowl Season ({bowlGames.length > 0 ? `${bowlGames.length} Scheduled Bowls` : `${NCAA_BOWL_SLATE.length} Official Bowls`})
              </h3>
              <span className="text-xs text-slate-400">
                Requires 6+ wins for Bowl Eligibility · Weeks 15–16
              </span>
            </div>
            {bowlGames.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[480px] overflow-y-auto pr-1">
                {bowlGames.map(renderMatchupRow)}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
                {NCAA_BOWL_SLATE.map((b) => (
                  <div key={b.id} className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 text-xs">
                    <div className="font-semibold text-white truncate">{b.name}</div>
                    <div className="text-[11px] text-amber-400">{b.sponsor} · Week {b.week}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {b.venue} ({b.city}) · ${b.payoutM}M Payout
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AP TOP 25 & FULL 134 RANKINGS */}
      {subTab === 'POLL' && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-2xl text-white">
                AP Top 25 &amp; CFP Committee Rankings
              </h2>
              <p className="text-xs text-slate-400">
                Updated weekly by Quality Wins (Top-10 / Top-25 / Road), Quality Losses vs Bad Losses, Strength of Schedule (SOS), margin, and head-to-head tiebreaks.
              </p>
            </div>
            <button
              onClick={() => setShowAll134((v) => !v)}
              className="px-3.5 py-1.5 rounded-lg bg-[#0B0F17] border border-white/15 text-xs font-semibold text-amber-300 hover:border-amber-400"
            >
              {showAll134 ? 'Show AP Top 25 Only' : `Show All ${rankings.length} FBS Teams`}
            </button>
          </div>

          <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
            <table className="w-full text-xs font-mono-tabular">
              <thead className="sticky top-0 bg-[#131A26]">
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="text-left py-2 px-2">RK</th>
                  <th className="text-center py-2 px-2">PREV</th>
                  <th className="text-left py-2 px-2">SCHOOL</th>
                  <th className="text-left py-2 px-2">CONF</th>
                  <th className="text-center py-2 px-2">REC</th>
                  <th className="text-center py-2 px-2">CONF REC</th>
                  <th className="text-center py-2 px-2">Q-WIN</th>
                  <th className="text-center py-2 px-2">Q-L / BAD L</th>
                  <th className="text-center py-2 px-2">OVR</th>
                  <th className="text-center py-2 px-2">SOS</th>
                  <th className="text-right py-2 px-2">PTS</th>
                </tr>
              </thead>
              <tbody>
                {pollShown.map((entry) => {
                  const t = teamMap.get(entry.teamId);
                  if (!t) return null;
                  const ovr = getTeamRatings(t, players).ovr;
                  const isUser = t.id === userTeamId;
                  const qw = entry.qualityWins ?? 0;
                  const t10 = entry.top10Wins ?? 0;
                  const ql = entry.qualityLosses ?? 0;
                  const bl = entry.badLosses ?? 0;
                  return (
                    <tr
                      key={t.id}
                      className={`border-b border-white/5 ${
                        isUser ? 'bg-amber-500/15' : 'hover:bg-white/5'
                      }`}
                    >
                      <td className="py-2 px-2 font-bold text-amber-400">#{entry.rank}</td>
                      <td className="py-2 px-2 text-center text-slate-400">
                        {entry.prevRank ? `#${entry.prevRank}` : 'NR'}
                      </td>
                      <td className="py-2 px-2 font-sans font-semibold text-white">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm mr-2"
                          style={{ backgroundColor: t.primaryColor }}
                        />
                        {t.city} {t.name}
                        {isUser && (
                          <span className="ml-2 text-[10px] font-mono-tabular text-amber-300">(YOU)</span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-slate-300">
                        {NCAA_CONFERENCES[t.ncaaConference ?? 'IND']?.shortName}
                      </td>
                      <td className="py-2 px-2 text-center text-white font-semibold">{entry.recordLabel}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{entry.confRecordLabel}</td>
                      <td className="py-2 px-2 text-center text-emerald-300 font-semibold">
                        {qw}{t10 > 0 ? ` (${t10} T10)` : ''}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <span className="text-sky-300">{ql}</span>
                        <span className="text-slate-600 mx-0.5">/</span>
                        <span className={bl > 0 ? 'text-rose-400 font-bold' : 'text-slate-500'}>{bl}</span>
                      </td>
                      <td className="py-2 px-2 text-center text-emerald-400">{ovr}</td>
                      <td className="py-2 px-2 text-center text-slate-400">#{entry.sosRank}</td>
                      <td className="py-2 px-2 text-right text-slate-200">{entry.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CONFERENCES & STANDINGS */}
      {subTab === 'CONFERENCES' && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(NCAA_CONFERENCES) as NcaaConferenceId[]).map((cId) => {
              const meta = NCAA_CONFERENCES[cId];
              return (
                <button
                  key={cId}
                  onClick={() => setSelectedConf(cId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    selectedConf === cId
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {meta.shortName}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-amber-400">
                {NCAA_CONFERENCES[selectedConf].tier.toUpperCase()} · {NCAA_CONFERENCES[selectedConf].lockedConfGames} LOCKED CONF GAMES
              </div>
              <h3 className="font-display font-bold text-2xl text-white">
                {NCAA_CONFERENCES[selectedConf].name}
              </h3>
            </div>
            <div className="text-right text-xs text-slate-300">
              <div>{NCAA_CONFERENCES[selectedConf].champGameName}</div>
              <div className="text-slate-400">
                {NCAA_CONFERENCES[selectedConf].champVenue} ({NCAA_CONFERENCES[selectedConf].champCity}) · TV Payout ${NCAA_CONFERENCES[selectedConf].tvPayoutM}M
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-tabular">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="text-left py-2 px-2">#</th>
                  <th className="text-left py-2 px-2">PROGRAM</th>
                  <th className="text-center py-2 px-2">CONF</th>
                  <th className="text-center py-2 px-2">OVERALL</th>
                  <th className="text-center py-2 px-2">PF / PA</th>
                  <th className="text-center py-2 px-2">AP RANK</th>
                  <th className="text-right py-2 px-2">CCG STATUS</th>
                </tr>
              </thead>
              <tbody>
                {confStandings.map((t, idx) => {
                  const rk = rankMap.get(t.id);
                  const qualifiesCcg = NCAA_CONFERENCES[selectedConf].hasChampGame && idx < 2;
                  return (
                    <tr
                      key={t.id}
                      className={`border-b border-white/5 ${
                        t.id === userTeamId ? 'bg-amber-500/15' : ''
                      }`}
                    >
                      <td className="py-2 px-2 text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-2 font-sans font-semibold text-white">
                        {t.city} {t.name}
                      </td>
                      <td className="py-2 px-2 text-center text-amber-300 font-bold">
                        {t.confWins ?? 0}-{t.confLosses ?? 0}
                      </td>
                      <td className="py-2 px-2 text-center text-white">
                        {t.wins}-{t.losses}
                      </td>
                      <td className="py-2 px-2 text-center text-slate-300">
                        {t.pf} / {t.pa}
                      </td>
                      <td className="py-2 px-2 text-center text-slate-300">
                        {rk && rk <= 25 ? `#${rk}` : 'NR'}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {qualifiesCcg ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                            CCG Seed #{idx + 1}
                          </span>
                        ) : t.wins >= 6 ? (
                          <span className="text-sky-300">Bowl Eligible</span>
                        ) : (
                          <span className="text-slate-500">—</span>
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

      {/* TAB 4: RANDOMIZED SCHEDULE WITH LOCKED CONFERENCE GAMES */}
      {subTab === 'SCHEDULE' && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-2xl text-white">
                Week {selectedWeek} Schedule &amp; Locked Conference Games
              </h2>
              <p className="text-xs text-slate-400">
                Conference games are permanently locked each season while non-conference (OOC) opponents randomize cleanly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setOnlyUserSchedule((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/15 text-xs font-semibold text-slate-200 hover:border-amber-400"
              >
                {onlyUserSchedule ? 'Showing My School (Show All)' : 'Showing All Games (Filter Mine)'}
              </button>
              {canRandomizeOoc && (
                <button
                  onClick={onRandomizeOocSchedule}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Randomize OOC (Keep Conf Locked)
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {Array.from({ length: 18 }, (_, i) => i + 1).map((w) => (
              <button
                key={w}
                onClick={() => setSelectedWeek(w)}
                className={`px-2.5 py-1 rounded text-xs font-mono-tabular font-semibold ${
                  selectedWeek === w
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#0B0F17] text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                {w <= 13 ? `W${w}` : w === 14 ? 'CCG' : w <= 16 ? `B${w - 14}` : w === 17 ? 'SEMI' : 'NCG'}
              </button>
            ))}
          </div>

          {scheduleForWeek.length === 0 ? (
            <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-6 text-center text-xs text-slate-400">
              No scheduled games matching filter for Week {selectedWeek} (Bye Week or Postseason Pending).
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
              {scheduleForWeek.map(renderMatchupRow)}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: HEISMAN, NATIONAL AWARDS & ALL-AMERICA */}
      {subTab === 'AWARDS' && (
        <div className="space-y-4">
          {seasonAwards.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {seasonAwards.map((r) => (
                <button
                  key={r.seasonYear}
                  onClick={() => setSelectedAwardYear(r.seasonYear)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                    activeAwardsRecord?.seasonYear === r.seasonYear
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#131A26] text-slate-300 border border-white/10'
                  }`}
                >
                  {r.seasonYear} Season
                </button>
              ))}
            </div>
          )}

          {activeAwardsRecord ? (
            <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    {activeAwardsRecord.seasonYear} NATIONAL COLLEGE FOOTBALL AWARDS
                  </div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    Heisman Trophy &amp; End-of-Season Honors
                  </h2>
                </div>
                <Award className="w-6 h-6 text-amber-400" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {activeAwardsRecord.awards.map((item) => (
                  <div
                    key={item.award}
                    className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 space-y-1.5"
                  >
                    <div className="text-[11px] font-mono-tabular font-bold text-amber-400">
                      {item.title}
                    </div>
                    <div className="font-display font-bold text-lg text-white leading-tight">
                      {item.recipientName}
                    </div>
                    <div className="text-xs text-slate-300">
                      {item.teamAbbr} · {item.roleOrPos}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-tabular">{item.statSummary}</div>
                    <div className="text-[11px] text-emerald-400 font-semibold pt-1 border-t border-white/5">
                      {item.rewardSummary}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-6 text-center text-sm text-slate-400">
              Season awards (Heisman, Maxwell, Bear Bryant COTY, Davey O&apos;Brien, Doak Walker, Biletnikoff, Nagurski, Freshman OTY) are crowned at the end of Championship Week!
            </div>
          )}

          {activeAllAmerica && activeAllAmerica.selections.length > 0 && (
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
              <h3 className="font-display font-bold text-xl text-white">
                {activeAllAmerica.seasonYear} Consensus All-America Team ({activeAllAmerica.selections.length} Honorees)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
                {activeAllAmerica.selections.map((s) => (
                  <div
                    key={s.playerId}
                    className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {s.playerName} ({s.position})
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {s.teamAbbr} · {s.statSummary}
                      </div>
                    </div>
                    <span className="font-mono-tabular font-bold text-amber-400 shrink-0">{s.ovr}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {champions.length > 0 && (
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-2">
              <h3 className="font-display font-bold text-xl text-white">CFP National Champions History</h3>
              <div className="space-y-1.5">
                {champions.map((c) => {
                  const w = teamMap.get(c.winnerTeamId);
                  const l = teamMap.get(c.loserTeamId);
                  return (
                    <div
                      key={`${c.seasonYear}_${c.winnerTeamId}`}
                      className="rounded-lg bg-[#0B0F17] border border-white/10 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-bold text-amber-400">{c.seasonYear} National Champion</span>
                      <span className="font-semibold text-white">
                        {w?.city} {w?.name} def. {l?.city} {l?.name} ({c.winnerScore}–{c.loserScore})
                      </span>
                      <span className="text-slate-400">MVP: {c.mvpName}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: LIVE HEISMAN WATCH & ICONIC RIVALRY TROPHY BOARD */}
      {subTab === 'HEISMAN_RIVALRIES' && (
        <div className="space-y-5">
          {/* Live Heisman Watch Top 5 */}
          <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    {seasonYear} Live Heisman Trophy Watch (Top 5)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Updated weekly across all {teams.length} FBS schools based on production, team record, and AP poll visibility.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono-tabular text-amber-400 font-semibold">
                Week {currentWeek} Snapshot
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {heismanWatch.map((cand) => {
                const topScore = heismanWatch[0]?.score || 100;
                const pct = Math.max(25, Math.min(100, Math.round((cand.score / Math.max(1, topScore)) * 100)));
                const isUser = cand.team.id === userTeamId;
                return (
                  <div
                    key={cand.player.id}
                    className={`rounded-lg p-3.5 border flex flex-col justify-between gap-2 ${
                      isUser
                        ? 'bg-[#1D283A] border-amber-400'
                        : 'bg-[#0B0F17] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-mono-tabular">
                        <span className="font-bold text-amber-400">#{cand.rank} Heisman</span>
                        <span className="text-slate-400">
                          {cand.apRank && cand.apRank <= 25 ? `AP #${cand.apRank}` : cand.team.abbr}
                        </span>
                      </div>
                      <div className="font-display font-bold text-lg text-white leading-tight mt-1">
                        {cand.player.name}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {cand.team.city} · {cand.player.position} ({cand.player.classYear ?? 'JR'})
                      </div>
                      <div className="text-[11px] font-mono-tabular text-emerald-400 mt-2">
                        {cand.statLine}
                      </div>
                    </div>
                    <div className="space-y-1 pt-2 border-t border-white/5">
                      <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
                        <span>Campaign Score</span>
                        <span className="text-white font-semibold">{cand.score} pts</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Iconic College Football Rivalry Trophy Tracker */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    NCAA Rivalry Trophy Games ({rivalryStatuses.length} Classics)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Win rivalry trophy matchups on your schedule to gain +2 Program Prestige &amp; +5% Campus Fan Interest.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {rivalryStatuses.map((st) => {
                const involvesUser = st.teamA.id === userTeamId || st.teamB.id === userTeamId;
                const winnerTeam = st.winnerTeamId ? teamMap.get(st.winnerTeamId) : undefined;
                return (
                  <div
                    key={st.rivalry.id}
                    className={`rounded-lg p-4 border space-y-2.5 ${
                      involvesUser ? 'bg-[#1A2435] border-amber-400' : 'bg-[#0B0F17] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-400">{st.rivalry.trophyName}</span>
                      <span className="font-mono-tabular text-slate-400">
                        {st.scheduledGame
                          ? st.scheduledGame.played
                            ? 'Final'
                            : `Week ${st.scheduledGame.week}`
                          : 'Out of Rotation'}
                      </span>
                    </div>
                    <div className="font-display font-bold text-lg text-white">{st.rivalry.title}</div>
                    <div className="text-xs text-slate-200 flex items-center justify-between">
                      <span>
                        {st.teamA.city} ({st.teamA.wins}-{st.teamA.losses}) vs {st.teamB.city} ({st.teamB.wins}-{st.teamB.losses})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{st.rivalry.traditionNote}</p>
                    <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                      {st.scheduledGame?.played && winnerTeam ? (
                        <span className="text-emerald-400 font-semibold">
                          Trophy Winner: {winnerTeam.city} ({st.scheduledGame.awayScore}–{st.scheduledGame.homeScore})
                        </span>
                      ) : st.scheduledGame ? (
                        <>
                          <span className="text-sky-300">Scheduled Week {st.scheduledGame.week}</span>
                          {!st.scheduledGame.played && st.scheduledGame.week === currentWeek && involvesUser && (
                            <button
                              onClick={() => onPlayGame(st.scheduledGame!)}
                              className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px]"
                            >
                              Play Rivalry
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-500">Not on {seasonYear} regular slate</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. NIL DEALS COLLECTIVE & ENDORSEMENT MARKETPLACE
 * ==========================================================================*/

interface NcaaNilDealsViewProps {
  userTeam: Team;
  players: Player[];
  nilDeals: NilDealRecord[];
  currentWeek: number;
  onSignNilDeal: (params: {
    playerId: string;
    sponsorName: string;
    tier: 'LOCAL' | 'REGIONAL' | 'NATIONAL' | 'COLLECTIVE';
    annualValueM: number;
    years: number;
  }) => void;
  onBoostNilCollective: (donorContribM: number) => void;
}

export const NcaaNilDealsView: React.FC<NcaaNilDealsViewProps> = ({
  userTeam,
  players,
  nilDeals,
  currentWeek,
  onSignNilDeal,
  onBoostNilCollective,
}) => {
  const roster = useMemo(
    () => players.filter((p) => p.teamId === userTeam.id).sort((a, b) => b.ovr - a.ovr),
    [players, userTeam.id]
  );

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(roster[0]?.id ?? '');
  const [selectedSponsorIdx, setSelectedSponsorIdx] = useState<number>(0);
  const [dealYears, setDealYears] = useState<number>(1);
  const [customOfferM, setCustomOfferM] = useState<number>(0.45);

  const selectedPlayer = roster.find((p) => p.id === selectedPlayerId) ?? roster[0];
  const sponsor = NIL_SPONSOR_POOL[selectedSponsorIdx] ?? NIL_SPONSOR_POOL[0];
  const budgetTotal = userTeam.nilCollectivesBudgetM ?? 14.0;
  const budgetSpent = userTeam.nilSpentM ?? 0;
  const budgetRemaining = Math.max(0, Number((budgetTotal - budgetSpent).toFixed(2)));
  const canAfford = customOfferM <= budgetRemaining && Boolean(selectedPlayer);

  const activeRosterDeals = useMemo(() => {
    const teamIds = new Set(roster.map((p) => p.id));
    return nilDeals.filter((d) => teamIds.has(d.playerId));
  }, [nilDeals, roster]);

  return (
    <div className="space-y-4">
      {/* KPI Header */}
      <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono-tabular text-amber-400 font-semibold uppercase tracking-wider">
            {userTeam.city} {userTeam.name} · NAME, IMAGE &amp; LIKENESS (NIL) COLLECTIVE
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white mt-0.5">
            NIL Deals, Brand Sponsors &amp; Retention Locks
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Award official NIL brand endorsements to boost player morale &amp; ratings (+1 OVR / +2 AWR) and lock stars from Transfer Portal poaching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-[#0B0F17] border border-white/10 px-4 py-2 text-right">
            <div className="text-[11px] text-slate-400">NIL Collective Available</div>
            <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
              ${budgetRemaining.toFixed(2)}M
            </div>
            <div className="text-[10px] text-slate-400">
              ${budgetSpent.toFixed(2)}M / ${budgetTotal.toFixed(1)}M Committed
            </div>
          </div>
          <button
            onClick={() => onBoostNilCollective(2.5)}
            disabled={userTeam.ownerFunds < 5}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg font-bold text-xs ${
              userTeam.ownerFunds >= 5
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Coins className="w-4 h-4" />
            Host Booster Gala (+$2.5M NIL)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Sign / Renew NIL Deal Workbench */}
        <div className="lg:col-span-5 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
            <Briefcase className="w-4 h-4 text-amber-400" />
            <h2 className="font-display font-bold text-xl text-white">Negotiate New NIL Endorsement</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">1. Select Student-Athlete</label>
              <select
                value={selectedPlayer?.id ?? ''}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPlayerId(id);
                  const pl = roster.find((p) => p.id === id);
                  if (pl) {
                    setCustomOfferM(Math.max(0.15, Number(((pl.nilValueM ?? 0.3) * 0.9).toFixed(2))));
                  }
                }}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-white text-xs"
              >
                {roster.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.jersey} {p.name} ({p.position} · {p.classYear ?? 'SO'} · {p.ovr} OVR · Est ${(p.nilValueM ?? 0.3).toFixed(2)}M)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">2. Select Brand Sponsor &amp; Tier</label>
              <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {NIL_SPONSOR_POOL.map((sp, idx) => (
                  <button
                    key={sp.name}
                    type="button"
                    onClick={() => {
                      setSelectedSponsorIdx(idx);
                      setCustomOfferM(sp.baseM);
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors ${
                      selectedSponsorIdx === idx
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{sp.name}</div>
                      <div className="text-[10px] text-slate-400">{sp.tier} SPONSORSHIP</div>
                    </div>
                    <span className="font-mono-tabular font-bold text-emerald-400">${sp.baseM.toFixed(2)}M</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Offer Amount ($M/yr)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="5"
                  value={customOfferM}
                  onChange={(e) => setCustomOfferM(Math.max(0.1, Number(e.target.value) || 0.1))}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Contract Length</label>
                <select
                  value={dealYears}
                  onChange={(e) => setDealYears(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-white"
                >
                  <option value={1}>1 Year NIL</option>
                  <option value={2}>2 Years (Multi-Yr Lock)</option>
                </select>
              </div>
            </div>

            {selectedPlayer && (
              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Deal Rewards:</span>
                  <span className="text-emerald-400 font-semibold">+1 OVR · +2 AWR · Portal Lock</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Fan Interest Impact:</span>
                  <span className="text-amber-300 font-semibold">+2% Campus Buzz</span>
                </div>
              </div>
            )}

            <button
              disabled={!canAfford}
              onClick={() => {
                if (!selectedPlayer) return;
                onSignNilDeal({
                  playerId: selectedPlayer.id,
                  sponsorName: sponsor.name,
                  tier: sponsor.tier,
                  annualValueM: customOfferM,
                  years: dealYears,
                });
              }}
              className={`w-full py-2.5 rounded-lg font-bold text-sm transition-colors ${
                canAfford
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {canAfford
                ? `Sign ${sponsor.name} Deal ($${customOfferM.toFixed(2)}M)`
                : 'Insufficient Collective NIL Budget'}
            </button>
          </div>
        </div>

        {/* Right: Active NIL Portfolio & Roster Market Values */}
        <div className="lg:col-span-7 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <h2 className="font-display font-bold text-xl text-white">
              Roster NIL Valuations &amp; Portal Retention ({roster.length} Athletes)
            </h2>
            <span className="text-xs text-slate-400">Week {currentWeek} · {activeRosterDeals.length} Signed Deals</span>
          </div>

          <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#131A26]">
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="text-left py-2">ATHLETE</th>
                  <th className="text-center py-2">CLASS</th>
                  <th className="text-center py-2">OVR</th>
                  <th className="text-left py-2">BRAND PARTNER</th>
                  <th className="text-right py-2">NIL VALUE</th>
                  <th className="text-right py-2">PORTAL RISK</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((p) => (
                  <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 font-semibold text-white">
                      #{p.jersey} {p.name}{' '}
                      <span className="text-slate-400 font-normal">({p.position})</span>
                    </td>
                    <td className="py-2 text-center font-mono-tabular text-slate-300">
                      {p.classYear ?? 'SO'}{p.redshirted ? ' (RS)' : ''}
                    </td>
                    <td className="py-2 text-center font-mono-tabular font-bold text-amber-400">{p.ovr}</td>
                    <td className="py-2 text-slate-200">{p.nilBrandPartner ?? 'Unassigned'}</td>
                    <td className="py-2 text-right font-mono-tabular text-emerald-400 font-semibold">
                      ${(p.nilValueM ?? 0.25).toFixed(2)}M
                    </td>
                    <td className="py-2 text-right">
                      {p.nilRetentionLocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" /> LOCKED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                          Eligible ({p.nilContractYears ?? 0}y)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. NCAA ROSTER, COMPLIANCE (85-SCHOLARSHIP / REDSHIRT), TRANSFER PORTAL & RECRUITING
 * ==========================================================================*/

interface NcaaComplianceRosterViewProps {
  userTeam: Team;
  teams: Team[];
  players: Player[];
  recruits: Player[];
  initialSection?: 'ROSTER' | 'PORTAL' | 'RECRUITING';
  officialVisitsLeft?: number;
  onToggleRedshirt: (playerId: string) => void;
  onSetStarterOverride: (teamId: string, pos: Position, playerId: string) => void;
  onReleaseToPortal: (playerId: string) => void;
  onSignPortalPlayer: (playerId: string, nilOfferM: number) => void;
  onRecruitCommit: (recruitId: string) => void;
  onHostOfficialVisit?: (recruitId: string) => void;
  onPitchRecruit?: (recruitId: string) => void;
  onToggleCaptain?: (playerId: string) => void;
  onPitchPlayerReturn?: (playerId: string) => void;
}

export const NcaaComplianceRosterView: React.FC<NcaaComplianceRosterViewProps> = ({
  userTeam,
  teams,
  players,
  recruits,
  initialSection = 'ROSTER',
  officialVisitsLeft = 3,
  onToggleRedshirt,
  onSetStarterOverride,
  onReleaseToPortal,
  onSignPortalPlayer,
  onRecruitCommit,
  onHostOfficialVisit,
  onPitchRecruit,
  onToggleCaptain,
  onPitchPlayerReturn,
}) => {
  const [section, setSection] = useState<'ROSTER' | 'PORTAL' | 'RECRUITING'>(initialSection);
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [starFilter, setStarFilter] = useState<'ALL' | '5' | '4' | '3'>('ALL');
  const [showClassRanks, setShowClassRanks] = useState(false);
  const captainIds = useMemo(() => userTeam.captainIds ?? [], [userTeam.captainIds]);
  const captainSet = useMemo(() => new Set(captainIds), [captainIds]);

  const userRoster = useMemo(
    () =>
      players
        .filter((p) => p.teamId === userTeam.id && p.recruitStatus !== 'INCOMING_COMMIT')
        .sort((a, b) => b.ovr - a.ovr),
    [players, userTeam.id]
  );

  const incomingCommits = useMemo(
    () =>
      players
        .filter((p) => p.teamId === userTeam.id && p.recruitStatus === 'INCOMING_COMMIT')
        .sort((a, b) => b.ovr - a.ovr),
    [players, userTeam.id]
  );

  const teamNeeds = useMemo(() => computeTeamPositionNeeds(userRoster), [userRoster]);
  const nationalClassRanks = useMemo(
    () => computeNcaaRecruitingClassRankings(teams, players),
    [teams, players]
  );
  const userClassRank = useMemo(
    () => nationalClassRanks.find((r) => r.team.id === userTeam.id),
    [nationalClassRanks, userTeam.id]
  );

  const portalPool = useMemo(
    () =>
      players
        .filter((p) => p.teamId === null)
        .filter((p) => posFilter === 'ALL' || p.position === posFilter)
        .sort((a, b) => b.ovr - a.ovr),
    [players, posFilter]
  );

  const recruitPool = useMemo(
    () =>
      recruits
        .filter((p) => {
          if (p.teamId) return false;
          if (posFilter !== 'ALL' && p.position !== posFilter) return false;
          if (starFilter === '5') return p.ovr >= 81;
          if (starFilter === '4') return p.ovr >= 75 && p.ovr < 81;
          if (starFilter === '3') return p.ovr < 75;
          return true;
        })
        .sort((a, b) => b.ovr - a.ovr),
    [recruits, posFilter, starFilter]
  );

  const scholarshipCount = userRoster.length + incomingCommits.length;
  const scholarshipsLeft = Math.max(0, NCAA_SCHOLARSHIP_LIMIT - scholarshipCount);
  const nilRemain = Math.max(0, (userTeam.nilCollectivesBudgetM ?? 14) - (userTeam.nilSpentM ?? 0));

  return (
    <div className="space-y-4">
      {/* Compliance & Scholarship Header */}
      <div className="rounded-xl bg-[#131A26] border border-white/15 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono-tabular text-amber-400 font-semibold uppercase tracking-wider">
            NCAA COMPLIANCE OFFICE · {userTeam.city} {userTeam.name}
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white mt-0.5">
            Roster, Eligibility &amp; 85-Scholarship Portal Hub
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage 4-year college eligibility, apply NCAA Redshirts, recruit 4★/5★ High School prospects, and sign Transfer Portal stars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-[#0B0F17] border border-white/10 px-4 py-2 text-center">
            <div className="text-[11px] text-slate-400">Scholarships Used</div>
            <div className="font-display font-extrabold text-2xl text-white tabular-nums">
              {scholarshipCount} / {NCAA_SCHOLARSHIP_LIMIT}
            </div>
            <div className="text-[10px] text-emerald-400">{scholarshipsLeft} Open Grants</div>
          </div>
          <div className="rounded-lg bg-[#0B0F17] border border-white/10 px-4 py-2 text-center">
            <div className="text-[11px] text-slate-400">NCAA Rules Active</div>
            <div className="font-display font-bold text-base text-amber-400">
              15-Yd DPI · 25-Yd OT
            </div>
            <div className="text-[10px] text-slate-400">Targeting 9-1-4 · 1-Foot Catch</div>
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131A26] p-1.5 rounded-xl border border-white/10 text-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSection('ROSTER')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold ${
              section === 'ROSTER' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Active Roster ({userRoster.length}){incomingCommits.length > 0 ? ` · ${incomingCommits.length} Incoming` : ''}
          </button>
          <button
            onClick={() => setSection('PORTAL')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold ${
              section === 'PORTAL' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Transfer Portal ({portalPool.length})
          </button>
          <button
            onClick={() => setSection('RECRUITING')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold ${
              section === 'RECRUITING' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            HS Recruiting Class ({recruitPool.length})
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {(['ALL', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => setPosFilter(pos)}
              className={`px-2 py-1 rounded text-[11px] font-semibold ${
                posFilter === pos ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: ACTIVE ROSTER, ELIGIBILITY & REDSHIRT RULES */}
      {section === 'ROSTER' && (
        <div className="space-y-4">
          {/* NCAA Rulebook Quick Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> 85-Scholarship Limit
              </div>
              <p className="text-slate-400 mt-1">
                FBS programs may carry up to 85 active scholarship student-athletes per NCAA Bylaw 15.5.
              </p>
            </div>
            <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
              <div className="font-bold text-sky-400">4-Game Redshirt Rule</div>
              <p className="text-slate-400 mt-1">
                Redshirting preserves a full year of eligibility during class advancement at season end.
              </p>
            </div>
            <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
              <div className="font-bold text-emerald-400">Matched-Possession Overtime</div>
              <p className="text-slate-400 mt-1">
                1OT/2OT from 25-yd line (mandatory 2-pt in 2OT); 3OT+ alternating 2-pt shootout from 3-yd line.
              </p>
            </div>
            <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
              <div className="font-bold text-purple-300">On-Field NCAA Rules</div>
              <p className="text-slate-400 mt-1">
                15-yd max DPI, Targeting 9-1-4, 1-foot inbounds catch, 3-yd PAT spot &amp; 1st-down clock stop &lt;2:00.
              </p>
            </div>
          </div>

          {onToggleCaptain && (
            <div className="rounded-lg bg-[#131A26] border border-amber-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-200">
                <Award className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <span className="font-semibold text-white">Team Captains ({captainIds.length}/3):</span>{' '}
                  {captainIds.length > 0
                    ? userRoster
                        .filter((p) => captainSet.has(p.id))
                        .map((p) => `${p.position} ${p.name}`)
                        .join(', ')
                    : 'Name up to 3 student-athlete captains for a +2 AWR leadership boost.'}
                </span>
              </div>
              <span className="text-slate-400 font-mono-tabular">Gold C Patch Active</span>
            </div>
          )}

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="text-left py-2">PLAYER</th>
                  <th className="text-center py-2">POS</th>
                  <th className="text-center py-2">CLASS</th>
                  <th className="text-center py-2">ELIG</th>
                  <th className="text-center py-2">OVR</th>
                  <th className="text-center py-2">SPD / AWR</th>
                  <th className="text-right py-2">NIL VALUE</th>
                  <th className="text-right py-2">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {userRoster
                  .filter((p) => posFilter === 'ALL' || p.position === posFilter)
                  .map((p) => {
                    const isStarter = userTeam.starterOverrideIds?.[p.position] === p.id;
                    const isCaptain = captainSet.has(p.id);
                    return (
                      <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                        <td className="py-2 font-semibold text-white">
                          <span className="inline-flex items-center gap-1.5">
                            {isCaptain && (
                              <span
                                className="inline-flex items-center justify-center w-4 h-4 rounded bg-amber-500 text-slate-950 font-display font-extrabold text-[10px] shrink-0"
                                title="Team Captain (+2 AWR leadership bonus)"
                              >
                                C
                              </span>
                            )}
                            <span>#{p.jersey} {p.name}</span>
                            {isStarter && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                                STARTER
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-2 text-center text-slate-300">{p.position}</td>
                        <td className="py-2 text-center font-mono-tabular text-amber-300 font-semibold">
                          {p.classYear ?? 'SO'}{p.redshirted ? ' (RS)' : ''}
                        </td>
                        <td className="py-2 text-center font-mono-tabular text-slate-300">
                          {p.eligibilityRemaining ?? 3} yrs
                        </td>
                        <td className="py-2 text-center font-mono-tabular font-bold text-white">{p.ovr}</td>
                        <td className="py-2 text-center font-mono-tabular text-slate-400">
                          {p.spd} / {p.awr}
                        </td>
                        <td className="py-2 text-right font-mono-tabular text-emerald-400">
                          ${(p.nilValueM ?? 0.25).toFixed(2)}M
                        </td>
                        <td className="py-2 text-right space-x-1.5 whitespace-nowrap">
                          {onToggleCaptain && (
                            <button
                              onClick={() => onToggleCaptain(p.id)}
                              disabled={!isCaptain && captainIds.length >= 3}
                              className={`px-2 py-1 rounded text-[11px] font-bold border transition-colors ${
                                isCaptain
                                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                                  : captainIds.length >= 3
                                    ? 'bg-[#0B0F17] border-white/5 text-slate-600 cursor-not-allowed'
                                    : 'bg-[#0B0F17] border-white/15 text-slate-300 hover:border-amber-400 hover:text-amber-300'
                              }`}
                              title="Assign/remove Team Captain patch (up to 3 captains; +2 AWR)"
                            >
                              {isCaptain ? 'C✓' : 'C'}
                            </button>
                          )}
                          {!isStarter && (
                            <button
                              onClick={() => onSetStarterOverride(userTeam.id, p.position, p.id)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-[11px]"
                            >
                              Set Starter
                            </button>
                          )}
                          {p.classYear !== 'SR' && (
                            <button
                              onClick={() => onToggleRedshirt(p.id)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold ${
                                p.redshirted
                                  ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                                  : 'bg-[#0B0F17] border border-white/10 text-slate-300 hover:text-white'
                              }`}
                            >
                              {p.redshirted ? 'Redshirted' : 'Redshirt'}
                            </button>
                          )}
                          <button
                            onClick={() => onReleaseToPortal(p.id)}
                            className="px-2 py-1 rounded bg-red-600/20 hover:bg-red-600/35 text-red-300 text-[11px]"
                          >
                            Cut / Portal
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {(() => {
            const draftStockWatch = userRoster
              .filter((p) => (p.classYear === 'JR' || p.classYear === 'SR') && p.ovr >= 79)
              .slice(0, 6);
            if (draftStockWatch.length === 0) return null;
            return (
              <div className="rounded-xl bg-[#131A26] border border-sky-400/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-lg text-white">
                      NFL Draft Stock &amp; NIL Retention Watch ({draftStockWatch.length})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Track upperclassmen drawing NFL scouting grades and pitch $1.20M NIL stay deals to lock them out of early declarations or the portal.
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular text-emerald-400 font-semibold">
                    NIL Collective Left: ${nilRemain.toFixed(2)}M
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {draftStockWatch.map((p) => {
                    const projRound =
                      p.ovr >= 88 ? '1st Round Proj' : p.ovr >= 83 ? '2nd–3rd Round' : 'Day 3 / Priority FA';
                    const canPitch = Boolean(onPitchPlayerReturn) && !p.nilRetentionLocked && nilRemain >= 1.2;
                    return (
                      <div
                        key={p.id}
                        className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            #{p.jersey} {p.name} ({p.position})
                          </div>
                          <div className="text-[11px] font-mono-tabular text-amber-300">
                            {p.classYear} · {p.ovr} OVR · {projRound}
                          </div>
                        </div>
                        {p.nilRetentionLocked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold shrink-0">
                            <CheckCircle2 className="w-3 h-3" />
                            NIL Stay Locked
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canPitch}
                            onClick={() => onPitchPlayerReturn?.(p.id)}
                            className={`px-2.5 py-1.5 rounded text-[11px] font-bold shrink-0 ${
                              canPitch
                                ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {nilRemain < 1.2 ? 'Low NIL' : 'Pitch Stay ($1.2M)'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {incomingCommits.length > 0 && (
            <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-lg text-white">
                    Incoming Recruiting Class ({incomingCommits.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Signed NLI commits are held off the active roster and ineligible for games until Spring Practice and the Annual Spring Game are completed.
                  </p>
                </div>
                <span className="text-xs font-mono-tabular font-semibold text-amber-300">
                  Locked Until Spring Camp
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {incomingCommits
                  .filter((p) => posFilter === 'ALL' || p.position === posFilter)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {p.name} ({p.position})
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-tabular">
                          FR · {p.ovr} OVR · {p.spd} SPD · {p.awr} AWR
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-amber-300 shrink-0">
                        Awaiting Spring
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: TRANSFER PORTAL */}
      {section === 'PORTAL' && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-2xl text-white">NCAA Transfer Portal</h2>
              <p className="text-xs text-slate-400">
                Sign experienced portal transfers using NIL collective funds. Scholarships left: {scholarshipsLeft}.
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-emerald-400 font-semibold">
              NIL Available: ${nilRemain.toFixed(2)}M
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
            {portalPool.slice(0, 60).map((p) => {
              const offerM = Math.max(0.2, Number((p.nilValueM ?? p.askingPrice * 0.12).toFixed(2)));
              const canSign = scholarshipsLeft > 0 && nilRemain >= offerM;
              return (
                <div
                  key={p.id}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {p.name} ({p.position})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {p.classYear ?? 'JR'} · {p.ovr} OVR · {p.spd} SPD · {p.eligibilityRemaining ?? 2}y Elig
                    </div>
                  </div>
                  <button
                    disabled={!canSign}
                    onClick={() => onSignPortalPlayer(p.id, offerM)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] shrink-0 ${
                      canSign
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Sign (${offerM.toFixed(2)}M NIL)
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: HS RECRUITING & SIGNING DAY */}
      {section === 'RECRUITING' && (
        <div className="space-y-4">
          {/* National Recruiting Class Standing + Position Needs Matrix */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono-tabular text-amber-400 font-semibold">
                  NATIONAL CLASS RANK #{userClassRank?.rank ?? '—'} OF {teams.length} · {userClassRank?.classPoints ?? 0} PTS
                </div>
                <h2 className="font-display font-bold text-xl text-white">
                  Program Recruiting Needs &amp; Freshman Class Tracker
                </h2>
                <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  Current Freshmen &amp; Commits: {userClassRank?.commitsCount ?? 0} total · {userClassRank?.fiveStars ?? 0} 5★ · {userClassRank?.fourStars ?? 0} 4★ · {userClassRank?.threeStars ?? 0} 3★ · {incomingCommits.length} Awaiting Spring Enrollment
                </div>
                <div className="text-[11px] text-amber-300 mt-1">
                  New HS recruits cannot join the active roster until Spring Practice and the Spring Game are finished.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClassRanks((v) => !v)}
                className="px-3.5 py-2 rounded-lg bg-[#0B0F17] border border-white/15 hover:border-amber-400 text-xs font-semibold text-amber-300"
              >
                {showClassRanks ? 'Hide National Top 25 Classes' : 'View National Top 25 Classes'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
              {teamNeeds.map((n) => (
                <div
                  key={n.group}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{n.group}</span>
                    <span
                      className={`text-[10px] font-bold ${
                        n.needLevel === 'CRITICAL'
                          ? 'text-red-400'
                          : n.needLevel === 'MODERATE'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {n.needLevel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-tabular">
                    {n.currentCount} / {n.targetCount} Depth
                  </div>
                </div>
              ))}
            </div>

            {showClassRanks && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Top 25 NCAA National Recruiting Class Rankings
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 max-h-60 overflow-y-auto pr-1 text-xs">
                  {nationalClassRanks.slice(0, 25).map((entry) => (
                    <div
                      key={entry.team.id}
                      className={`rounded-lg px-3 py-2 border flex items-center justify-between gap-2 ${
                        entry.team.id === userTeam.id
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-[#0B0F17] border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          #{entry.rank} {entry.team.city}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-tabular">
                          {entry.fiveStars}x5★ · {entry.fourStars}x4★ · {entry.commitsCount} FR
                        </div>
                      </div>
                      <span className="font-mono-tabular font-bold text-amber-400 shrink-0">
                        {entry.classPoints}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-2xl text-white">
                  High School Recruiting &amp; Official Campus Visits
                </h2>
                <p className="text-xs text-slate-400">
                  Pitch NFL Draft pipeline prestige (+1 OVR) or host Official Visits (+2 OVR / +3 AWR) before signing National Letters of Intent ({scholarshipsLeft} scholarships left).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-white/10">
                  {(['ALL', '5', '4', '3'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setStarFilter(st)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                        starFilter === st ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {st === 'ALL' ? 'All Stars' : `${st}★`}
                    </button>
                  ))}
                </div>
                <span className="font-mono-tabular text-sky-300 font-semibold">
                  <MapPin className="w-3.5 h-3.5 inline mr-1" />
                  Official Visits Left: {officialVisitsLeft}
                </span>
                <span className="text-amber-300 font-semibold">
                  Prestige: {userTeam.prestige ?? 80} / 99
                </span>
              </div>
            </div>

            {recruitPool.length === 0 ? (
              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-6 text-center text-xs text-slate-400">
                No prospects match this star/position filter, or all top prospects in this cycle have signed. Advance to the next offseason to scout a fresh Freshman class!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
                {recruitPool.slice(0, 60).map((r) => {
                  const stars = r.ovr >= 81 ? '★★★★★' : r.ovr >= 75 ? '★★★★' : '★★★';
                  const isVisited = Boolean(r.officialVisitHosted);
                  const isPitched = Boolean(r.pipelinePitched);
                  return (
                    <div
                      key={r.id}
                      className={`rounded-lg p-3 border flex items-center justify-between gap-2 text-xs ${
                        isVisited ? 'bg-[#192336] border-sky-400/50' : 'bg-[#0B0F17] border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-amber-400 font-bold">
                          {stars} FRESHMAN {isVisited ? '· VISITED' : ''}{isPitched ? ' · PITCHED' : ''}
                        </div>
                        <div className="font-semibold text-white truncate">
                          {r.name} ({r.position})
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-tabular">
                          {r.ovr} OVR · {r.spd} SPD · {r.awr} AWR · 4y Elig
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <div className="flex items-center gap-1">
                          {!isPitched && onPitchRecruit && (
                            <button
                              onClick={() => onPitchRecruit(r.id)}
                              className="px-2 py-1 rounded font-semibold text-[11px] bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30"
                              title="Pitch Program Tradition & NFL Draft Pipeline (+1 OVR / +2 AWR)"
                            >
                              Pitch
                            </button>
                          )}
                          {!isVisited && onHostOfficialVisit && (
                            <button
                              disabled={officialVisitsLeft <= 0}
                              onClick={() => onHostOfficialVisit(r.id)}
                              className={`px-2 py-1 rounded font-semibold text-[11px] ${
                                officialVisitsLeft > 0
                                  ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/35'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Visit
                            </button>
                          )}
                        </div>
                        <button
                          disabled={scholarshipsLeft <= 0}
                          onClick={() => onRecruitCommit(r.id)}
                          className={`flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg font-bold text-[11px] ${
                            scholarshipsLeft > 0
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <UserPlus className="w-3 h-3" />
                          Sign NLI
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {void CheckCircle2}
    </div>
  );
};
