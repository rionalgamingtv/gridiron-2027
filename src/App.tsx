import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Calendar, Mic2, Monitor, Palette, Play, RefreshCw, Settings, ShieldAlert, Shuffle, Trophy, Users } from 'lucide-react';
import { CombineDraftView } from './components/CombineDraftView';
import { CreateNcaaSchoolModal } from './components/CreateNcaaSchoolModal';
import { CreateTeamBuilder } from './components/CreateTeamBuilder';
import { EspnTickerStrip, EspnTrackerView } from './components/EspnTrackerView';
import { FreeAgencyView } from './components/FreeAgencyView';
import { GameIntroView } from './components/GameIntroView';
import { GameStatsView } from './components/GameStatsView';
import { HallOfFameView } from './components/HallOfFameView';
import { LeaguePlayoffsView } from './components/LeaguePlayoffsView';
import { LiveGameCanvas } from './components/LiveGameCanvas';
import {
  LockerRoomDirectivePayload,
  LockerRoomSubTab,
  LockerRoomView,
  PostGameSpeechPayload,
} from './components/LockerRoomView';
import { NflOperationsView } from './components/NflOperationsView';
import {
  NcaaComplianceRosterView,
  NcaaNilDealsView,
  NcaaRankingsBowlsView,
} from './components/NcaaHubViews';
import { OwnerModeView } from './components/OwnerModeView';
import { PostSaleWorkflowModal } from './components/PostSaleWorkflowModal';
import { PracticeHubView, PracticeType } from './components/PracticeHubView';
import { RecordsView } from './components/RecordsView';
import { RosterCapView } from './components/RosterCapView';
import { TradeCenterView } from './components/TradeCenterView';
import { Windows11InstallerModal } from './components/Windows11InstallerModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  INITIAL_FREE_AGENTS,
  MADDEN27_HERO_IMAGE,
  STADIUM_IMAGES,
  applyLatestRosterUpdateToSave,
  createInitialTeamsAndPlayers,
} from './data/nfl2026Teams';
import {
  NCAA_CONFERENCES,
  NCAA_SCHOLARSHIP_LIMIT,
  NCAA_SCHOOL_TIER_META,
  buildCustomNcaaSchoolAndRoster,
  createInitialNcaaTeamsAndPlayers,
  generateNcaaRecruitPool,
} from './data/ncaa2026Teams';
import {
  BillionaireBuyer,
  ChampionRecord,
  Coach,
  CoachRole,
  CustomNcaaSchoolSpec,
  DefGameplanEmphasis,
  Difficulty,
  DraftPick,
  DraftProspect,
  GameResultPayload,
  HalftimeShowConfig,
  LeagueMode,
  LeaguePhase,
  NcaaConferenceId,
  NcaaPollEntry,
  NewsItem,
  NflBlacklistEntry,
  NilDealRecord,
  OffGameplanEmphasis,
  OwnerCareerState,
  PendingExpansion,
  Player,
  Position,
  ProBowlSeasonRecord,
  RelocationCity,
  RetiredPlayer,
  SavedLiveGameState,
  ScheduledGame,
  SeasonAwardsRecord,
  StadiumStyle,
  SuspensionReason,
  Team,
  WeeklyGameplan,
} from './types/nfl';
import {
  COACH_ROLE_META,
  DEFAULT_NFL_BLACKLIST,
  LEAGUE_PHASE_META,
  MAX_FRANCHISE_SEASONS,
  appendGamesForExpansionMidSeason,
  applySeasonAwardsRewards,
  buildExpansionTeamAndRoster,
  buildRookieFromProspect,
  calculateExtensionChance,
  calculateTeamPayroll,
  canActivateFromInjuredReserve,
  canMoveToInjuredReserve,
  computeLeagueTeamRankings,
  computeNflPlayersOfWeek,
  computeNflPowerRankings,
  createEmptyCareerStats,
  ensureDraftPicks,
  ensureTeamStaff,
  findBlacklistEntry,
  foldSeasonAndProcessRetirements,
  generateDraftClass,
  generateNextPlayoffRound,
  generatePreseasonSchedule,
  generateRandomHalftimeShow,
  generateSeasonSchedule,
  generateWildCardGames,
  getCoachByRole,
  getDifficultyLabel,
  getFranchiseTagCost,
  getMatchupWeather,
  getTeamRatings,
  isPlayerUnavailable,
  normalizeBlacklistName,
  pickBestProspectForCpu,
  pickNextDraftHost,
  processWeeklyInjuries,
  processWeeklySuspensions,
  resetPlayerSeasonStats,
  rollMatchupInjury,
  selectProBowlClass,
  selectSeasonAwards,
  simulateCpuGame,
} from './utils/franchiseEngine';
import {
  appendNcaaSchoolToSchedule,
  applyNcaaAwardsRewards,
  computeHeismanWatch,
  computeNcaaPollRankings,
  generateNcaaBowlAndCfpGames,
  generateNcaaConferenceChampionships,
  generateNcaaSeasonSchedule,
  resolveRivalryGames,
  rolloverNcaaSeason,
  selectAllAmericaClass,
  selectNcaaSeasonAwards,
} from './utils/ncaaEngine';
import { EspnWireSnapshot, generateRandomEspnWire } from './utils/espnTrackerEngine';
import {
  ACTIVE_MODE_STORAGE_KEY,
  APP_UPDATE_VERSION,
  STORAGE_KEY_NCAA,
  STORAGE_KEY_NFL,
  clearPausedGameFromLocalStorage,
  compareFranchiseProgress,
  loadPausedGameFromLocalStorage,
  readFranchiseFromIDB,
  readPausedGameFromIDB,
  saveFranchiseToIDB,
  savePausedGameToIDB,
  savePausedGameToLocalStorage,
  writeFranchiseToLocalStorage,
} from './utils/savePersistence';

type AppMode = 'INTRO' | 'FRANCHISE' | 'OPERATIONS';
type FranchiseTab =
  | 'GAMEDAY'
  | 'LOCKER_ROOM'
  | 'PRACTICE'
  | 'STATS'
  | 'STANDINGS'
  | 'RECORDS'
  | 'ROSTER'
  | 'TRADES'
  | 'FREE_AGENCY'
  | 'DRAFT'
  | 'HOF'
  | 'OWNER'
  | 'ESPN';

export interface FranchiseSaveState {
  leagueMode?: LeagueMode;
  appUpdateVersion?: string;
  savedAt?: number;
  seasonYear: number;
  franchiseSeasonNumber: number;
  currentWeek: number;
  preseasonWeek: number; // 1-3 exhibition games, 4 = league-wide Bye Week
  preseasonSchedule: ScheduledGame[];
  leaguePhase: LeaguePhase;
  userTeamId: string;
  difficulty: Difficulty;
  teams: Team[];
  players: Player[];
  retiredPlayers: RetiredPlayer[];
  proBowlBySeason: ProBowlSeasonRecord[];
  seasonAwards: SeasonAwardsRecord[];
  lastOffseasonProcessedYear: number;
  schedule: ScheduledGame[];
  news: NewsItem[];
  champions: ChampionRecord[];
  pendingExpansions: PendingExpansion[];
  halftimeShow: HalftimeShowConfig;
  halftimeHistory: HalftimeShowConfig[];
  pausedGame?: SavedLiveGameState | null;
  activeGameId?: string | null;
  draftYear: number;
  draftHostCity: string;
  draftHostVenue: string;
  superBowlVenue: string;
  superBowlCity: string;
  draftPicks: DraftPick[];
  prospects: DraftProspect[];
  scoutingPoints: number;
  combineCompleted: boolean;
  draftActive: boolean;
  draftCursor: number;
  ownerCareer: OwnerCareerState;
  lockerRoomActionsDone?: Record<string, string>;
  franchiseTagUsedYear?: number;
  officialVisitsCount?: number;
  weeklyGameplan?: WeeklyGameplan;
  nflBlacklist?: NflBlacklistEntry[];
  ncaaRecruits?: Player[];
  ncaaPoll?: NcaaPollEntry[];
  nilDeals?: NilDealRecord[];
  ncaaSpringPracticeDone?: boolean;
  ncaaSpringGamePlayed?: boolean;
}

const DEFAULT_OWNER_CAREER: OwnerCareerState = {
  personalWealthB: 0,
  seasonsOwned: 1,
  franchisesSold: [],
  status: 'ACTIVE',
};

function createFreshFranchise(selectedTeamId = 'kc'): FranchiseSaveState {
  const { teams, players } = createInitialTeamsAndPlayers();
  const allPlayers = [...players, ...INITIAL_FREE_AGENTS];
  const schedule = generateSeasonSchedule(teams);
  const draftYear = 2027;
  const host = pickNextDraftHost(undefined, draftYear);

  return {
    leagueMode: 'NFL',
    seasonYear: 2026,
    franchiseSeasonNumber: 1,
    currentWeek: 1,
    preseasonWeek: 1,
    preseasonSchedule: [],
    leaguePhase: 'REGULAR_SEASON',
    userTeamId: selectedTeamId,
    difficulty: 'ALL_MADDEN',
    teams,
    players: allPlayers,
    retiredPlayers: [],
    proBowlBySeason: [],
    seasonAwards: [],
    lastOffseasonProcessedYear: 0,
    schedule,
    news: [
      {
        id: 'news_init_1',
        week: 1,
        category: 'GAME',
        headline: '2026–2027 NFL Season Kickoff & $301.2M Salary Cap Active',
        detail:
          'All 32 franchises updated with 2026–27 rosters & coaching staffs, randomized schedules/bye weeks, Create-A-Team studio, and billionaire franchise acquisition market.',
      },
    ],
    champions: [],
    pendingExpansions: [],
    halftimeShow: generateRandomHalftimeShow(2026, false),
    halftimeHistory: [],
    pausedGame: null,
    activeGameId: null,
    draftYear,
    draftHostCity: host.city,
    draftHostVenue: host.venue,
    superBowlVenue: 'SoFi Stadium',
    superBowlCity: 'Inglewood, CA',
    draftPicks: ensureDraftPicks(teams, [], draftYear),
    prospects: generateDraftClass(draftYear, Math.max(260, teams.length * 7 + 36)),
    scoutingPoints: 15,
    combineCompleted: false,
    draftActive: false,
    draftCursor: 0,
    ownerCareer: { ...DEFAULT_OWNER_CAREER },
    nflBlacklist: [...DEFAULT_NFL_BLACKLIST],
  };
}

function createFreshNcaaFranchise(selectedTeamId = 'ncaa_osu'): FranchiseSaveState {
  const { teams, players } = createInitialNcaaTeamsAndPlayers();
  const schedule = generateNcaaSeasonSchedule(teams);
  const pollRes = computeNcaaPollRankings(teams, players, schedule);
  const rankedTeams = teams.map((t) => ({
    ...t,
    apRank: pollRes.rankByTeamId.get(t.id) ?? null,
    cfpRank: null,
  }));
  const recruits = generateNcaaRecruitPool(2027, 200).slice(0, 120);

  return {
    leagueMode: 'NCAA',
    seasonYear: 2026,
    franchiseSeasonNumber: 1,
    currentWeek: 1,
    preseasonWeek: 1,
    preseasonSchedule: [],
    leaguePhase: 'REGULAR_SEASON',
    userTeamId: selectedTeamId,
    difficulty: 'ALL_MADDEN',
    teams: rankedTeams,
    players,
    retiredPlayers: [],
    proBowlBySeason: [],
    seasonAwards: [],
    lastOffseasonProcessedYear: 0,
    schedule,
    news: [
      {
        id: 'ncaa_init_1',
        week: 1,
        category: 'GAME',
        headline: '2026–2027 NCAA FBS Season Opens Across All 134 Programs!',
        detail:
          'AP Top 25 rankings live, locked conference games paired with randomized OOC schedules, NIL collectives open, 12-team CFP & 40+ Bowl Games active under NCAA rules.',
      },
    ],
    champions: [],
    pendingExpansions: [],
    halftimeShow: generateRandomHalftimeShow(2026, false),
    halftimeHistory: [],
    pausedGame: null,
    activeGameId: null,
    draftYear: 2027,
    draftHostCity: 'Indianapolis, IN',
    draftHostVenue: 'Lucas Oil Stadium',
    superBowlVenue: 'Hard Rock Stadium',
    superBowlCity: 'Miami Gardens, FL',
    draftPicks: [],
    prospects: [],
    scoutingPoints: 0,
    combineCompleted: false,
    draftActive: false,
    draftCursor: 0,
    ownerCareer: { ...DEFAULT_OWNER_CAREER },
    ncaaRecruits: recruits,
    ncaaPoll: pollRes.rankings,
    nilDeals: [],
  };
}

function normalizeNcaaSave(parsed: FranchiseSaveState): FranchiseSaveState {
  const pureNcaaTeams = (parsed.teams ?? []).filter((t) => t.ncaaConference != null);
  const teams = pureNcaaTeams.length >= 100 ? pureNcaaTeams : createInitialNcaaTeamsAndPlayers().teams;
  const userTeamExists = teams.some((t) => t.id === parsed.userTeamId);
  const userTeamId = userTeamExists ? parsed.userTeamId : 'ncaa_osu';

  const poll =
    parsed.ncaaPoll && parsed.ncaaPoll.length > 0 && parsed.ncaaPoll.some((e) => teams.some((t) => t.id === e.teamId))
      ? parsed.ncaaPoll
      : computeNcaaPollRankings(teams, parsed.players ?? [], parsed.schedule ?? []).rankings;

  return {
    ...parsed,
    leagueMode: 'NCAA',
    teams: teams.map((t, idx) => ensureTeamStaff(t, idx)),
    userTeamId,
    schedule: parsed.schedule ?? [],
    preseasonSchedule: parsed.leaguePhase === 'SPRING_PRACTICE' ? parsed.preseasonSchedule ?? [] : [],
    retiredPlayers: parsed.retiredPlayers ?? [],
    proBowlBySeason: parsed.proBowlBySeason ?? [],
    seasonAwards: parsed.seasonAwards ?? [],
    champions: parsed.champions ?? [],
    pendingExpansions: [],
    halftimeShow: parsed.halftimeShow ?? generateRandomHalftimeShow(parsed.seasonYear ?? 2026, false),
    halftimeHistory: parsed.halftimeHistory ?? [],
    pausedGame: null,
    activeGameId: parsed.activeGameId ?? null,
    ownerCareer: parsed.ownerCareer ?? { ...DEFAULT_OWNER_CAREER },
    lockerRoomActionsDone: parsed.lockerRoomActionsDone ?? {},
    ncaaRecruits: parsed.ncaaRecruits ?? generateNcaaRecruitPool((parsed.seasonYear ?? 2026) + 1, 120),
    ncaaPoll: poll,
    nilDeals: parsed.nilDeals ?? [],
    ncaaSpringPracticeDone: parsed.ncaaSpringPracticeDone ?? false,
    ncaaSpringGamePlayed: parsed.ncaaSpringGamePlayed ?? false,
  };
}

function normalizeNflSave(parsed: FranchiseSaveState): FranchiseSaveState {
  const pureNflTeams = (parsed.teams ?? []).filter((t) => !t.ncaaConference);
  const teams = pureNflTeams.length >= 32 ? pureNflTeams : createInitialTeamsAndPlayers().teams;
  const userTeamExists = teams.some((t) => t.id === parsed.userTeamId);
  const userTeamId = userTeamExists ? parsed.userTeamId : 'buf';

  const dYear = parsed.draftYear ?? parsed.seasonYear + 1;
  const neededProspects = Math.max(260, teams.length * 7 + 36);
  const sYear = parsed.seasonYear ?? 2026;
  const fallbackHost = pickNextDraftHost(undefined, dYear);
  const existingNflIds = new Set([
    ...parsed.players.map((p) => p.id),
    ...(parsed.retiredPlayers ?? []).map((r) => r.id),
  ]);
  const missingInitialFreeAgents = INITIAL_FREE_AGENTS.filter(
    (fa) => !existingNflIds.has(fa.id)
  );
  return {
    ...parsed,
    leagueMode: 'NFL',
    teams: teams.map((t, idx) => ensureTeamStaff(t, idx)),
    userTeamId,
    players:
      missingInitialFreeAgents.length > 0
        ? [...parsed.players, ...missingInitialFreeAgents]
        : parsed.players,
    schedule: (parsed.schedule ?? []).filter((g) => !g.id.startsWith('exh_')),
    franchiseSeasonNumber: parsed.franchiseSeasonNumber ?? Math.max(1, sYear - 2025),
    preseasonWeek: parsed.preseasonWeek ?? 1,
    preseasonSchedule: parsed.preseasonSchedule ?? [],
    leaguePhase:
      parsed.leaguePhase ?? (parsed.currentWeek >= 19 ? 'PLAYOFFS' : 'REGULAR_SEASON'),
    retiredPlayers: parsed.retiredPlayers ?? [],
    proBowlBySeason: parsed.proBowlBySeason ?? [],
    seasonAwards: parsed.seasonAwards ?? [],
    lastOffseasonProcessedYear: parsed.lastOffseasonProcessedYear ?? 0,
    halftimeShow: parsed.halftimeShow ?? generateRandomHalftimeShow(sYear, false),
    halftimeHistory: parsed.halftimeHistory ?? [],
    pendingExpansions: parsed.pendingExpansions ?? [],
    pausedGame: parsed.pausedGame ?? null,
    activeGameId: parsed.activeGameId ?? null,
    draftYear: dYear,
    draftHostCity: parsed.draftHostCity ?? fallbackHost.city,
    draftHostVenue: parsed.draftHostVenue ?? fallbackHost.venue,
    superBowlVenue: parsed.superBowlVenue ?? 'SoFi Stadium',
    superBowlCity: parsed.superBowlCity ?? 'Inglewood, CA',
    draftPicks: ensureDraftPicks(teams, parsed.draftPicks ?? [], dYear),
    prospects:
      parsed.prospects &&
      (parsed.draftActive || parsed.prospects.length >= teams.length * 7)
        ? parsed.prospects
        : generateDraftClass(dYear, neededProspects),
    scoutingPoints: parsed.scoutingPoints ?? 15,
    combineCompleted: parsed.combineCompleted ?? false,
    draftActive: parsed.draftActive ?? false,
    draftCursor: parsed.draftCursor ?? 0,
    ownerCareer: parsed.ownerCareer ?? {
      ...DEFAULT_OWNER_CAREER,
      seasonsOwned: parsed.franchiseSeasonNumber ?? Math.max(1, sYear - 2025),
    },
    lockerRoomActionsDone: parsed.lockerRoomActionsDone ?? {},
    nflBlacklist: parsed.nflBlacklist ?? [...DEFAULT_NFL_BLACKLIST],
  };
}

function loadSavedFranchiseForMode(mode: LeagueMode): {
  save: FranchiseSaveState;
  updatedFromPriorVersion: boolean;
  wasExistingSave: boolean;
} {
  if (mode === 'NCAA') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_NCAA);
      if (raw) {
        const parsed = JSON.parse(raw) as FranchiseSaveState;
        const hasNcaaTeams = parsed.teams?.some((t) => t.ncaaConference != null);
        if (parsed && hasNcaaTeams && (parsed.teams?.length ?? 0) >= 100) {
          return {
            save: normalizeNcaaSave(parsed),
            updatedFromPriorVersion: parsed.appUpdateVersion !== APP_UPDATE_VERSION,
            wasExistingSave: true,
          };
        }
      }
    } catch {
      // Fallback to fresh NCAA state
    }
    return {
      save: {
        ...createFreshNcaaFranchise('ncaa_osu'),
        appUpdateVersion: APP_UPDATE_VERSION,
        savedAt: Date.now(),
      },
      updatedFromPriorVersion: false,
      wasExistingSave: false,
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY_NFL);
    if (raw) {
      const parsed = JSON.parse(raw) as FranchiseSaveState;
      const hasOnlyNflTeams = parsed.teams?.length > 0 && !parsed.teams.some((t) => t.ncaaConference != null);
      if (parsed && hasOnlyNflTeams && (parsed.teams?.length ?? 0) >= 32) {
        return {
          save: normalizeNflSave(parsed),
          updatedFromPriorVersion: parsed.appUpdateVersion !== APP_UPDATE_VERSION,
          wasExistingSave: true,
        };
      }
    }
  } catch {
    // Fallback to fresh NFL state
  }
  return {
    save: {
      ...createFreshFranchise('buf'),
      appUpdateVersion: APP_UPDATE_VERSION,
      savedAt: Date.now(),
    },
    updatedFromPriorVersion: false,
    wasExistingSave: false,
  };
}

function getUnplayedGameIdSet(save: FranchiseSaveState): Set<string> {
  const ids = new Set<string>();
  for (const g of save.schedule ?? []) {
    if (!g.played) ids.add(g.id);
  }
  for (const g of save.preseasonSchedule ?? []) {
    if (!g.played) ids.add(g.id);
  }
  return ids;
}

export default function App() {
  const initialBootRef = useRef<{
    state: FranchiseSaveState;
    pausedGame: SavedLiveGameState | null;
    updateNotice: string | null;
  } | null>(null);

  if (!initialBootRef.current) {
    let initialMode: LeagueMode = 'NFL';
    try {
      const m = localStorage.getItem(ACTIVE_MODE_STORAGE_KEY);
      if (m === 'NCAA') initialMode = 'NCAA';
    } catch {
      // Ignore storage errors
    }
    const loaded = loadSavedFranchiseForMode(initialMode);
    const validIds = getUnplayedGameIdSet(loaded.save);
    const localPaused = loadPausedGameFromLocalStorage(initialMode, validIds);
    const candidatePaused =
      localPaused ??
      (loaded.save.pausedGame && validIds.has(loaded.save.pausedGame.gameId)
        ? loaded.save.pausedGame
        : null);

    let resolvedActiveGameId = loaded.save.activeGameId ?? null;
    if (resolvedActiveGameId && !validIds.has(resolvedActiveGameId)) {
      resolvedActiveGameId = null;
    }
    if (!resolvedActiveGameId && loaded.updatedFromPriorVersion && candidatePaused) {
      // App updated while a game was paused/running: pause into resume screen without rolling back week
      resolvedActiveGameId = candidatePaused.gameId;
    }

    const notice = loaded.updatedFromPriorVersion
      ? candidatePaused
        ? `Update applied — Week ${loaded.save.currentWeek} (${loaded.save.seasonYear}) preserved. Your game is stopped and ready to continue.`
        : `Update applied — Week ${loaded.save.currentWeek} (${loaded.save.seasonYear}) preserved with zero rollback.`
      : null;

    initialBootRef.current = {
      state: {
        ...loaded.save,
        activeGameId: resolvedActiveGameId,
        appUpdateVersion: APP_UPDATE_VERSION,
      },
      pausedGame: candidatePaused,
      updateNotice: notice,
    };
  }

  const [state, setState] = useState<FranchiseSaveState>(() => initialBootRef.current!.state);
  const [pausedGame, setPausedGame] = useState<SavedLiveGameState | null>(
    () => initialBootRef.current!.pausedGame
  );
  const pausedGameRef = useRef<SavedLiveGameState | null>(pausedGame);
  pausedGameRef.current = pausedGame;

  const [updateNotice, setUpdateNotice] = useState<string | null>(
    () => initialBootRef.current!.updateNotice
  );
  const forceResetEpochRef = useRef<number>(0);

  const [appMode, setAppMode] = useState<AppMode>('INTRO');
  const [activeTab, setActiveTab] = useState<FranchiseTab>('GAMEDAY');
  const [lockerRoomTabHint, setLockerRoomTabHint] = useState<LockerRoomSubTab>('COACH_MEETINGS');
  const [standingsTabHint, setStandingsTabHint] = useState<
    'PLAYOFFS' | 'AWARDS' | 'PRO_BOWL' | 'POWER_RANKINGS' | 'HEISMAN_RIVALRIES'
  >('PLAYOFFS');
  const [activeGameId, setActiveGameIdState] = useState<string | null>(
    () => initialBootRef.current!.state.activeGameId ?? null
  );
  const [resumePromptPending, setResumePromptPending] = useState<boolean>(() =>
    Boolean(
      initialBootRef.current!.state.activeGameId &&
        initialBootRef.current!.pausedGame?.gameId === initialBootRef.current!.state.activeGameId
    )
  );
  const [showTeamPicker, setShowTeamPicker] = useState(false);
  const [teamPickerSearch, setTeamPickerSearch] = useState('');
  const [teamPickerConf, setTeamPickerConf] = useState<'ALL' | NcaaConferenceId>('ALL');
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [showCreateSchoolModal, setShowCreateSchoolModal] = useState(false);
  const [showWin11Installer, setShowWin11Installer] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [espnNonce, setEspnNonce] = useState(0);
  const [espnWire, setEspnWire] = useState<EspnWireSnapshot>(() =>
    generateRandomEspnWire({
      week: state.currentWeek,
      seasonYear: state.seasonYear,
      leagueMode: state.leagueMode === 'NCAA' ? 'NCAA' : 'NFL',
      teams: state.teams,
      schedule: state.schedule,
      nonce: 0,
    })
  );
  const pwa = usePWAInstall();

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    let unsubscribeDesktopFs: (() => void) | undefined;
    if (window.gridironDesktop?.isDesktopApp) {
      window.gridironDesktop.getFullscreen?.().then((val) => setIsFullscreen(Boolean(val))).catch(() => {});
      unsubscribeDesktopFs = window.gridironDesktop.onFullscreenChange?.((val) => setIsFullscreen(val));
    }
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      unsubscribeDesktopFs?.();
    };
  }, []);

  const setFullscreenMode = (full: boolean) => {
    if (window.gridironDesktop?.isDesktopApp && window.gridironDesktop.setFullscreen) {
      window.gridironDesktop.setFullscreen(full).then((actual) => setIsFullscreen(actual)).catch(() => {});
      return;
    }
    if (full) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  const latestStateRef = useRef<FranchiseSaveState>(state);
  latestStateRef.current = state;
  const saveDirtyRef = useRef<boolean>(false);

  const clearPausedGame = useCallback((modeOverride?: LeagueMode) => {
    const mode: LeagueMode =
      modeOverride ?? ((latestStateRef.current.leagueMode ?? 'NFL') === 'NCAA' ? 'NCAA' : 'NFL');
    pausedGameRef.current = null;
    setPausedGame(null);
    clearPausedGameFromLocalStorage(mode);
    void savePausedGameToIDB(mode, null);
  }, []);

  const setActiveGameId = useCallback((id: string | null, showResume = false) => {
    setActiveGameIdState(id);
    setResumePromptPending(showResume);
    if (id === null) {
      setPausedGame(pausedGameRef.current);
    }
    setState((prev) => (prev.activeGameId === id ? prev : { ...prev, activeGameId: id }));
  }, []);

  const flushFranchiseSave = useCallback((options?: { allowRollback?: boolean }) => {
    if (!saveDirtyRef.current && !options?.allowRollback) return;
    saveDirtyRef.current = false;
    const mode: LeagueMode = latestStateRef.current.leagueMode === 'NCAA' ? 'NCAA' : 'NFL';
    const stamped: FranchiseSaveState = {
      ...latestStateRef.current,
      pausedGame: null,
      appUpdateVersion: APP_UPDATE_VERSION,
      savedAt: Date.now(),
    };
    writeFranchiseToLocalStorage(mode, stamped, options);
    void saveFranchiseToIDB(mode, stamped);
    if (pausedGameRef.current) {
      savePausedGameToLocalStorage(mode, pausedGameRef.current);
      void savePausedGameToIDB(mode, pausedGameRef.current);
    }
  }, []);

  const hydrateNewerIdbSaveForMode = useCallback(
    async (targetMode: LeagueMode, epochAtStart: number) => {
      const [idbSave, idbPaused] = await Promise.all([
        readFranchiseFromIDB(targetMode),
        readPausedGameFromIDB(targetMode),
      ]);
      if (forceResetEpochRef.current !== epochAtStart) return;
      const currentMode: LeagueMode = (latestStateRef.current.leagueMode ?? 'NFL') === 'NCAA' ? 'NCAA' : 'NFL';
      if (currentMode !== targetMode) return;

      let effectiveSave = latestStateRef.current;
      let upgradedWeek = false;
      if (idbSave) {
        const normalizedIdb =
          targetMode === 'NCAA'
            ? idbSave.teams?.length >= 100
              ? normalizeNcaaSave(idbSave)
              : null
            : idbSave.teams?.length >= 32
              ? normalizeNflSave(idbSave)
              : null;
        if (normalizedIdb && compareFranchiseProgress(normalizedIdb, latestStateRef.current) > 0) {
          upgradedWeek = true;
          effectiveSave = {
            ...normalizedIdb,
            appUpdateVersion: APP_UPDATE_VERSION,
          };
          setState(effectiveSave);
          writeFranchiseToLocalStorage(targetMode, effectiveSave, { allowRollback: false });
        }
      }

      if (idbPaused) {
        const validIds = getUnplayedGameIdSet(effectiveSave);
        if (
          validIds.has(idbPaused.gameId) &&
          (!pausedGameRef.current || idbPaused.savedAt > pausedGameRef.current.savedAt)
        ) {
          pausedGameRef.current = idbPaused;
          setPausedGame(idbPaused);
          savePausedGameToLocalStorage(targetMode, idbPaused);
          if (effectiveSave.activeGameId === idbPaused.gameId) {
            setActiveGameIdState(idbPaused.gameId);
            setResumePromptPending(true);
          }
        }
      }

      if (upgradedWeek) {
        setUpdateNotice(
          `Recovered latest Week ${effectiveSave.currentWeek} (${effectiveSave.seasonYear}) progress with zero rollback.`
        );
      }
    },
    []
  );

  // Check IndexedDB once on startup to ensure localStorage never rolled back a newer week or paused game
  useEffect(() => {
    const startEpoch = forceResetEpochRef.current;
    const mode: LeagueMode = (latestStateRef.current.leagueMode ?? 'NFL') === 'NCAA' ? 'NCAA' : 'NFL';
    void hydrateNewerIdbSaveForMode(mode, startEpoch);
  }, [hydrateNewerIdbSaveForMode]);

  const handleToggleLeagueMode = useCallback(
    (targetMode: LeagueMode) => {
      const currentMode: LeagueMode = (latestStateRef.current.leagueMode ?? 'NFL') === 'NCAA' ? 'NCAA' : 'NFL';
      if (currentMode === targetMode) return;
      saveDirtyRef.current = true;
      flushFranchiseSave();
      try {
        localStorage.setItem(ACTIVE_MODE_STORAGE_KEY, targetMode);
      } catch {
        // Ignore storage errors
      }
      const loadedTarget = loadSavedFranchiseForMode(targetMode);
      const validIds = getUnplayedGameIdSet(loadedTarget.save);
      const targetPaused = loadPausedGameFromLocalStorage(targetMode, validIds);
      const targetActiveId =
        loadedTarget.save.activeGameId && validIds.has(loadedTarget.save.activeGameId)
          ? loadedTarget.save.activeGameId
          : null;

      pausedGameRef.current = targetPaused;
      setPausedGame(targetPaused);
      setActiveGameIdState(targetActiveId);
      setResumePromptPending(Boolean(targetActiveId && targetPaused?.gameId === targetActiveId));
      setActiveTab('GAMEDAY');
      setTeamPickerSearch('');
      setTeamPickerConf('ALL');
      setState({
        ...loadedTarget.save,
        activeGameId: targetActiveId,
        appUpdateVersion: APP_UPDATE_VERSION,
      });

      const epochSnap = forceResetEpochRef.current;
      void hydrateNewerIdbSaveForMode(targetMode, epochSnap);
    },
    [flushFranchiseSave, hydrateNewerIdbSaveForMode]
  );

  const playedCountForFlush = useMemo(
    () =>
      state.schedule.reduce((acc, g) => acc + (g.played ? 1 : 0), 0) +
      state.preseasonSchedule.reduce((acc, g) => acc + (g.played ? 1 : 0), 0),
    [state.schedule, state.preseasonSchedule]
  );
  const criticalProgressKey = `${state.leagueMode ?? 'NFL'}:${state.seasonYear}:${state.franchiseSeasonNumber}:${state.currentWeek}:${state.leaguePhase}:${state.preseasonWeek}:${state.activeGameId ?? ''}:${playedCountForFlush}:${state.teams.length}:${state.players.length}:${(state.nflBlacklist ?? []).length}`;
  const lastCriticalKeyRef = useRef<string>(criticalProgressKey);

  useEffect(() => {
    saveDirtyRef.current = true;
    if (lastCriticalKeyRef.current !== criticalProgressKey) {
      lastCriticalKeyRef.current = criticalProgressKey;
      // Flush immediately on week advance, game completion, entering/exiting live game, or roster/team updates
      flushFranchiseSave();
      return;
    }
    const id = window.setTimeout(() => {
      flushFranchiseSave();
    }, 250);
    return () => window.clearTimeout(id);
  }, [state, criticalProgressKey, flushFranchiseSave]);

  useEffect(() => {
    const mode: LeagueMode = latestStateRef.current.leagueMode === 'NCAA' ? 'NCAA' : 'NFL';
    setEspnWire(
      generateRandomEspnWire({
        week: latestStateRef.current.currentWeek,
        seasonYear: latestStateRef.current.seasonYear,
        leagueMode: mode,
        teams: latestStateRef.current.teams,
        schedule: latestStateRef.current.schedule,
        nonce: espnNonce,
      })
    );
  }, [espnNonce, state.currentWeek, state.seasonYear, state.leagueMode]);

  const handleRandomizeEspnWire = useCallback(() => {
    setEspnNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const handleFlush = () => {
      saveDirtyRef.current = true;
      flushFranchiseSave();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush();
      }
    };
    window.addEventListener('beforeunload', handleFlush);
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      handleFlush();
      window.removeEventListener('beforeunload', handleFlush);
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushFranchiseSave]);

  const userTeam = useMemo(
    () => state.teams.find((t) => t.id === state.userTeamId) ?? state.teams[0],
    [state.teams, state.userTeamId]
  );

  const userPayroll = useMemo(
    () => calculateTeamPayroll(userTeam, state.players),
    [userTeam, state.players]
  );

  const userRatings = useMemo(
    () => getTeamRatings(userTeam, state.players),
    [userTeam, state.players]
  );

  const leagueRankMap = useMemo(() => {
    const map = new Map<string, { offRank: number; defRank: number; ovrRank: number }>();
    computeLeagueTeamRankings(state.teams, state.players, state.schedule).forEach((r) => {
      map.set(r.team.id, { offRank: r.offRank, defRank: r.defRank, ovrRank: r.ovrRank });
    });
    return map;
  }, [state.teams, state.players, state.schedule]);

  const userNextGame = useMemo(() => {
    if (state.leagueMode === 'NCAA' && state.leaguePhase === 'SPRING_PRACTICE') {
      return state.preseasonSchedule.find(
        (g) => !g.played && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
      );
    }
    if (state.leaguePhase === 'PRESEASON') {
      if (state.preseasonWeek > 3) return undefined;
      return state.preseasonSchedule.find(
        (g) =>
          g.week === state.preseasonWeek &&
          !g.played &&
          (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
      );
    }
    if (state.leaguePhase !== 'REGULAR_SEASON' && state.leaguePhase !== 'PLAYOFFS') {
      return undefined;
    }
    return state.schedule.find(
      (g) =>
        g.week === state.currentWeek &&
        !g.played &&
        (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
    );
  }, [
    state.leagueMode,
    state.leaguePhase,
    state.preseasonWeek,
    state.preseasonSchedule,
    state.schedule,
    state.currentWeek,
    userTeam.id,
  ]);

  const activeGame = useMemo(() => {
    if (!activeGameId) return null;
    return (
      state.schedule.find((g) => g.id === activeGameId) ??
      state.preseasonSchedule.find((g) => g.id === activeGameId) ??
      null
    );
  }, [activeGameId, state.schedule, state.preseasonSchedule]);

  const userSuspendedCount = useMemo(
    () => state.players.filter((p) => p.teamId === userTeam.id && p.suspensionWeeks > 0).length,
    [state.players, userTeam.id]
  );

  const userMedicalSummary = useMemo(() => {
    const mine = state.players.filter((p) => p.teamId === userTeam.id);
    const injuredOut = mine.filter((p) => (p.injuryWeeks ?? 0) > 0 && !p.onInjuredReserve).length;
    const onIR = mine.filter((p) => Boolean(p.onInjuredReserve)).length;
    const irEligible = mine.filter((p) => canMoveToInjuredReserve(p)).length;
    const irReady = mine.filter((p) => canActivateFromInjuredReserve(p)).length;
    return { injuredOut, onIR, irEligible, irReady };
  }, [state.players, userTeam.id]);

  // Commit a completed game result (from Live Canvas OR CPU Sim)
  const applyGameResult = useCallback(
    (
      gameId: string,
      homeScore: number,
      awayScore: number,
      quarterScores: { home: number[]; away: number[] },
      overtime: boolean,
      boxScore?: GameResultPayload['boxScore'],
      mvpName?: string,
      mvpLine?: string,
      skipSeasonStatMerge = false
    ) => {
      setState((prev) => {
        const game =
          prev.schedule.find((g) => g.id === gameId) ??
          prev.preseasonSchedule.find((g) => g.id === gameId);
        if (!game || game.played) return prev;

        // Preseason Exhibition / NCAA Spring Game: save box score & winner cleanly without touching Regular Season standings or stats!
        if (game.isPreseason) {
          const isNcaaSpringGame = prev.leagueMode === 'NCAA' && prev.leaguePhase === 'SPRING_PRACTICE';
          const updatedPreseason = prev.preseasonSchedule.map((g) =>
            g.id === gameId
              ? {
                  ...g,
                  played: true,
                  homeScore,
                  awayScore,
                  quarterScores,
                  overtime,
                  boxScore: boxScore ?? g.boxScore,
                  mvpName: mvpName ?? g.mvpName,
                  mvpLine: mvpLine ?? g.mvpLine,
                }
              : g
          );
          let nextPlayers = prev.players;
          let nextNews = prev.news;
          if (!isNcaaSpringGame && !skipSeasonStatMerge && Math.random() < 0.06) {
            const rolled = rollMatchupInjury({
              players: nextPlayers,
              teams: prev.teams,
              homeTeamId: game.homeTeamId,
              awayTeamId: game.awayTeamId,
              week: game.week,
              userTeamId: prev.userTeamId,
              autoCpuIR: true,
            });
            if (rolled.injuredPlayer) {
              nextPlayers = rolled.players;
              if (rolled.news) nextNews = [rolled.news, ...nextNews].slice(0, 60);
            }
          }

          if (isNcaaSpringGame) {
            const bothComplete = Boolean(prev.ncaaSpringPracticeDone);
            if (bothComplete) {
              nextPlayers = nextPlayers.map((p) =>
                p.recruitStatus === 'INCOMING_COMMIT'
                  ? { ...p, recruitStatus: 'ENROLLED', transferPortalStatus: 'ROSTERED' }
                  : p
              );
              nextNews = [
                {
                  id: `news_spring_enroll_${Date.now()}`,
                  week: 1,
                  category: 'DRAFT',
                  headline: `${prev.seasonYear} Spring Practice & Spring Game Complete — Recruits Activated!`,
                  detail: `All incoming high school commits have cleared spring camp and are now actively enrolled on the 85-man Fall roster.`,
                  teamId: prev.userTeamId,
                } satisfies NewsItem,
                ...nextNews,
              ].slice(0, 60);
            } else {
              nextNews = [
                {
                  id: `news_spring_game_${Date.now()}`,
                  week: 1,
                  category: 'GAME',
                  headline: `${prev.seasonYear} Annual Spring Game Complete (${awayScore}–${homeScore})`,
                  detail: `Complete Spring Practice in Practice & Film (or on Game Day) to activate incoming commits onto the active roster.`,
                  teamId: prev.userTeamId,
                } satisfies NewsItem,
                ...nextNews,
              ].slice(0, 60);
            }
          }

          return {
            ...prev,
            players: nextPlayers,
            news: nextNews,
            preseasonSchedule: updatedPreseason,
            ncaaSpringGamePlayed: isNcaaSpringGame ? true : prev.ncaaSpringGamePlayed,
            pausedGame: null,
          };
        }

        const updatedSchedule = prev.schedule.map((g) =>
          g.id === gameId
            ? {
                ...g,
                played: true,
                homeScore,
                awayScore,
                quarterScores,
                overtime,
                boxScore: boxScore ?? g.boxScore,
                mvpName: mvpName ?? g.mvpName,
                mvpLine: mvpLine ?? g.mvpLine,
              }
            : g
        );

        const isNcaaMode = prev.leagueMode === 'NCAA';
        const prevPollMap = new Map<string, number>();
        (prev.ncaaPoll ?? []).forEach((r) => prevPollMap.set(r.teamId, r.rank));

        // Update standings only during Regular Season (NFL: weeks 1-18; NCAA: weeks 1-13)
        let finalTeams = prev.teams.map((t) => {
          let updated = { ...t };
          const isRegSeasonGame = !game.isPlayoff && !game.isBowlGame && !game.isConferenceChampionship;
          if (isRegSeasonGame && (t.id === game.homeTeamId || t.id === game.awayTeamId)) {
            const isHome = t.id === game.homeTeamId;
            const myPts = isHome ? homeScore : awayScore;
            const oppPts = isHome ? awayScore : homeScore;
            updated = {
              ...updated,
              wins: updated.wins + (myPts > oppPts ? 1 : 0),
              losses: updated.losses + (myPts < oppPts ? 1 : 0),
              ties: updated.ties + (myPts === oppPts ? 1 : 0),
              confWins:
                isNcaaMode && game.isConferenceGame
                  ? (updated.confWins ?? 0) + (myPts > oppPts ? 1 : 0)
                  : updated.confWins,
              confLosses:
                isNcaaMode && game.isConferenceGame
                  ? (updated.confLosses ?? 0) + (myPts < oppPts ? 1 : 0)
                  : updated.confLosses,
              pf: updated.pf + myPts,
              pa: updated.pa + oppPts,
            };
          }
          // Home team earns gate + concessions revenue!
          if (t.id === game.homeTeamId) {
            const rev = Number(
              (
                (t.stadium.capacity * 0.88 * (t.ticketPrice + t.concessionPrice * 0.7)) /
                  1_000_000 +
                t.stadium.luxurySuitesLevel * 1.3
              ).toFixed(1)
            );
            updated.ownerFunds = Number((updated.ownerFunds + rev).toFixed(1));
            updated.stadium = {
              ...updated.stadium,
              condition: Math.max(40, updated.stadium.condition - 1),
            };
          }
          return updated;
        });

        // Merge live box score stats into player season stats (skip if sim already merged them)
        let updatedPlayers = prev.players;
        if (boxScore && !skipSeasonStatMerge) {
          updatedPlayers = prev.players.map((p) => {
            const entry = boxScore[p.id];
            if (!entry) return p;
            return {
              ...p,
              stats: {
                ...p.stats,
                gamesPlayed: p.stats.gamesPlayed + 1,
                completions: p.stats.completions + (entry.completions ?? 0),
                attempts: p.stats.attempts + (entry.attempts ?? 0),
                passYards: p.stats.passYards + entry.passYds,
                passTD: p.stats.passTD + entry.passTD,
                interceptions: p.stats.interceptions + entry.intThrown,
                rushYards: p.stats.rushYards + entry.rushYds,
                rushTD: p.stats.rushTD + entry.rushTD,
                receptions: p.stats.receptions + entry.rec,
                recYards: p.stats.recYards + entry.recYds,
                recTD: p.stats.recTD + entry.recTD,
                tackles: p.stats.tackles + entry.tackles,
                sacks: p.stats.sacks + entry.sacks,
                defInt: p.stats.defInt + entry.defInt,
                fumbles: p.stats.fumbles + (entry.fumbles ?? 0),
              },
            };
          });
        }

        // Check if live game triggered an in-game injury
        let nextNews = prev.news;
        if (!skipSeasonStatMerge && Math.random() < 0.09) {
          const rolled = rollMatchupInjury({
            players: updatedPlayers,
            teams: finalTeams,
            homeTeamId: game.homeTeamId,
            awayTeamId: game.awayTeamId,
            week: game.week,
            userTeamId: prev.userTeamId,
            autoCpuIR: true,
          });
          if (rolled.injuredPlayer) {
            updatedPlayers = rolled.players;
            if (rolled.news) {
              nextNews = [rolled.news, ...nextNews].slice(0, 60);
            }
          }
        }

        let nextChampions = prev.champions;
        let nextPhase = prev.leaguePhase;
        let nextHalftimeHistory = prev.halftimeHistory;
        let nextRetired = prev.retiredPlayers;
        let nextProBowlBySeason = prev.proBowlBySeason;
        let nextSeasonAwards = prev.seasonAwards;
        let nextProcessedYear = prev.lastOffseasonProcessedYear;
        let nextNcaaPoll = prev.ncaaPoll;

        if (isNcaaMode) {
          const pollRes = computeNcaaPollRankings(finalTeams, updatedPlayers, updatedSchedule, prevPollMap);
          nextNcaaPoll = pollRes.rankings;
          finalTeams = finalTeams.map((t) => ({
            ...t,
            apRank: pollRes.rankByTeamId.get(t.id) ?? null,
            cfpRank: prev.currentWeek >= 14 ? (pollRes.rankByTeamId.get(t.id) ?? null) : t.cfpRank ?? null,
          }));

          if (game.week === 18) {
            const winnerId = homeScore >= awayScore ? game.homeTeamId : game.awayTeamId;
            const loserId = winnerId === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
            const winTeam = finalTeams.find((t) => t.id === winnerId)!;
            nextPhase = 'OFFSEASON_POST_SB';
            nextChampions = [
              {
                seasonYear: prev.seasonYear,
                winnerTeamId: winnerId,
                loserTeamId: loserId,
                winnerScore: Math.max(homeScore, awayScore),
                loserScore: Math.min(homeScore, awayScore),
                mvpName: mvpName ?? 'CFP Championship MVP',
                mvpStats: mvpLine ?? `${prev.seasonYear} CFP National Champion`,
              },
              ...prev.champions,
            ];

            const extraNews: NewsItem[] = [];
            if (!nextSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
              const awardRec = selectNcaaSeasonAwards(finalTeams, updatedPlayers, prev.seasonYear, true);
              const rewarded = applyNcaaAwardsRewards({
                players: updatedPlayers,
                teams: finalTeams,
                awardsRecord: awardRec,
              });
              updatedPlayers = rewarded.players;
              finalTeams = rewarded.teams;
              nextSeasonAwards = [awardRec, ...nextSeasonAwards].slice(0, 50);
              const heis = awardRec.awards.find((a) => a.award === 'HEISMAN');
              const coty = awardRec.awards.find((a) => a.award === 'COACH_OF_THE_YEAR');
              extraNews.push({
                id: `ncaa_awards_${prev.seasonYear}`,
                week: 18,
                category: 'GAME',
                headline: `${prev.seasonYear} Heisman Trophy & NCAA Awards Crowned!`,
                detail: `Heisman: ${heis?.recipientName} (${heis?.teamAbbr}) · Bear Bryant COTY: ${coty?.recipientName} (${coty?.teamAbbr}).`,
              });
            }
            if (!nextProBowlBySeason.some((r) => r.seasonYear === prev.seasonYear)) {
              const aa = selectAllAmericaClass(finalTeams, updatedPlayers, prev.seasonYear);
              nextProBowlBySeason = [{ seasonYear: prev.seasonYear, selections: aa }, ...nextProBowlBySeason].slice(0, 30);
            }

            nextNews = ([
              {
                id: `ncaa_natchamp_${prev.seasonYear}`,
                week: 18,
                category: 'PLAYOFFS',
                headline: `${winTeam.city} ${winTeam.name} Win the ${prev.seasonYear} CFP National Championship!`,
                detail: `Final Score: ${Math.max(homeScore, awayScore)}–${Math.min(homeScore, awayScore)}. Transfer Portal & HS Recruiting cycle open!`,
                teamId: winnerId,
              } satisfies NewsItem,
              ...extraNews,
              ...nextNews,
            ] as NewsItem[]).slice(0, 60);
          }
        } else if (game.week === 22) {
          // Check if Super Bowl just finished -> Post-Super Bowl Free Agency Begins Immediately!
          const winnerId = homeScore >= awayScore ? game.homeTeamId : game.awayTeamId;
          const loserId = winnerId === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
          const winTeam = finalTeams.find((t) => t.id === winnerId)!;
          nextPhase = 'OFFSEASON_POST_SB';
          const lockedShow: HalftimeShowConfig = { ...prev.halftimeShow, locked: true };
          nextHalftimeHistory = [
            lockedShow,
            ...prev.halftimeHistory.filter((h) => h.seasonYear !== prev.seasonYear),
          ].slice(0, 100);
          nextChampions = [
            {
              seasonYear: prev.seasonYear,
              winnerTeamId: winnerId,
              loserTeamId: loserId,
              winnerScore: Math.max(homeScore, awayScore),
              loserScore: Math.min(homeScore, awayScore),
              mvpName: mvpName ?? 'Championship MVP',
              mvpStats: mvpLine ?? `Super Bowl ${prev.seasonYear}`,
            },
            ...prev.champions,
          ];

          const extraNews: NewsItem[] = [];
          if (!nextSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
            const awardRec = selectSeasonAwards(finalTeams, updatedPlayers, prev.seasonYear, true);
            const rewarded = applySeasonAwardsRewards({
              players: updatedPlayers,
              teams: finalTeams,
              awardsRecord: awardRec,
            });
            updatedPlayers = rewarded.players;
            finalTeams = rewarded.teams;
            nextSeasonAwards = [awardRec, ...nextSeasonAwards].slice(0, 50);
            const mvp = awardRec.awards.find((a) => a.award === 'MVP');
            const coty = awardRec.awards.find((a) => a.award === 'COACH_OF_THE_YEAR');
            const roy = awardRec.awards.find((a) => a.award === 'ROY');
            const oroy = awardRec.awards.find((a) => a.award === 'OROY');
            const droy = awardRec.awards.find((a) => a.award === 'DROY');
            const cpoy = awardRec.awards.find((a) => a.award === 'CPOY');
            extraNews.push({
              id: `news_awards_${prev.seasonYear}`,
              week: 22,
              category: 'GAME',
              headline: `${prev.seasonYear} NFL Season Awards & Rewards Announced!`,
              detail: `MVP: ${mvp?.recipientName} (${mvp?.teamAbbr}) · COTY: ${coty?.recipientName} (${coty?.teamAbbr}) · ROY: ${roy?.recipientName} · OROY: ${oroy?.recipientName} · DROY: ${droy?.recipientName} · CPOY: ${cpoy?.recipientName}. Progression boosts & club bonuses applied!`,
            });
          }

          // Ensure Pro Bowl selections exist (game retired, players honored)
          let seasonProBowl = nextProBowlBySeason.find((r) => r.seasonYear === prev.seasonYear);
          if (!seasonProBowl) {
            const picked = selectProBowlClass(finalTeams, updatedPlayers, prev.seasonYear);
            seasonProBowl = { seasonYear: prev.seasonYear, selections: picked };
            nextProBowlBySeason = [seasonProBowl, ...nextProBowlBySeason].slice(0, 30);
            extraNews.push({
              id: `news_probowl_${prev.seasonYear}`,
              week: 22,
              category: 'GAME',
              headline: `${prev.seasonYear} Pro Bowl Selections Named (Pro Bowl Game Retired)`,
              detail: `${picked.length} AFC & NFC standouts honored in Standings & Playoffs -> Pro Bowl Honors.`,
            });
          }

          // Process retirements, HOF 5-yr eligibility, and expiring contracts into Free Agency once per season
          if (nextProcessedYear < prev.seasonYear) {
            const rollover = foldSeasonAndProcessRetirements({
              players: updatedPlayers,
              teams: finalTeams,
              retiredPlayers: nextRetired,
              seasonYear: prev.seasonYear,
              championTeamId: winnerId,
              proBowlPlayerIds: seasonProBowl.selections.map((s) => s.playerId),
              releaseExpiringContracts: true,
              keepSeasonStats: true,
            });
            updatedPlayers = rollover.players;
            nextRetired = rollover.retiredPlayers;
            nextProcessedYear = prev.seasonYear;
            extraNews.push(...rollover.news);
          }

          nextNews = ([
            {
              id: `news_sb_${prev.seasonYear}`,
              week: 22,
              category: 'PLAYOFFS',
              headline: `${winTeam.city} ${winTeam.name} Win Super Bowl ${prev.seasonYear}!`,
              detail: `Final Score: ${Math.max(homeScore, awayScore)}–${Math.min(homeScore, awayScore)}. Free Agency is now open!`,
              teamId: winnerId,
            } satisfies NewsItem,
            {
              id: `news_sb_halftime_${prev.seasonYear}`,
              week: 22,
              category: 'OPERATIONS',
              headline: `Super Bowl ${prev.seasonYear} Halftime Show Stuns ${lockedShow.projectedViewersM}M Viewers`,
              detail: `${lockedShow.headliner} headlined with ${lockedShow.guestStars.join(' & ')} (${lockedShow.stageTheme}).`,
            } satisfies NewsItem,
            ...extraNews,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60);
        }

        return {
          ...prev,
          leaguePhase: nextPhase,
          teams: finalTeams,
          players: updatedPlayers,
          retiredPlayers: nextRetired,
          proBowlBySeason: nextProBowlBySeason,
          seasonAwards: nextSeasonAwards,
          lastOffseasonProcessedYear: nextProcessedYear,
          schedule: updatedSchedule,
          champions: nextChampions,
          halftimeHistory: nextHalftimeHistory,
          news: nextNews,
          ncaaPoll: nextNcaaPoll,
          pausedGame: null,
        };
      });
      if (pausedGameRef.current?.gameId === gameId) {
        clearPausedGame();
      }
    },
    [clearPausedGame]
  );

  const handleSaveLiveState = useCallback((snapshot: SavedLiveGameState) => {
    const mode: LeagueMode = latestStateRef.current.leagueMode === 'NCAA' ? 'NCAA' : 'NFL';
    pausedGameRef.current = snapshot;
    savePausedGameToLocalStorage(mode, snapshot);
    void savePausedGameToIDB(mode, snapshot);
  }, []);

  const handleDiscardSavedState = useCallback(() => {
    clearPausedGame();
  }, [clearPausedGame]);

  // Sim single scheduled game
  const handleSimSingleGame = (game: ScheduledGame) => {
    if (game.played) return;
    const sim = simulateCpuGame(game, state.teams, state.players, state.difficulty);
    setState((prev) => ({
      ...prev,
      players: sim.updatedPlayers,
      news: sim.injuryNews.length > 0 ? [...sim.injuryNews, ...prev.news].slice(0, 60) : prev.news,
    }));
    applyGameResult(
      game.id,
      sim.homeScore,
      sim.awayScore,
      sim.quarterScores,
      sim.overtime,
      sim.boxScore,
      sim.mvpName,
      sim.mvpLine,
      true
    );
  };

  // Advance Current Week (sims all remaining games in currentWeek, runs weekly healing, generates playoffs/bowls!)
  const handleAdvanceWeek = () => {
    setState((prev) => {
      const isNcaaMode = prev.leagueMode === 'NCAA';
      const prevPollMap = new Map<string, number>();
      (prev.ncaaPoll ?? []).forEach((r) => prevPollMap.set(r.teamId, r.rank));

      let curTeams = [...prev.teams];
      let curPlayers = [...prev.players];
      let curSchedule = [...prev.schedule];
      let curNews = [...prev.news];
      let curChamps = [...prev.champions];
      let curPhase = prev.leaguePhase;
      let curHalftimeHistory = prev.halftimeHistory;
      let curRetired = prev.retiredPlayers;
      let curProBowlBySeason = prev.proBowlBySeason;
      let curSeasonAwards = prev.seasonAwards;
      let curProcessedYear = prev.lastOffseasonProcessedYear;
      let curNcaaPoll = prev.ncaaPoll;

      const weekGames = curSchedule.filter((g) => g.week === prev.currentWeek && !g.played);
      for (const g of weekGames) {
        const sim = simulateCpuGame(g, curTeams, curPlayers, prev.difficulty);
        curPlayers = sim.updatedPlayers;
        if (sim.injuryNews.length > 0) {
          curNews = [...sim.injuryNews, ...curNews];
        }
        curSchedule = curSchedule.map((item) =>
          item.id === g.id
            ? {
                ...item,
                played: true,
                homeScore: sim.homeScore,
                awayScore: sim.awayScore,
                quarterScores: sim.quarterScores,
                overtime: sim.overtime,
                boxScore: sim.boxScore,
                mvpName: sim.mvpName,
                mvpLine: sim.mvpLine,
              }
            : item
        );

        const isRegSeasonGame = !g.isPlayoff && !g.isBowlGame && !g.isConferenceChampionship;
        if (isRegSeasonGame) {
          curTeams = curTeams.map((t) => {
            if (t.id !== g.homeTeamId && t.id !== g.awayTeamId) return t;
            const isHome = t.id === g.homeTeamId;
            const myPts = isHome ? sim.homeScore : sim.awayScore;
            const oppPts = isHome ? sim.awayScore : sim.homeScore;
            return {
              ...t,
              wins: t.wins + (myPts > oppPts ? 1 : 0),
              losses: t.losses + (myPts < oppPts ? 1 : 0),
              ties: t.ties + (myPts === oppPts ? 1 : 0),
              confWins:
                isNcaaMode && g.isConferenceGame
                  ? (t.confWins ?? 0) + (myPts > oppPts ? 1 : 0)
                  : t.confWins,
              confLosses:
                isNcaaMode && g.isConferenceGame
                  ? (t.confLosses ?? 0) + (myPts < oppPts ? 1 : 0)
                  : t.confLosses,
              pf: t.pf + myPts,
              pa: t.pa + oppPts,
              ownerFunds: isHome
                ? Number((t.ownerFunds + (isNcaaMode ? 2.5 : 6.5)).toFixed(1))
                : t.ownerFunds,
            };
          });
        } else if (isNcaaMode && g.week === 18) {
          const winnerId = sim.homeScore >= sim.awayScore ? g.homeTeamId : g.awayTeamId;
          const loserId = winnerId === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
          const winT = curTeams.find((t) => t.id === winnerId)!;
          curPhase = 'OFFSEASON_POST_SB';
          curChamps = [
            {
              seasonYear: prev.seasonYear,
              winnerTeamId: winnerId,
              loserTeamId: loserId,
              winnerScore: Math.max(sim.homeScore, sim.awayScore),
              loserScore: Math.min(sim.homeScore, sim.awayScore),
              mvpName: sim.mvpName ?? winT.name,
              mvpStats: `${prev.seasonYear} CFP National Champion`,
            },
            ...curChamps,
          ];
          if (!curSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
            const awardRec = selectNcaaSeasonAwards(curTeams, curPlayers, prev.seasonYear, true);
            const rewarded = applyNcaaAwardsRewards({
              players: curPlayers,
              teams: curTeams,
              awardsRecord: awardRec,
            });
            curPlayers = rewarded.players;
            curTeams = rewarded.teams;
            curSeasonAwards = [awardRec, ...curSeasonAwards].slice(0, 50);
          }
          if (!curProBowlBySeason.some((r) => r.seasonYear === prev.seasonYear)) {
            const aa = selectAllAmericaClass(curTeams, curPlayers, prev.seasonYear);
            curProBowlBySeason = [{ seasonYear: prev.seasonYear, selections: aa }, ...curProBowlBySeason].slice(0, 30);
          }
          curNews = [
            {
              id: `ncaa_nat_sim_${prev.seasonYear}`,
              week: 18,
              category: 'PLAYOFFS',
              headline: `${winT.city} ${winT.name} Capture the ${prev.seasonYear} CFP National Championship!`,
              detail: `Final Score: ${Math.max(sim.homeScore, sim.awayScore)}–${Math.min(sim.homeScore, sim.awayScore)}.`,
              teamId: winnerId,
            },
            ...curNews,
          ];
        } else if (!isNcaaMode && g.week === 22) {
          const winnerId = sim.homeScore >= sim.awayScore ? g.homeTeamId : g.awayTeamId;
          const loserId = winnerId === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
          const winT = curTeams.find((t) => t.id === winnerId)!;
          const qb = curPlayers.find((p) => p.teamId === winnerId && p.position === 'QB');
          curPhase = 'OFFSEASON_POST_SB';
          const lockedShow: HalftimeShowConfig = { ...prev.halftimeShow, locked: true };
          curHalftimeHistory = [
            lockedShow,
            ...prev.halftimeHistory.filter((h) => h.seasonYear !== prev.seasonYear),
          ].slice(0, 100);
          curChamps = [
            {
              seasonYear: prev.seasonYear,
              winnerTeamId: winnerId,
              loserTeamId: loserId,
              winnerScore: Math.max(sim.homeScore, sim.awayScore),
              loserScore: Math.min(sim.homeScore, sim.awayScore),
              mvpName: qb?.name ?? winT.name,
              mvpStats: `Super Bowl ${prev.seasonYear} Champion`,
            },
            ...curChamps,
          ];

          // Ensure Season Awards & Pro Bowl Honors exist
          const extraNews: NewsItem[] = [];
          if (!curSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
            const awardRec = selectSeasonAwards(curTeams, curPlayers, prev.seasonYear, true);
            const rewarded = applySeasonAwardsRewards({
              players: curPlayers,
              teams: curTeams,
              awardsRecord: awardRec,
            });
            curPlayers = rewarded.players;
            curTeams = rewarded.teams;
            curSeasonAwards = [awardRec, ...curSeasonAwards].slice(0, 50);
            const mvp = awardRec.awards.find((a) => a.award === 'MVP');
            const coty = awardRec.awards.find((a) => a.award === 'COACH_OF_THE_YEAR');
            const roy = awardRec.awards.find((a) => a.award === 'ROY');
            const oroy = awardRec.awards.find((a) => a.award === 'OROY');
            const droy = awardRec.awards.find((a) => a.award === 'DROY');
            const cpoy = awardRec.awards.find((a) => a.award === 'CPOY');
            extraNews.push({
              id: `news_awards_sb_${prev.seasonYear}`,
              week: 22,
              category: 'GAME',
              headline: `${prev.seasonYear} NFL Season Awards & Rewards Announced!`,
              detail: `MVP: ${mvp?.recipientName} (${mvp?.teamAbbr}) · COTY: ${coty?.recipientName} (${coty?.teamAbbr}) · ROY: ${roy?.recipientName} · OROY: ${oroy?.recipientName} · DROY: ${droy?.recipientName} · CPOY: ${cpoy?.recipientName}. Progression boosts & club bonuses applied!`,
            });
          }

          let seasonPb = curProBowlBySeason.find((r) => r.seasonYear === prev.seasonYear);
          if (!seasonPb) {
            const picked = selectProBowlClass(curTeams, curPlayers, prev.seasonYear);
            seasonPb = { seasonYear: prev.seasonYear, selections: picked };
            curProBowlBySeason = [seasonPb, ...curProBowlBySeason].slice(0, 30);
            extraNews.push({
              id: `news_probowl_${prev.seasonYear}`,
              week: 22,
              category: 'GAME',
              headline: `${prev.seasonYear} Pro Bowl Selections Named (Pro Bowl Game Retired)`,
              detail: `${picked.length} AFC & NFC standouts honored in Standings & Playoffs -> Pro Bowl Honors.`,
            });
          }

          if (curProcessedYear < prev.seasonYear) {
            const rollover = foldSeasonAndProcessRetirements({
              players: curPlayers,
              teams: curTeams,
              retiredPlayers: curRetired,
              seasonYear: prev.seasonYear,
              championTeamId: winnerId,
              proBowlPlayerIds: seasonPb.selections.map((s) => s.playerId),
              releaseExpiringContracts: true,
              keepSeasonStats: true,
            });
            curPlayers = rollover.players;
            curRetired = rollover.retiredPlayers;
            curProcessedYear = prev.seasonYear;
            extraNews.push(...rollover.news);
          }

          curNews = [
            {
              id: `news_sb_sim_${prev.seasonYear}`,
              week: 22,
              category: 'PLAYOFFS',
              headline: `${winT.city} ${winT.name} Capture Super Bowl ${prev.seasonYear}!`,
              detail: `Defeated opponent ${Math.max(sim.homeScore, sim.awayScore)}–${Math.min(sim.homeScore, sim.awayScore)}. Free Agency begins now!`,
              teamId: winnerId,
            },
            {
              id: `news_sb_halftime_${prev.seasonYear}`,
              week: 22,
              category: 'OPERATIONS',
              headline: `Super Bowl ${prev.seasonYear} Halftime Show: ${lockedShow.headliner} & ${lockedShow.guestStars.join(', ')}`,
              detail: `${lockedShow.projectedViewersM}M viewers watched the ${lockedShow.stageTheme}.`,
            },
            ...extraNews,
            ...curNews,
          ];
        }
      }

      // Weekly Suspension & Drug/Conduct Processing (NFL) + League Injuries & IR
      if (!isNcaaMode) {
        const susp = processWeeklySuspensions(prev.currentWeek, curPlayers, curTeams);
        curPlayers = susp.players;
        curNews = [...susp.news, ...curNews];
      }
      const inj = processWeeklyInjuries(prev.currentWeek, curPlayers, curTeams, prev.userTeamId, true);
      curPlayers = inj.players;
      curNews = [...inj.news, ...curNews].slice(0, 60);

      let nextWeek = prev.currentWeek;

      if (isNcaaMode) {
        const pollRes = computeNcaaPollRankings(curTeams, curPlayers, curSchedule, prevPollMap);
        curNcaaPoll = pollRes.rankings;
        if (prev.currentWeek < 18) {
          nextWeek = prev.currentWeek + 1;
        }
        curTeams = curTeams.map((t) => ({
          ...t,
          apRank: pollRes.rankByTeamId.get(t.id) ?? null,
          cfpRank: nextWeek >= 14 ? (pollRes.rankByTeamId.get(t.id) ?? null) : null,
        }));

        if (nextWeek === 14 && !curSchedule.some((g) => g.week === 14)) {
          curPhase = 'PLAYOFFS';
          const ccgs = generateNcaaConferenceChampionships(curTeams, pollRes.rankByTeamId);
          curSchedule = [...curSchedule, ...ccgs];
          curNews = [
            {
              id: `ncaa_ccg_news_${prev.seasonYear}`,
              week: 14,
              category: 'PLAYOFFS',
              headline: `${prev.seasonYear} Conference Championship Week Locked!`,
              detail: `Top 2 teams from every FBS conference clash for league titles & CFP auto-bids.`,
            },
            ...curNews,
          ];
        } else if (nextWeek === 15) {
          curPhase = 'PLAYOFFS';
          if (!curSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
            const awardRec = selectNcaaSeasonAwards(curTeams, curPlayers, prev.seasonYear, true);
            const rewarded = applyNcaaAwardsRewards({
              players: curPlayers,
              teams: curTeams,
              awardsRecord: awardRec,
            });
            curPlayers = rewarded.players;
            curTeams = rewarded.teams;
            curSeasonAwards = [awardRec, ...curSeasonAwards].slice(0, 50);
            const heis = awardRec.awards.find((a) => a.award === 'HEISMAN');
            const coty = awardRec.awards.find((a) => a.award === 'COACH_OF_THE_YEAR');
            curNews = [
              {
                id: `ncaa_heisman_w15_${prev.seasonYear}`,
                week: 15,
                category: 'GAME',
                headline: `${prev.seasonYear} Heisman Trophy: ${heis?.recipientName} (${heis?.teamAbbr})!`,
                detail: `Bear Bryant COTY: ${coty?.recipientName} (${coty?.teamAbbr}). All 8 NCAA season awards & progression boosts awarded.`,
              },
              ...curNews,
            ];
          }
          if (!curProBowlBySeason.some((r) => r.seasonYear === prev.seasonYear)) {
            const aa = selectAllAmericaClass(curTeams, curPlayers, prev.seasonYear);
            curProBowlBySeason = [{ seasonYear: prev.seasonYear, selections: aa }, ...curProBowlBySeason].slice(0, 30);
          }
          if (!curSchedule.some((g) => g.week === 15)) {
            const postGames = generateNcaaBowlAndCfpGames(15, curTeams, pollRes.rankings, curSchedule);
            curSchedule = [...curSchedule, ...postGames];
            curNews = [
              {
                id: `ncaa_cfp_w15_${prev.seasonYear}`,
                week: 15,
                category: 'PLAYOFFS',
                headline: `12-Team CFP Bracket & Bowl Season Underway!`,
                detail: `${postGames.length} Bowl & CFP First Round matchups set across campus & neutral bowl sites.`,
              },
              ...curNews,
            ];
          }
        } else if (nextWeek >= 16 && nextWeek <= 18 && !curSchedule.some((g) => g.week === nextWeek)) {
          curPhase = 'PLAYOFFS';
          const postGames = generateNcaaBowlAndCfpGames(
            nextWeek as 15 | 16 | 17 | 18,
            curTeams,
            pollRes.rankings,
            curSchedule
          );
          curSchedule = [...curSchedule, ...postGames];
        }
      } else if (prev.currentWeek < 22) {
        nextWeek = prev.currentWeek + 1;
        if (nextWeek === 19) {
          curPhase = 'PLAYOFFS';
          if (!curSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
            const awardRec = selectSeasonAwards(curTeams, curPlayers, prev.seasonYear, true);
            const rewarded = applySeasonAwardsRewards({
              players: curPlayers,
              teams: curTeams,
              awardsRecord: awardRec,
            });
            curPlayers = rewarded.players;
            curTeams = rewarded.teams;
            curSeasonAwards = [awardRec, ...curSeasonAwards].slice(0, 50);
            const mvp = awardRec.awards.find((a) => a.award === 'MVP');
            const coty = awardRec.awards.find((a) => a.award === 'COACH_OF_THE_YEAR');
            const roy = awardRec.awards.find((a) => a.award === 'ROY');
            const oroy = awardRec.awards.find((a) => a.award === 'OROY');
            const droy = awardRec.awards.find((a) => a.award === 'DROY');
            const cpoy = awardRec.awards.find((a) => a.award === 'CPOY');
            curNews = [
              {
                id: `news_awards_w19_${prev.seasonYear}`,
                week: 19,
                category: 'GAME',
                headline: `${prev.seasonYear} NFL Season Awards & Rewards Announced!`,
                detail: `MVP: ${mvp?.recipientName} (${mvp?.teamAbbr}) · COTY: ${coty?.recipientName} (${coty?.teamAbbr}) · ROY: ${roy?.recipientName} · OROY: ${oroy?.recipientName} · DROY: ${droy?.recipientName} · CPOY: ${cpoy?.recipientName}. Progression boosts & club bonuses applied!`,
              },
              ...curNews,
            ];
          }
          if (!curProBowlBySeason.some((r) => r.seasonYear === prev.seasonYear)) {
            const pbSelections = selectProBowlClass(curTeams, curPlayers, prev.seasonYear);
            curProBowlBySeason = [
              { seasonYear: prev.seasonYear, selections: pbSelections },
              ...curProBowlBySeason,
            ].slice(0, 30);
            curNews = [
              {
                id: `news_probowl_w19_${prev.seasonYear}`,
                week: 19,
                category: 'GAME',
                headline: `${prev.seasonYear} Pro Bowl Players Selected (Pro Bowl Game Retired)`,
                detail: `${pbSelections.length} AFC & NFC standouts named to the Pro Bowl roster. View or customize picks in Standings & Playoffs.`,
              },
              ...curNews,
            ];
          }
          if (!curSchedule.some((g) => g.week === 19)) {
            const wc = generateWildCardGames(curTeams);
            curSchedule = [...curSchedule, ...wc];
            curNews = [
              {
                id: `news_po_wc_${prev.seasonYear}`,
                week: 19,
                category: 'PLAYOFFS',
                headline: 'NFL Playoff Bracket Locked — Wild Card Weekend Set!',
                detail: '14 teams advance to the postseason. Top seeds earn a first-round bye.',
              },
              ...curNews,
            ];
          }
        } else if (nextWeek >= 20 && nextWeek <= 22 && !curSchedule.some((g) => g.week === nextWeek)) {
          curPhase = 'PLAYOFFS';
          const nextGames = generateNextPlayoffRound(nextWeek, curTeams, curSchedule);
          curSchedule = [...curSchedule, ...nextGames];
        }
      }

      const activePaused = pausedGameRef.current;
      if (activePaused && weekGames.some((g) => g.id === activePaused.gameId)) {
        clearPausedGame();
      }

      return {
        ...prev,
        currentWeek: nextWeek,
        leaguePhase: curPhase,
        teams: curTeams,
        players: curPlayers,
        retiredPlayers: curRetired,
        proBowlBySeason: curProBowlBySeason,
        seasonAwards: curSeasonAwards,
        lastOffseasonProcessedYear: curProcessedYear,
        schedule: curSchedule,
        news: curNews.slice(0, 60),
        champions: curChamps,
        halftimeHistory: curHalftimeHistory,
        ncaaPoll: curNcaaPoll,
        pausedGame: null,
      };
    });
  };

  // Phase 1 -> Phase 2: Free Agency Opens -> March NFL Scouting Combine
  const handleAdvanceToMidMarchCombine = () => {
    setState((prev) => {
      let curTeams = prev.teams;
      let curPlayers = prev.players;
      let curRetired = prev.retiredPlayers;
      let curProBowlBySeason = prev.proBowlBySeason;
      let curSeasonAwards = prev.seasonAwards;
      let nextProcessedYear = prev.lastOffseasonProcessedYear;
      const rolloverNews: NewsItem[] = [];

      if (!curSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
        const awardRec = selectSeasonAwards(curTeams, curPlayers, prev.seasonYear, true);
        const rewarded = applySeasonAwardsRewards({
          players: curPlayers,
          teams: curTeams,
          awardsRecord: awardRec,
        });
        curPlayers = rewarded.players;
        curTeams = rewarded.teams;
        curSeasonAwards = [awardRec, ...curSeasonAwards].slice(0, 50);
      }

      if (nextProcessedYear < prev.seasonYear) {
        let seasonPb = curProBowlBySeason.find((r) => r.seasonYear === prev.seasonYear);
        if (!seasonPb) {
          const picked = selectProBowlClass(curTeams, curPlayers, prev.seasonYear);
          seasonPb = { seasonYear: prev.seasonYear, selections: picked };
          curProBowlBySeason = [seasonPb, ...curProBowlBySeason].slice(0, 30);
        }
        const latestChamp = prev.champions[0];
        const championTeamId =
          latestChamp && latestChamp.seasonYear === prev.seasonYear ? latestChamp.winnerTeamId : undefined;
        const rollover = foldSeasonAndProcessRetirements({
          players: curPlayers,
          teams: curTeams,
          retiredPlayers: curRetired,
          seasonYear: prev.seasonYear,
          championTeamId,
          proBowlPlayerIds: seasonPb.selections.map((s) => s.playerId),
          releaseExpiringContracts: true,
          keepSeasonStats: true,
        });
        curPlayers = rollover.players;
        curRetired = rollover.retiredPlayers;
        nextProcessedYear = prev.seasonYear;
        rolloverNews.push(...rollover.news);
      }

      const testedProspects = prev.prospects.map((pr) => ({ ...pr, combineTested: true }));

      return {
        ...prev,
        leaguePhase: 'COMBINE_MID_MARCH',
        teams: curTeams,
        players: curPlayers,
        retiredPlayers: curRetired,
        proBowlBySeason: curProBowlBySeason,
        seasonAwards: curSeasonAwards,
        lastOffseasonProcessedYear: nextProcessedYear,
        prospects: testedProspects,
        combineCompleted: true,
        news: ([
          ...rolloverNews,
          {
            id: `news_combine_open_${prev.draftYear}`,
            week: 1,
            category: 'DRAFT',
            headline: `March NFL Scouting Combine Opens in Indianapolis (${prev.draftYear} Class)`,
            detail: `Prospect 40-yard dashes, bench reps, and athletic testing are live ahead of the ${prev.draftYear} NFL Draft in ${prev.draftHostCity}.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // Phase 2 -> Phase 3: March Combine -> Late-April NFL Draft (Rotating Host City)
  const handleAdvanceToLateAprilDraft = () => {
    setState((prev) => ({
      ...prev,
      leaguePhase: 'DRAFT_LATE_APRIL',
      combineCompleted: true,
      draftActive: true,
      prospects: prev.prospects.map((pr) => ({ ...pr, combineTested: true })),
      news: ([
        {
          id: `news_april_draft_${prev.draftYear}`,
          week: 1,
          category: 'DRAFT',
          headline: `Late April: The ${prev.draftYear} NFL Draft Goes Live in ${prev.draftHostCity}!`,
          detail: `Hosted at ${prev.draftHostVenue}. All 7 rounds are open in Combine & Draft.`,
        } satisfies NewsItem,
        ...prev.news,
      ] as NewsItem[]).slice(0, 60),
    }));
  };

  // Phase 3 -> Phase 4: Late-April Draft -> June 1 Fiscal Year Reset & July Training Camp (Continuous up to 100 Seasons!)
  const handleEnterTrainingCamp = () => {
    clearPausedGame();
    setState((prev) => {
      if (prev.franchiseSeasonNumber >= MAX_FRANCHISE_SEASONS) {
        return prev;
      }

      let curTeams = prev.teams;
      let curPlayers = prev.players;
      let curRetired = prev.retiredPlayers;
      let curProBowlBySeason = prev.proBowlBySeason;
      let curSeasonAwards = prev.seasonAwards;
      let nextProcessedYear = prev.lastOffseasonProcessedYear;
      const rolloverNews: NewsItem[] = [];

      if (!curSeasonAwards.some((r) => r.seasonYear === prev.seasonYear)) {
        const awardRec = selectSeasonAwards(curTeams, curPlayers, prev.seasonYear, true);
        const rewarded = applySeasonAwardsRewards({
          players: curPlayers,
          teams: curTeams,
          awardsRecord: awardRec,
        });
        curPlayers = rewarded.players;
        curTeams = rewarded.teams;
        curSeasonAwards = [awardRec, ...curSeasonAwards].slice(0, 50);
      }

      if (nextProcessedYear < prev.seasonYear) {
        let seasonPb = curProBowlBySeason.find((r) => r.seasonYear === prev.seasonYear);
        if (!seasonPb) {
          const picked = selectProBowlClass(curTeams, curPlayers, prev.seasonYear);
          seasonPb = { seasonYear: prev.seasonYear, selections: picked };
          curProBowlBySeason = [seasonPb, ...curProBowlBySeason].slice(0, 30);
        }
        const latestChamp = prev.champions[0];
        const championTeamId =
          latestChamp && latestChamp.seasonYear === prev.seasonYear ? latestChamp.winnerTeamId : undefined;
        const rollover = foldSeasonAndProcessRetirements({
          players: curPlayers,
          teams: curTeams,
          retiredPlayers: curRetired,
          seasonYear: prev.seasonYear,
          championTeamId,
          proBowlPlayerIds: seasonPb.selections.map((s) => s.playerId),
          releaseExpiringContracts: true,
          keepSeasonStats: false,
        });
        curPlayers = rollover.players;
        curRetired = rollover.retiredPlayers;
        nextProcessedYear = prev.seasonYear;
        rolloverNews.push(...rollover.news);
      }

      const nextYear = prev.seasonYear + 1;
      const nextSeasonNum = prev.franchiseSeasonNumber + 1;
      const resetTeams = curTeams.map((t) => ({
        ...t,
        coaches: {
          ...t.coaches,
          hc: {
            ...t.coaches.hc,
            careerWins: (t.coaches.hc.careerWins ?? 0) + t.wins,
            careerLosses: (t.coaches.hc.careerLosses ?? 0) + t.losses,
          },
        },
        wins: 0,
        losses: 0,
        ties: 0,
        pf: 0,
        pa: 0,
        deadMoney: 6.0,
        ownerFunds: Number((t.ownerFunds + 35).toFixed(1)),
      }));

      // Check for Expansion Teams scheduled to join for the new league year
      const dueExpansions = prev.pendingExpansions.filter((e) => e.entrySeasonYear <= nextYear);
      const remainingPending = prev.pendingExpansions.filter((e) => e.entrySeasonYear > nextYear);
      const addedTeams: Team[] = [];
      const addedPlayers: Player[] = [];
      const expansionNews: NewsItem[] = [];

      dueExpansions.forEach((spec) => {
        const built = buildExpansionTeamAndRoster(spec, nextYear);
        addedTeams.push(built.team);
        addedPlayers.push(...built.roster);
        expansionNews.push({
          id: `news_exp_debut_${nextYear}_${built.team.id}`,
          week: 1,
          category: 'EXPANSION',
          headline: `Expansion Debut: ${built.team.city} ${built.team.name} Officially Join the NFL!`,
          detail: `Assigned to ${built.team.conference} ${built.team.division}. Expansion Draft roster loaded for July Training Camp.`,
          teamId: built.team.id,
        });
      });

      const finalTeams = [...resetTeams, ...addedTeams];
      const finalPlayers = resetPlayerSeasonStats([...curPlayers, ...addedPlayers]);
      const nextDraftYr = Math.max(prev.draftYear + 1, nextYear + 1);
      const nextHost = pickNextDraftHost(prev.draftHostCity, nextDraftYr);
      const activeUserTeam = finalTeams.find((tm) => tm.id === prev.userTeamId);
      const gmBonusWorkouts = Math.max(0, Math.floor(((activeUserTeam?.coaches.gm?.ovr ?? 82) - 82) / 2));

      return {
        ...prev,
        seasonYear: nextYear,
        franchiseSeasonNumber: nextSeasonNum,
        currentWeek: 1,
        preseasonWeek: 1,
        preseasonSchedule: [],
        leaguePhase: 'TRAINING_CAMP_JULY',
        teams: finalTeams,
        players: finalPlayers,
        retiredPlayers: curRetired,
        proBowlBySeason: curProBowlBySeason,
        seasonAwards: curSeasonAwards,
        lastOffseasonProcessedYear: nextProcessedYear,
        pendingExpansions: remainingPending,
        halftimeShow: generateRandomHalftimeShow(nextYear, false),
        pausedGame: null,
        activeGameId: null,
        draftYear: nextDraftYr,
        draftHostCity: nextHost.city,
        draftHostVenue: nextHost.venue,
        draftPicks: ensureDraftPicks(finalTeams, prev.draftPicks.filter((pk) => pk.year >= nextDraftYr), nextDraftYr),
        prospects: generateDraftClass(nextDraftYr, Math.max(260, finalTeams.length * 7 + 36)),
        scoutingPoints: 15 + gmBonusWorkouts,
        combineCompleted: false,
        draftActive: false,
        draftCursor: 0,
        lockerRoomActionsDone: {},
        ownerCareer: {
          ...prev.ownerCareer,
          seasonsOwned: prev.ownerCareer.seasonsOwned + 1,
        },
        schedule: generateSeasonSchedule(finalTeams),
        news: ([
          ...expansionNews,
          ...rolloverNews,
          {
            id: `news_camp_${nextYear}`,
            week: 1,
            category: 'GAME',
            headline: `July Training Camp Opens for ${nextYear} Season (Season ${nextSeasonNum} of 100)`,
            detail: `June 1 cap reset complete across ${finalTeams.length} teams. ${nextDraftYr} NFL Draft awarded to ${nextHost.city}.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // Phase 4 -> Phase 5: July Training Camp -> 4-Week Preseason Exhibition (3 Games + Week 4 All-Team Bye)
  const handleStartPreseason = () => {
    clearPausedGame();
    setState((prev) => {
      const preSched = generatePreseasonSchedule(prev.teams);
      return {
        ...prev,
        leaguePhase: 'PRESEASON',
        preseasonWeek: 1,
        preseasonSchedule: preSched,
        news: ([
          {
            id: `news_preseason_${prev.seasonYear}`,
            week: 1,
            category: 'GAME',
            headline: `${prev.seasonYear} 4-Week Preseason Exhibition Slate Underway`,
            detail: 'All teams play 3 exhibition games (Weeks 1–3) followed by a league-wide Week 4 Bye before Regular Season Kickoff.',
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // Advance Preseason Week (Weeks 1..3 play/sim -> Week 4 All-Team Bye -> Regular Season Week 1!)
  const handleAdvancePreseasonWeek = () => {
    clearPausedGame();
    setState((prev) => {
      if (prev.preseasonWeek <= 3) {
        let curPlayers = [...prev.players];
        let curNews = [...prev.news];
        const updatedPre = prev.preseasonSchedule.map((g) => {
          if (g.week !== prev.preseasonWeek || g.played) return g;
          const sim = simulateCpuGame(g, prev.teams, curPlayers, prev.difficulty);
          curPlayers = sim.updatedPlayers;
          if (sim.injuryNews.length > 0) {
            curNews = [...sim.injuryNews, ...curNews];
          }
          return {
            ...g,
            played: true,
            homeScore: sim.homeScore,
            awayScore: sim.awayScore,
            quarterScores: sim.quarterScores,
            overtime: sim.overtime,
            boxScore: sim.boxScore,
            mvpName: sim.mvpName,
            mvpLine: sim.mvpLine,
          };
        });
        const inj = processWeeklyInjuries(
          prev.preseasonWeek,
          curPlayers,
          prev.teams,
          prev.userTeamId,
          true
        );
        curPlayers = inj.players;
        curNews = [...inj.news, ...curNews];

        const nextPreWeek = prev.preseasonWeek + 1;
        return {
          ...prev,
          preseasonWeek: nextPreWeek,
          preseasonSchedule: updatedPre,
          players: curPlayers,
          pausedGame: null,
          news: (
            nextPreWeek === 4
              ? [
                  {
                    id: `news_pre_bye_${prev.seasonYear}`,
                    week: 1,
                    category: 'GAME',
                    headline: `Preseason Week 4: League-Wide Bye Week for All ${prev.teams.length} Teams`,
                    detail: 'All 3 exhibition games are complete. Set your Week 1 starters and kick off the Regular Season next week!',
                  } satisfies NewsItem,
                  ...curNews,
                ]
              : curNews
          ).slice(0, 60),
        };
      }

      // Week 4 All-Team Bye -> Heal 1 week across rosters & Regular Season Week 1 Starts!
      const byeHeal = processWeeklyInjuries(0, prev.players, prev.teams, prev.userTeamId, false);
      const nextRegSched = prev.schedule.length > 0 ? prev.schedule : generateSeasonSchedule(prev.teams);
      let userRegByeWeek: number | null = null;
      for (let w = 1; w <= 18; w++) {
        const playsThisWeek = nextRegSched.some(
          (g) => g.week === w && (g.homeTeamId === prev.userTeamId || g.awayTeamId === prev.userTeamId)
        );
        if (!playsThisWeek) {
          userRegByeWeek = w;
          break;
        }
      }
      return {
        ...prev,
        leaguePhase: 'REGULAR_SEASON',
        currentWeek: 1,
        preseasonWeek: 1,
        preseasonSchedule: [],
        players: byeHeal.players,
        pausedGame: null,
        schedule: nextRegSched,
        news: ([
          ...byeHeal.news,
          {
            id: `news_reg_kickoff_${prev.seasonYear}`,
            week: 1,
            category: 'GAME',
            headline: `Week 1 Kickoff: The ${prev.seasonYear}–${prev.seasonYear + 1} NFL Regular Season Begins!`,
            detail: `Following the 4-week exhibition slate and Week 4 league-wide bye, all ${prev.teams.length} clubs kick off Week 1.${
              userRegByeWeek ? ` Your club's scheduled Bye Week is Week ${userRegByeWeek}.` : ''
            }`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleToggleProBowlPlayer = (targetYear: number, playerId: string) => {
    setState((prev) => {
      const targetPlayer = prev.players.find((p) => p.id === playerId);
      if (!targetPlayer || !targetPlayer.teamId) return prev;
      const targetTeam = prev.teams.find((t) => t.id === targetPlayer.teamId);
      if (!targetTeam) return prev;

      const updatedRecords = prev.proBowlBySeason.map((rec) => {
        if (rec.seasonYear !== targetYear) return rec;
        const exists = rec.selections.some((s) => s.playerId === playerId);
        if (exists) {
          return {
            ...rec,
            selections: rec.selections.filter((s) => s.playerId !== playerId),
          };
        }
        return {
          ...rec,
          selections: [
            ...rec.selections,
            {
              playerId: targetPlayer.id,
              playerName: targetPlayer.name,
              position: targetPlayer.position,
              teamId: targetTeam.id,
              teamAbbr: targetTeam.abbr,
              conference: targetTeam.conference,
              ovr: targetPlayer.ovr,
              statSummary: `${targetPlayer.ovr} OVR (User Pick)`,
              userSelected: true,
            },
          ],
        };
      });

      return {
        ...prev,
        proBowlBySeason: updatedRecords,
      };
    });
  };

  const handleElectToHallOfFame = (playerId: string) => {
    setState((prev) => {
      const target = prev.retiredPlayers.find((r) => r.id === playerId);
      if (!target || target.isHallOfFamer || prev.seasonYear < target.eligibleSeasonYear) {
        return prev;
      }
      return {
        ...prev,
        retiredPlayers: prev.retiredPlayers.map((r) =>
          r.id === playerId
            ? { ...r, isHallOfFamer: true, hofInductedYear: prev.seasonYear }
            : r
        ),
        news: ([
          {
            id: `news_hof_elect_${playerId}_${prev.seasonYear}`,
            week: prev.currentWeek,
            category: 'HALL_OF_FAME',
            headline: `Hall of Fame Election: ${target.name} Enshrined in Canton!`,
            detail: `Elected in ${prev.seasonYear} after fulfilling the mandatory 5-year retirement wait (${target.retiredSeasonYear}–${target.eligibleSeasonYear}).`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleSetStarterOverride = useCallback(
    (teamId: string, position: Position, playerId: string) => {
      setState((prev) => {
        const targetTeam = prev.teams.find((t) => t.id === teamId);
        const targetPlayer = prev.players.find((p) => p.id === playerId);
        if (!targetTeam || !targetPlayer || isPlayerUnavailable(targetPlayer)) return prev;
        return {
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId
              ? {
                  ...t,
                  starterOverrideIds: {
                    ...(t.starterOverrideIds ?? {}),
                    [position]: playerId,
                  },
                }
              : t
          ),
          news: ([
            {
              id: `news_starter_${Date.now()}`,
              week: prev.currentWeek,
              category: 'FREE_AGENCY',
              headline: `${targetTeam.abbr} Depth Chart: #${targetPlayer.jersey} ${targetPlayer.name} Flagged as ${position} Starter`,
              detail: `Activated for game playing time and starting lineup duties.`,
              teamId: targetTeam.id,
            } satisfies NewsItem,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60),
        };
      });
    },
    []
  );

  // Roster & Cap Handlers
  const handleCutPlayer = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.teamId !== prev.userTeamId) return prev;
      const deadHit = Number((target.salary * 0.25).toFixed(1));
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, teamId: null, askingPrice: Math.max(1.5, Number((p.salary * 0.8).toFixed(1))) } : p
        ),
        teams: prev.teams.map((t) =>
          t.id === prev.userTeamId ? { ...t, deadMoney: Number((t.deadMoney + deadHit).toFixed(1)) } : t
        ),
        news: ([
          {
            id: `news_cut_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `${userTeam.abbr} Release ${target.position} ${target.name}`,
            detail: `Created $${(target.salary - deadHit).toFixed(1)}M in net cap space ($${deadHit}M dead cap).`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleRestructurePlayer = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.teamId !== prev.userTeamId || target.salary < 8) return prev;
      const saved = Number((target.salary * 0.35).toFixed(1));
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId
            ? { ...p, salary: Number((p.salary - saved).toFixed(1)), yearsLeft: Math.min(5, p.yearsLeft + 1) }
            : p
        ),
        news: ([
          {
            id: `news_restr_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `${userTeam.abbr} Restructure ${target.name}'s Contract`,
            detail: `Converted base salary to bonus, freeing $${saved.toFixed(1)}M in immediate cap room.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleApplyFranchiseTag = (playerId: string) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      if (prev.franchiseTagUsedYear === prev.seasonYear) return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const target = prev.players.find((p) => p.id === playerId);
      if (!uTeam || !target || target.teamId !== uTeam.id || target.yearsLeft > 1) return prev;
      const tagSalary = getFranchiseTagCost(target.position);
      const appliedSalary = Math.max(target.salary, tagSalary);
      return {
        ...prev,
        franchiseTagUsedYear: prev.seasonYear,
        players: prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                salary: appliedSalary,
                yearsLeft: 2,
                ovr: Math.min(99, p.ovr + 1),
                awr: Math.min(99, p.awr + 2),
                franchiseTaggedSeasonYear: prev.seasonYear,
              }
            : p
        ),
        news: ([
          {
            id: `news_ftag_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `${uTeam.abbr} Place Franchise Tag on ${target.position} ${target.name}`,
            detail: `Locked in through ${prev.seasonYear + 1} on a guaranteed $${appliedSalary.toFixed(1)}M tender (+1 OVR / +2 AWR).`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleToggleTeamCaptain = (playerId: string) => {
    setState((prev) => {
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const target = prev.players.find((p) => p.id === playerId);
      if (!uTeam || !target || target.teamId !== uTeam.id) return prev;
      const existing = uTeam.captainIds ?? [];
      const isCurrentlyCaptain = existing.includes(playerId);
      if (!isCurrentlyCaptain && existing.length >= 3) return prev;
      const nextCaptains = isCurrentlyCaptain
        ? existing.filter((id) => id !== playerId)
        : [...existing, playerId];
      const deltaAwr = isCurrentlyCaptain ? -2 : 2;
      const nextNews = !isCurrentlyCaptain
        ? ([
            {
              id: `news_cap_${Date.now()}`,
              week: prev.currentWeek,
              category: 'OPERATIONS',
              headline: `${uTeam.abbr} Name ${target.position} ${target.name} Team Captain`,
              detail: `${target.name} earns the gold C captain patch (${nextCaptains.length}/3) and a +2 AWR leadership boost.`,
              teamId: uTeam.id,
            } satisfies NewsItem,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60)
        : prev.news;
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id ? { ...t, captainIds: nextCaptains } : t
        ),
        players: prev.players.map((p) =>
          p.id === playerId
            ? { ...p, awr: Math.max(40, Math.min(99, p.awr + deltaAwr)) }
            : p
        ),
        news: nextNews,
      };
    });
  };

  const handleToggleTradeBlock = (playerId: string) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const target = prev.players.find((p) => p.id === playerId);
      if (!uTeam || !target || target.teamId !== uTeam.id) return prev;
      const existing = uTeam.tradeBlockPlayerIds ?? [];
      const onBlock = existing.includes(playerId);
      const nextBlock = onBlock
        ? existing.filter((id) => id !== playerId)
        : [...existing, playerId];
      const nextNews = !onBlock
        ? ([
            {
              id: `news_tblk_${Date.now()}`,
              week: prev.currentWeek,
              category: 'TRADE',
              headline: `${uTeam.abbr} Place ${target.position} ${target.name} on Trade Block`,
              detail: `League GMs are evaluating offers for ${target.ovr} OVR ${target.name} ($${target.salary.toFixed(1)}M cap hit).`,
              teamId: uTeam.id,
            } satisfies NewsItem,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60)
        : prev.news;
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id ? { ...t, tradeBlockPlayerIds: nextBlock } : t
        ),
        news: nextNews,
      };
    });
  };

  const handleHostCollegeGameday = () => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      if (!uTeam || uTeam.ncaaGamedayHostedYear === prev.seasonYear) return prev;
      return {
        ...prev,
        scoutingPoints: prev.scoutingPoints + 15,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? {
                ...t,
                ncaaGamedayHostedYear: prev.seasonYear,
                fanInterest: Math.min(100, t.fanInterest + 4),
                nilCollectivesBudgetM: Number(((t.nilCollectivesBudgetM ?? 14) + 1.8).toFixed(2)),
              }
            : t
        ),
        news: ([
          {
            id: `news_cgameday_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OPERATIONS',
            headline: `College GameDay Sets Broadcast Stage at ${uTeam.city} (${uTeam.abbr})`,
            detail: `${uTeam.city} ${uTeam.name} host the national Saturday showcase: +4% Fan Interest, +$1.8M NIL Collective, and +15 Recruiting Points.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleHostWhiteoutNight = () => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      if (!uTeam || uTeam.ncaaWhiteoutHostedYear === prev.seasonYear) return prev;
      const boostIds = new Set(
        prev.players
          .filter((p) => p.teamId === uTeam.id && p.recruitStatus !== 'INCOMING_COMMIT' && !isPlayerUnavailable(p))
          .sort((a, b) => b.ovr - a.ovr)
          .slice(0, 11)
          .map((p) => p.id)
      );
      return {
        ...prev,
        scoutingPoints: prev.scoutingPoints + 10,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? {
                ...t,
                ncaaWhiteoutHostedYear: prev.seasonYear,
                fanInterest: Math.min(100, t.fanInterest + 5),
              }
            : t
        ),
        players: prev.players.map((p) =>
          boostIds.has(p.id) ? { ...p, awr: Math.min(99, p.awr + 1) } : p
        ),
        news: ([
          {
            id: `news_whiteout_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OPERATIONS',
            headline: `White-Out Night Staged at ${uTeam.stadium.name} (${uTeam.abbr})`,
            detail: `${uTeam.city} ${uTeam.name} ignite a sold-out White-Out night atmosphere: +5% Fan Interest, +1 AWR to starters, and +10 Recruiting Points.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handlePitchPlayerReturn = (playerId: string) => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const target = prev.players.find((p) => p.id === playerId && p.teamId === prev.userTeamId);
      if (!uTeam || !target || target.nilRetentionLocked) return prev;
      const budget = uTeam.nilCollectivesBudgetM ?? 14;
      const spent = uTeam.nilSpentM ?? 0;
      if (budget - spent < 1.2) return prev;
      const deal: NilDealRecord = {
        id: `nil_stay_${Date.now()}_${target.id}`,
        playerId: target.id,
        sponsorName: `${uTeam.city} Legacy Stay Collective`,
        tier: 'COLLECTIVE',
        annualValueM: 1.2,
        yearsRemaining: 1,
        moraleBoost: 4,
        retentionLock: true,
        signedWeek: prev.currentWeek,
      };
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? {
                ...t,
                nilSpentM: Number(((t.nilSpentM ?? 0) + 1.2).toFixed(2)),
                fanInterest: Math.min(100, t.fanInterest + 2),
              }
            : t
        ),
        players: prev.players.map((p) =>
          p.id === target.id
            ? {
                ...p,
                awr: Math.min(99, p.awr + 1),
                nilValueM: Number(((p.nilValueM ?? 0.5) + 1.2).toFixed(2)),
                nilBrandPartner: deal.sponsorName,
                nilContractYears: 1,
                nilRetentionLocked: true,
              }
            : p
        ),
        nilDeals: [deal, ...(prev.nilDeals ?? [])].slice(0, 120),
        news: ([
          {
            id: `news_stay_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `NIL Stay Locked: ${target.name} Commits Return to ${uTeam.abbr}`,
            detail: `$1.20M NIL collective package secures ${target.classYear ?? 'JR'} ${target.position} (${target.ovr} OVR) away from Transfer Portal & early NFL Draft buzz.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleElevatePracticeSquad = (candidate: {
    name: string;
    position: Position;
    age: number;
    ovr: number;
    spd: number;
    str: number;
    awr: number;
  }) => {
    setState((prev) => {
      if (prev.leagueMode !== 'NFL') return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      if (!uTeam) return prev;
      const usedThisWeek =
        uTeam.psElevationsWeek === prev.currentWeek ? (uTeam.psElevationsCount ?? 0) : 0;
      if (usedThisWeek >= 2) return prev;
      const payroll = calculateTeamPayroll(uTeam, prev.players);
      if (payroll.capSpace < 1.0) return prev;
      if (prev.players.some((p) => p.teamId === uTeam.id && p.name.toLowerCase() === candidate.name.toLowerCase())) {
        return prev;
      }
      const takenJerseys = new Set(
        prev.players.filter((p) => p.teamId === uTeam.id).map((p) => p.jersey)
      );
      let jersey = 88;
      for (let j = 10; j <= 99; j++) {
        if (!takenJerseys.has(j)) {
          jersey = j;
          break;
        }
      }
      const newPlayer: Player = {
        id: `ps_${uTeam.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name: candidate.name,
        position: candidate.position,
        teamId: uTeam.id,
        age: candidate.age,
        jersey,
        ovr: candidate.ovr,
        peakOvr: Math.min(92, candidate.ovr + 5),
        spd: candidate.spd,
        str: candidate.str,
        awr: candidate.awr,
        salary: 1.0,
        yearsLeft: 1,
        askingPrice: 1.2,
        discipline: 90,
        suspensionWeeks: 0,
        totalSuspensions: 0,
        rookieSeasonYear: prev.seasonYear,
        stats: {
          gamesPlayed: 0,
          passYards: 0,
          passTD: 0,
          completions: 0,
          attempts: 0,
          interceptions: 0,
          rushYards: 0,
          rushTD: 0,
          recYards: 0,
          recTD: 0,
          receptions: 0,
          tackles: 0,
          sacks: 0,
          defInt: 0,
          fgMade: 0,
          fgAtt: 0,
          fumbles: 0,
        },
        careerStats: createEmptyCareerStats(),
      };
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? {
                ...t,
                psElevationsWeek: prev.currentWeek,
                psElevationsCount: usedThisWeek + 1,
              }
            : t
        ),
        players: [newPlayer, ...prev.players],
        news: ([
          {
            id: `news_ps_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `${uTeam.abbr} Elevate ${candidate.position} ${candidate.name} from Practice Squad`,
            detail: `Activated to 53-man roster for Week ${prev.currentWeek} on a $1.0M minimum deal (${usedThisWeek + 1}/2 weekly call-ups used).`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleExtendPlayer = (
    playerId: string,
    extraYears: number,
    newSalary: number
  ): { accepted: boolean; message: string } => {
    const cur = latestStateRef.current;
    const uTeam = cur.teams.find((t) => t.id === cur.userTeamId);
    const target = cur.players.find((p) => p.id === playerId);
    if (!uTeam || !target || target.teamId !== uTeam.id) {
      return { accepted: false, message: 'Player is not currently on your active roster.' };
    }
    const chance = calculateExtensionChance(target, extraYears, newSalary, uTeam.wins);
    const accepted = Math.random() * 100 < chance;
    if (!accepted) {
      return {
        accepted: false,
        message: `${target.name}'s camp turned down ${extraYears} yr / $${newSalary.toFixed(1)}M (${chance}% odds). Increase annual salary or adjust term.`,
      };
    }

    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === prev.userTeamId
          ? { ...t, fanInterest: Math.min(100, t.fanInterest + 1) }
          : t
      ),
      players: prev.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              salary: newSalary,
              askingPrice: Number((newSalary * 1.04).toFixed(1)),
              yearsLeft: Math.min(6, p.yearsLeft + extraYears),
              awr: Math.min(99, p.awr + 1),
            }
          : p
      ),
      news: ([
        {
          id: `news_ext_${Date.now()}`,
          week: prev.currentWeek,
          category: 'FREE_AGENCY',
          headline: `${uTeam.abbr} Extend ${target.position} ${target.name} (+${extraYears} Yrs)`,
          detail: `Signed multi-year extension worth $${newSalary.toFixed(1)}M/yr (+1 AWR, +1% Fan Interest).`,
          teamId: uTeam.id,
        } satisfies NewsItem,
        ...prev.news,
      ] as NewsItem[]).slice(0, 60),
    }));

    return {
      accepted: true,
      message: `${target.name} agreed to a +${extraYears}-year extension at $${newSalary.toFixed(1)}M/yr!`,
    };
  };

  const handleSelectGameplan = (
    offEmphasis: OffGameplanEmphasis,
    defEmphasis: DefGameplanEmphasis
  ) => {
    setState((prev) => {
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      return {
        ...prev,
        weeklyGameplan: {
          offEmphasis,
          defEmphasis,
          installedWeek: prev.currentWeek,
        },
        news: ([
          {
            id: `news_gp_${Date.now()}`,
            week: prev.currentWeek,
            category: 'GAME',
            headline: `${uTeam?.abbr ?? 'Club'} Install Weekly Gameplan: ${offEmphasis.replace(/_/g, ' ')} & ${defEmphasis.replace(/_/g, ' ')}`,
            detail: `Coordinators finalized Week ${prev.currentWeek} schematic emphasis in Practice Hub.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleSuspendPlayer = (playerId: string, weeks: number, reason: SuspensionReason) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target) return prev;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId
            ? { ...p, suspensionWeeks: weeks, suspensionReason: reason, totalSuspensions: p.totalSuspensions + 1 }
            : p
        ),
        news: ([
          {
            id: `news_team_susp_${Date.now()}`,
            week: prev.currentWeek,
            category: 'SUSPENSION',
            headline: `${userTeam.abbr} Suspend ${target.name} for ${weeks} Weeks`,
            detail: `Reason: ${reason}. Player is inactive for upcoming games.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleAppealSuspension = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.suspensionWeeks <= 0) return prev;
      const reduced = Math.random() < 0.65;
      const nextWeeks = reduced ? Math.max(0, target.suspensionWeeks - 2) : target.suspensionWeeks;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId
            ? { ...p, suspensionWeeks: nextWeeks, suspensionReason: nextWeeks === 0 ? undefined : p.suspensionReason }
            : p
        ),
        news: ([
          {
            id: `news_appeal_${Date.now()}`,
            week: prev.currentWeek,
            category: 'SUSPENSION',
            headline: reduced
              ? `Suspension Appeal Successful for ${target.name}`
              : `NFL Upholds ${target.name}'s Suspension`,
            detail: reduced
              ? `Ban reduced to ${nextWeeks} week(s).`
              : `Arbitrator denied reduction; ${target.suspensionWeeks} weeks remain.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleMoveToIR = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.teamId !== prev.userTeamId || !canMoveToInjuredReserve(target)) {
        return prev;
      }
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId
            ? { ...p, onInjuredReserve: true, irMinimumReturnWeeks: 4 }
            : p
        ),
        teams: prev.teams.map((t) => {
          if (t.id !== prev.userTeamId || !t.starterOverrideIds) return t;
          const nextOverrides = { ...t.starterOverrideIds };
          if (nextOverrides[target.position] === playerId) {
            delete nextOverrides[target.position];
          }
          return { ...t, starterOverrideIds: nextOverrides };
        }),
        news: ([
          {
            id: `news_ir_place_${playerId}_${Date.now()}`,
            week: prev.currentWeek,
            category: 'INJURY',
            headline: `${uTeam?.abbr ?? 'TEAM'} Place ${target.position} ${target.name} on Injured Reserve (IR)`,
            detail: `${target.injuryType ?? 'Severe Injury'} (${target.injuryWeeks}w remaining). Mandatory 4-week minimum IR stint before activation.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleActivateFromIR = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.teamId !== prev.userTeamId || !canActivateFromInjuredReserve(target)) {
        return prev;
      }
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                onInjuredReserve: false,
                injuryWeeks: 0,
                injuryType: undefined,
                injurySeverity: undefined,
                irMinimumReturnWeeks: 0,
              }
            : p
        ),
        news: ([
          {
            id: `news_ir_activate_${playerId}_${Date.now()}`,
            week: prev.currentWeek,
            category: 'INJURY',
            headline: `${uTeam?.abbr ?? 'TEAM'} Activate ${target.position} ${target.name} from Injured Reserve`,
            detail: `Cleared medically and eligible to return to the active game-day lineup immediately.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleSignFreeAgent = (playerId: string, salary: number, years: number) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target) return prev;
      if (prev.leagueMode !== 'NCAA' && findBlacklistEntry(target.name, prev.nflBlacklist)) {
        return prev;
      }
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, teamId: prev.userTeamId, salary, yearsLeft: years } : p
        ),
        news: ([
          {
            id: `news_sign_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `${userTeam.abbr} Sign Free Agent ${target.position} ${target.name}`,
            detail: `Agreed to a ${years}-year, $${salary.toFixed(1)}M/yr contract.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleAddBlacklistEntry = (spec: { name: string; position?: Position; reason: string }) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      const cleanName = spec.name.trim();
      if (!cleanName) return prev;
      const existing = prev.nflBlacklist ?? [...DEFAULT_NFL_BLACKLIST];
      const normalized = normalizeBlacklistName(cleanName);
      if (existing.some((b) => normalizeBlacklistName(b.name) === normalized)) return prev;

      const matchedPlayer = prev.players.find(
        (p) => normalizeBlacklistName(p.name) === normalized
      );
      const entry: NflBlacklistEntry = {
        id: `bl_custom_${Date.now()}`,
        name: matchedPlayer ? matchedPlayer.name : cleanName,
        position: matchedPlayer?.position ?? spec.position,
        reason: spec.reason.trim() || 'Placed on NFL Commissioner Blacklist.',
        addedYear: prev.seasonYear,
      };

      const nextPlayers = matchedPlayer
        ? prev.players.map((p) =>
            p.id === matchedPlayer.id ? { ...p, teamId: null } : p
          )
        : [
            ...prev.players,
            {
              id: `fa_bl_${Date.now()}`,
              name: entry.name,
              position: entry.position ?? 'QB',
              teamId: null,
              age: 29,
              jersey: 99,
              ovr: 75,
              peakOvr: 78,
              spd: 82,
              str: 76,
              awr: 74,
              salary: 2.0,
              yearsLeft: 1,
              askingPrice: 2.2,
              discipline: 40,
              suspensionWeeks: 0,
              totalSuspensions: 0,
              stats: {
                gamesPlayed: 0,
                passYards: 0,
                passTD: 0,
                completions: 0,
                attempts: 0,
                interceptions: 0,
                rushYards: 0,
                rushTD: 0,
                recYards: 0,
                recTD: 0,
                receptions: 0,
                tackles: 0,
                sacks: 0,
                defInt: 0,
                fgMade: 0,
                fgAtt: 0,
                fumbles: 0,
              },
            } satisfies Player,
          ];

      return {
        ...prev,
        players: nextPlayers,
        nflBlacklist: [entry, ...existing],
        news: ([
          {
            id: `news_bl_add_${Date.now()}`,
            week: prev.currentWeek,
            category: 'SUSPENSION',
            headline: `NFL Operations Blacklist Update: ${entry.name} Barred From Signing`,
            detail: entry.reason,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleRemoveBlacklistEntry = (entryId: string) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      const existing = prev.nflBlacklist ?? [...DEFAULT_NFL_BLACKLIST];
      const target = existing.find((b) => b.id === entryId);
      if (!target) return prev;
      return {
        ...prev,
        nflBlacklist: existing.filter((b) => b.id !== entryId),
        news: ([
          {
            id: `news_bl_rem_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OPERATIONS',
            headline: `NFL Operations Reinstatement: ${target.name} Removed From Blacklist`,
            detail: `${target.name} has been removed from the league blacklist and is eligible to sign in Free Agency.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // Owner Mode Handlers
  const handleUpdatePricing = (ticketPrice: number, concessionPrice: number) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === prev.userTeamId ? { ...t, ticketPrice, concessionPrice } : t
      ),
    }));
  };

  const handleFireCoach = (role: CoachRole) => {
    setState((prev) => {
      const t = prev.teams.find((tm) => tm.id === prev.userTeamId)!;
      const meta = COACH_ROLE_META[role];
      const oldCoach = getCoachByRole(t, role);
      const buyout = Number((oldCoach.salary * 0.5).toFixed(1));
      const interim: Coach = {
        id: `${t.id}_interim_${role}`,
        name: 'Vacant (Interim)',
        role,
        ovr: 70,
        age: 45,
        scheme: 'Interim Base',
        salary: 1.0,
        yearsLeft: 1,
        specialty: 'Placeholder Staff',
        background: role === 'GM' ? 'Front Office Exec' : 'NFL Assistant',
        pedigree: `${t.city} Interim`,
      };
      return {
        ...prev,
        teams: prev.teams.map((tm) =>
          tm.id === prev.userTeamId
            ? {
                ...tm,
                ownerFunds: Number((tm.ownerFunds - buyout).toFixed(1)),
                coaches: { ...tm.coaches, [meta.key]: interim },
              }
            : tm
        ),
        news: ([
          {
            id: `news_fire_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `${t.city} ${t.name} Fire ${meta.title} ${oldCoach.name}`,
            detail: `Owner paid $${buyout}M buyout and opened the ${meta.title} search.`,
            teamId: t.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleHireCoach = (coach: Coach) => {
    setState((prev) => {
      const meta = COACH_ROLE_META[coach.role];
      const t = prev.teams.find((tm) => tm.id === prev.userTeamId)!;
      const isCollegeJump =
        coach.background === 'College HC' || coach.background === 'College Coordinator';
      const signedCoach: Coach = {
        ...coach,
        id: `${t.id}_${meta.key}_${coach.id}`,
      };
      return {
        ...prev,
        teams: prev.teams.map((tm) =>
          tm.id === prev.userTeamId
            ? { ...tm, coaches: { ...tm.coaches, [meta.key]: signedCoach } }
            : tm
        ),
        news: ([
          {
            id: `news_hire_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: isCollegeJump
              ? `${t.city} ${t.name} Lure ${coach.name} From College Ranks as ${meta.title}`
              : `${t.city} ${t.name} Hire ${coach.name} as ${meta.title}`,
            detail: `${coach.ovr} OVR (${coach.scheme}${coach.pedigree ? ` · ${coach.pedigree}` : ''}) signed for $${coach.salary.toFixed(1)}M/yr.`,
            teamId: t.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleUpgradeStadiumModule = (
    mod: 'luxurySuitesLevel' | 'scoreboardLevel' | 'concessionsLevel' | 'trainingFacilityLevel' | 'repair'
  ) => {
    const costMap = {
      luxurySuitesLevel: 35,
      scoreboardLevel: 25,
      concessionsLevel: 20,
      trainingFacilityLevel: 30,
      repair: 15,
    };
    const cost = costMap[mod];
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== prev.userTeamId || t.ownerFunds < cost) return t;
        const st = { ...t.stadium };
        if (mod === 'repair') {
          st.condition = 100;
        } else if (st[mod] < 5) {
          st[mod] = st[mod] + 1;
        }
        return {
          ...t,
          ownerFunds: Number((t.ownerFunds - cost).toFixed(1)),
          fanInterest: Math.min(100, t.fanInterest + 2),
          stadium: st,
        };
      }),
    }));
  };

  const handleBuildNewStadium = (params: {
    name: string;
    style: StadiumStyle;
    capacity: number;
    roof: 'Open-Air' | 'Retractable' | 'Fixed Dome';
    turf: 'Natural Grass' | 'FieldTurf';
    cost: number;
  }) => {
    setState((prev) => {
      const t = prev.teams.find((tm) => tm.id === prev.userTeamId)!;
      if (t.ownerFunds < params.cost) return prev;
      return {
        ...prev,
        teams: prev.teams.map((tm) =>
          tm.id === prev.userTeamId
            ? {
                ...tm,
                ownerFunds: Number((tm.ownerFunds - params.cost).toFixed(1)),
                fanInterest: Math.min(100, tm.fanInterest + 12),
                stadium: {
                  name: params.name,
                  city: tm.city,
                  style: params.style,
                  roof: params.roof,
                  turf: params.turf,
                  capacity: params.capacity,
                  condition: 100,
                  luxurySuitesLevel: 4,
                  scoreboardLevel: 4,
                  concessionsLevel: 4,
                  trainingFacilityLevel: 4,
                  imageUrl: STADIUM_IMAGES[params.style],
                },
              }
            : tm
        ),
        news: ([
          {
            id: `news_stad_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `${t.city} Unveils New ${params.capacity.toLocaleString()}-Seat ${params.name}!`,
            detail: `Owner completed the $${params.cost}M stadium build featuring ${params.roof} roof and ${params.turf}.`,
            teamId: t.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleRelocateTeam = (params: {
    city: RelocationCity;
    newName: string;
    newAbbr: string;
    primaryColor: string;
    secondaryColor: string;
    newStadiumName: string;
    stadiumStyle: StadiumStyle;
  }) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      const oldTeam = prev.teams.find((tm) => tm.id === prev.userTeamId)!;
      const netFundsDelta = params.city.stadiumSubsidy - params.city.relocationFee;
      return {
        ...prev,
        teams: prev.teams.map((tm) =>
          tm.id === prev.userTeamId
            ? {
                ...tm,
                relocatedFrom: `${tm.city} ${tm.name}`,
                city: params.city.city,
                name: params.newName,
                abbr: params.newAbbr,
                primaryColor: params.primaryColor,
                secondaryColor: params.secondaryColor,
                ownerFunds: Number((tm.ownerFunds + netFundsDelta).toFixed(1)),
                fanInterest: params.city.fanDemand,
                stadium: {
                  ...tm.stadium,
                  name: params.newStadiumName,
                  city: params.city.city,
                  style: params.stadiumStyle,
                  capacity: 72500,
                  condition: 100,
                  imageUrl: STADIUM_IMAGES[params.stadiumStyle],
                },
              }
            : tm
        ),
        news: ([
          {
            id: `news_reloc_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `NFL Owners Approve Relocation: Meet the ${params.city.city} ${params.newName}!`,
            detail: `Formerly the ${oldTeam.city} ${oldTeam.name}, the franchise moves to ${params.city.city}, ${params.city.region} with a +$${params.city.stadiumSubsidy}M municipal stadium package.`,
            teamId: oldTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // Sell Franchise to Billionaire & Post-Sale 3-Option Handlers
  const handleSellFranchise = (buyer: BillionaireBuyer, salePriceB: number) => {
    if (state.leagueMode === 'NCAA') return;
    clearPausedGame();
    setActiveGameId(null);
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      const soldTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      if (!soldTeam) return prev;
      const fullName = `${soldTeam.city} ${soldTeam.name}`;
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === soldTeam.id
            ? { ...t, ownerName: buyer.name, ownershipSharePct: 100 }
            : t
        ),
        ownerCareer: {
          ...prev.ownerCareer,
          personalWealthB: Number((prev.ownerCareer.personalWealthB + salePriceB).toFixed(2)),
          franchisesSold: [
            {
              teamId: soldTeam.id,
              teamName: fullName,
              buyerName: buyer.name,
              salePriceB,
              seasonYear: prev.seasonYear,
            },
            ...prev.ownerCareer.franchisesSold,
          ],
          status: 'POST_SALE_CHOICE',
          lastSoldTeamId: soldTeam.id,
          lastSoldTeamName: fullName,
          lastBuyerName: buyer.name,
          lastSalePriceB: salePriceB,
        },
        news: ([
          {
            id: `news_sale_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `BREAKING SALE: ${buyer.name} Buys ${fullName} for $${salePriceB.toFixed(2)}B!`,
            detail: `${buyer.title} closes acquisition. Former owner weighs buying an expansion club, joining another ownership group, or retiring.`,
            teamId: soldTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handlePostSaleBuyExpansion = (spec: PendingExpansion, expansionFeeB: number) => {
    setState((prev) => {
      const { team, roster } = buildExpansionTeamAndRoster(spec, prev.seasonYear);
      const nextTeams = [...prev.teams, team];
      const nextPlayers = [...prev.players, ...roster];
      const nextSchedule =
        prev.currentWeek <= 18
          ? appendGamesForExpansionMidSeason(prev.schedule, team, nextTeams, prev.currentWeek)
          : prev.schedule;

      return {
        ...prev,
        userTeamId: team.id,
        teams: nextTeams,
        players: nextPlayers,
        draftPicks: ensureDraftPicks(nextTeams, prev.draftPicks, prev.draftYear),
        prospects:
          !prev.draftActive && prev.prospects.length < nextTeams.length * 7 + 20
            ? generateDraftClass(prev.draftYear, Math.max(260, nextTeams.length * 7 + 36))
            : prev.prospects,
        schedule: nextSchedule,
        ownerCareer: {
          ...prev.ownerCareer,
          personalWealthB: Number(Math.max(0, prev.ownerCareer.personalWealthB - expansionFeeB).toFixed(2)),
          status: 'ACTIVE',
        },
        news: ([
          {
            id: `news_postsale_exp_${Date.now()}`,
            week: prev.currentWeek,
            category: 'EXPANSION',
            headline: `Expansion Approved: Former Owner Launches ${team.city} ${team.name} ($${expansionFeeB.toFixed(2)}B)!`,
            detail: `League expands to ${nextTeams.length} franchises. ${team.city} joins ${team.conference} ${team.division} immediately.`,
            teamId: team.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
    setAppMode('FRANCHISE');
    setActiveTab('GAMEDAY');
  };

  const handlePostSaleJoinOwnership = (teamId: string, stakePct: number, buyInB: number) => {
    setState((prev) => {
      const target = prev.teams.find((t) => t.id === teamId);
      if (!target) return prev;
      return {
        ...prev,
        userTeamId: target.id,
        teams: prev.teams.map((t) =>
          t.id === target.id
            ? {
                ...t,
                ownerName: `${t.ownerName ?? target.city} + Your ${stakePct}% Partner Group`,
                ownershipSharePct: stakePct,
              }
            : t
        ),
        ownerCareer: {
          ...prev.ownerCareer,
          personalWealthB: Number(Math.max(0, prev.ownerCareer.personalWealthB - buyInB).toFixed(2)),
          status: 'ACTIVE',
        },
        news: ([
          {
            id: `news_joingroup_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `OWNERSHIP MOVE: Acquires ${stakePct}% Stake in ${target.city} ${target.name} ($${buyInB.toFixed(2)}B)`,
            detail: `Steps in immediately as Managing Partner of the ${target.city} ${target.name}.`,
            teamId: target.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
    setAppMode('FRANCHISE');
    setActiveTab('GAMEDAY');
  };

  const handlePostSaleRetire = () => {
    setState((prev) => ({
      ...prev,
      ownerCareer: {
        ...prev.ownerCareer,
        status: 'RETIRED',
      },
      news: ([
        {
          id: `news_retire_${Date.now()}`,
          week: prev.currentWeek,
          category: 'OWNER',
          headline: `Executive Retirement: Steps Away From NFL Ownership With $${prev.ownerCareer.personalWealthB.toFixed(2)}B`,
          detail: `Concludes ownership tenure after ${prev.ownerCareer.seasonsOwned} season(s) and ${prev.ownerCareer.franchisesSold.length} franchise sale(s).`,
        } satisfies NewsItem,
        ...prev.news,
      ] as NewsItem[]).slice(0, 60),
    }));
  };

  const handleRandomizeSchedule = () => {
    setState((prev) => {
      if (prev.currentWeek > 1 || prev.schedule.some((g) => g.played && !g.isPlayoff)) {
        return prev;
      }
      if (prev.leagueMode === 'NCAA') {
        const freshNcaa = generateNcaaSeasonSchedule(prev.teams, prev.schedule);
        const pollRes = computeNcaaPollRankings(prev.teams, prev.players, freshNcaa);
        return {
          ...prev,
          schedule: freshNcaa,
          ncaaPoll: pollRes.rankings,
          news: ([
            {
              id: `news_ncaa_sched_${Date.now()}`,
              week: 1,
              category: 'OPERATIONS',
              headline: `${prev.seasonYear} Non-Conference Slate Randomized (Locked Conf Games Kept)`,
              detail: `All conference matchups stayed locked while non-conference opponents & bye weeks reshuffled across ${prev.teams.length} schools.`,
            } satisfies NewsItem,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60),
        };
      }
      const freshSched = generateSeasonSchedule(prev.teams);
      return {
        ...prev,
        schedule: freshSched,
        news: ([
          {
            id: `news_sched_reroll_${Date.now()}`,
            week: 1,
            category: 'OPERATIONS',
            headline: `${prev.seasonYear} Regular Season Schedule & Bye Weeks Randomized`,
            detail: `Fresh 18-week matchups generated across all ${prev.teams.length} teams with 1 random bye week per club.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // NCAA College Football Handlers (Season Rollover -> Spring Practice & Spring Game -> Fall Kickoff)
  const buildNcaaSpringGame = (teams: Team[], userId: string, year: number): ScheduledGame[] => {
    const uTeam = teams.find((t) => t.id === userId);
    if (!uTeam || teams.length < 2) return [];
    const confOpp =
      teams.find((t) => t.id !== userId && t.ncaaConference === uTeam.ncaaConference) ??
      teams.find((t) => t.id !== userId);
    if (!confOpp) return [];
    return [
      {
        id: `ncaa_spring_${year}_${userId}`,
        week: 0,
        homeTeamId: userId,
        awayTeamId: confOpp.id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPreseason: true,
        roundName: `${uTeam.city} Annual Spring Game`,
      },
    ];
  };

  const handleStartNextNcaaSeason = () => {
    clearPausedGame();
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const rolled = rolloverNcaaSeason({
        teams: prev.teams,
        players: prev.players,
        retiredPlayers: prev.retiredPlayers,
        seasonYear: prev.seasonYear,
        championTeamId: prev.champions[0]?.winnerTeamId ?? prev.userTeamId,
      });
      const nextYear = prev.seasonYear + 1;
      const nextSched = generateNcaaSeasonSchedule(rolled.teams);
      const pollRes = computeNcaaPollRankings(rolled.teams, rolled.players, nextSched);
      const rankedTeams = rolled.teams.map((t) => ({
        ...t,
        apRank: pollRes.rankByTeamId.get(t.id) ?? null,
        cfpRank: null,
      }));
      const springSched = buildNcaaSpringGame(rankedTeams, prev.userTeamId, nextYear);
      return {
        ...prev,
        seasonYear: nextYear,
        franchiseSeasonNumber: prev.franchiseSeasonNumber + 1,
        currentWeek: 1,
        leaguePhase: 'SPRING_PRACTICE',
        preseasonSchedule: springSched,
        ncaaSpringPracticeDone: false,
        ncaaSpringGamePlayed: false,
        teams: rankedTeams,
        players: rolled.players,
        retiredPlayers: rolled.retiredPlayers,
        ncaaRecruits: rolled.recruits,
        ncaaPoll: pollRes.rankings,
        schedule: nextSched,
        lockerRoomActionsDone: {},
        officialVisitsCount: 0,
        pausedGame: null,
        news: [
          {
            id: `news_spring_open_${nextYear}`,
            week: 1,
            category: 'GAME',
            headline: `${nextYear} NCAA Spring Camp Open — Complete Spring Practice & Spring Game`,
            detail: `Incoming recruiting commits stay off the active roster until Spring Practice and the Annual Spring Game finish.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...rolled.news,
          ...prev.news,
        ].slice(0, 60),
      };
    });
    setActiveTab('GAMEDAY');
  };

  const handleRunNcaaSpringPractice = () => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA' || prev.leaguePhase !== 'SPRING_PRACTICE') return prev;
      const bothComplete = Boolean(prev.ncaaSpringGamePlayed);
      const nextPlayers = prev.players.map((p) => {
        if (p.teamId === prev.userTeamId && p.recruitStatus === 'INCOMING_COMMIT') {
          return {
            ...p,
            awr: Math.min(99, p.awr + 2),
            ...(bothComplete ? { recruitStatus: 'ENROLLED' as const, transferPortalStatus: 'ROSTERED' as const } : {}),
          };
        }
        if (bothComplete && p.recruitStatus === 'INCOMING_COMMIT') {
          return { ...p, recruitStatus: 'ENROLLED' as const, transferPortalStatus: 'ROSTERED' as const };
        }
        if (p.teamId === prev.userTeamId) {
          return { ...p, awr: Math.min(99, p.awr + 1) };
        }
        return p;
      });
      return {
        ...prev,
        players: nextPlayers,
        ncaaSpringPracticeDone: true,
        news: ([
          {
            id: `news_spring_prac_${Date.now()}`,
            week: 1,
            category: 'GAME',
            headline: bothComplete
              ? `${userTeam.abbr} Complete Spring Practice & Spring Game — Incoming Class Enrolled!`
              : `${userTeam.abbr} Complete Spring Practice Drills (+AWR Camp Boost)`,
            detail: bothComplete
              ? `All incoming commits are now active on the 85-man Fall roster and ready for Week 1 kickoff.`
              : `Play or sim the Annual Spring Game to clear incoming recruits onto the active roster.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleSimNcaaSpringGame = () => {
    const springG = state.preseasonSchedule.find((g) => !g.played);
    if (!springG) return;
    const sim = simulateCpuGame(springG, state.teams, state.players, state.difficulty);
    applyGameResult(
      springG.id,
      sim.homeScore,
      sim.awayScore,
      sim.quarterScores,
      sim.overtime,
      sim.boxScore,
      sim.mvpName,
      sim.mvpLine,
      true
    );
  };

  const handleFinishNcaaSpringAndStartFall = () => {
    clearPausedGame();
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      if (!prev.ncaaSpringPracticeDone || !prev.ncaaSpringGamePlayed) return prev;
      const enrolledPlayers = prev.players.map((p) =>
        p.recruitStatus === 'INCOMING_COMMIT'
          ? { ...p, recruitStatus: 'ENROLLED' as const, transferPortalStatus: 'ROSTERED' as const }
          : p
      );
      const pollRes = computeNcaaPollRankings(prev.teams, enrolledPlayers, prev.schedule);
      const rankedTeams = prev.teams.map((t) => ({
        ...t,
        apRank: pollRes.rankByTeamId.get(t.id) ?? null,
      }));
      return {
        ...prev,
        leaguePhase: 'REGULAR_SEASON',
        currentWeek: 1,
        preseasonSchedule: [],
        players: enrolledPlayers,
        teams: rankedTeams,
        ncaaPoll: pollRes.rankings,
        news: ([
          {
            id: `news_fall_kickoff_${prev.seasonYear}`,
            week: 1,
            category: 'GAME',
            headline: `${prev.seasonYear} NCAA Fall Regular Season Kickoff — Spring Recruits Enrolled!`,
            detail: `Spring Practice & the Annual Spring Game are in the books. Incoming Freshmen are now officially active for Week 1.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
    setActiveTab('GAMEDAY');
  };

  const handleSignNilDeal = (params: {
    playerId: string;
    sponsorName: string;
    tier: 'LOCAL' | 'REGIONAL' | 'NATIONAL' | 'COLLECTIVE';
    annualValueM: number;
    years: number;
  }) => {
    setState((prev) => {
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const target = prev.players.find((p) => p.id === params.playerId);
      if (!uTeam || !target || target.teamId !== uTeam.id) return prev;
      const budget = uTeam.nilCollectivesBudgetM ?? 14.0;
      const spent = uTeam.nilSpentM ?? 0;
      if (spent + params.annualValueM > budget + 0.01) return prev;

      const deal: NilDealRecord = {
        id: `nil_${Date.now()}_${target.id}`,
        playerId: target.id,
        sponsorName: params.sponsorName,
        tier: params.tier,
        annualValueM: params.annualValueM,
        yearsRemaining: params.years,
        moraleBoost: 3,
        retentionLock: true,
        signedWeek: prev.currentWeek,
      };

      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? {
                ...t,
                nilSpentM: Number(((t.nilSpentM ?? 0) + params.annualValueM).toFixed(2)),
                fanInterest: Math.min(100, t.fanInterest + 2),
              }
            : t
        ),
        players: prev.players.map((p) =>
          p.id === target.id
            ? {
                ...p,
                ovr: Math.min(99, p.ovr + 1),
                awr: Math.min(99, p.awr + 2),
                nilBrandPartner: params.sponsorName,
                nilValueM: Number(Math.max(p.nilValueM ?? 0, params.annualValueM).toFixed(2)),
                nilContractYears: params.years,
                nilRetentionLocked: true,
              }
            : p
        ),
        nilDeals: [deal, ...(prev.nilDeals ?? [])].slice(0, 120),
        news: ([
          {
            id: `news_nil_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `NIL Deal Signed: ${target.name} (${uTeam.abbr}) x ${params.sponsorName}`,
            detail: `$${params.annualValueM.toFixed(2)}M/${params.years}yr endorsement locks ${target.position} from Transfer Portal poaching.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleBoostNilCollective = (donorContribM: number) => {
    setState((prev) => {
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      if (!uTeam || uTeam.ownerFunds < 5) return prev;
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? {
                ...t,
                ownerFunds: Number((t.ownerFunds - 5).toFixed(1)),
                nilCollectivesBudgetM: Number(((t.nilCollectivesBudgetM ?? 14) + donorContribM).toFixed(2)),
                fanInterest: Math.min(100, t.fanInterest + 2),
              }
            : t
        ),
        news: ([
          {
            id: `news_nil_gala_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `${uTeam.abbr} Athletic Booster Gala Adds +$${donorContribM.toFixed(1)}M to NIL Collective`,
            detail: `Collective funds expanded for player retention & Transfer Portal recruiting.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleToggleRedshirt = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.teamId !== prev.userTeamId || target.classYear === 'SR') return prev;
      const nextRs = !target.redshirted;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, redshirted: nextRs } : p
        ),
        news: ([
          {
            id: `news_rs_${Date.now()}`,
            week: prev.currentWeek,
            category: 'GAME',
            headline: nextRs
              ? `${userTeam.abbr} Apply NCAA Redshirt to ${target.position} ${target.name}`
              : `${userTeam.abbr} Lift Redshirt Designation on ${target.name}`,
            detail: nextRs
              ? `Preserves a year of eligibility under the 4-game NCAA Redshirt Rule.`
              : `Cleared to advance class standing normally at season end.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleReleaseToPortal = (playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.teamId !== prev.userTeamId) return prev;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                teamId: null,
                transferPortalStatus: 'IN_PORTAL',
                nilRetentionLocked: false,
              }
            : p
        ),
        news: ([
          {
            id: `news_portal_out_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `${target.position} ${target.name} Enters NCAA Transfer Portal`,
            detail: `Scholarship slot opened on ${userTeam.abbr} active 85-man limit.`,
            teamId: prev.userTeamId,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleSignPortalPlayer = (playerId: string, nilOfferM: number) => {
    setState((prev) => {
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const target = prev.players.find((p) => p.id === playerId);
      if (!uTeam || !target || target.teamId !== null) return prev;
      const rosterCount = prev.players.filter((p) => p.teamId === uTeam.id).length;
      if (rosterCount >= NCAA_SCHOLARSHIP_LIMIT) return prev;
      const nilAvail = (uTeam.nilCollectivesBudgetM ?? 14) - (uTeam.nilSpentM ?? 0);
      if (nilAvail + 0.01 < nilOfferM) return prev;

      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? { ...t, nilSpentM: Number(((t.nilSpentM ?? 0) + nilOfferM).toFixed(2)) }
            : t
        ),
        players: prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                teamId: uTeam.id,
                transferPortalStatus: 'COMMITTED',
                nilValueM: nilOfferM,
                nilContractYears: 1,
                nilRetentionLocked: true,
              }
            : p
        ),
        news: ([
          {
            id: `news_portal_in_${Date.now()}`,
            week: prev.currentWeek,
            category: 'FREE_AGENCY',
            headline: `Portal Commit: ${target.position} ${target.name} (${target.ovr} OVR) Transfers to ${uTeam.abbr}`,
            detail: `Agreed to $${nilOfferM.toFixed(2)}M NIL collective package.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleRecruitCommit = (recruitId: string) => {
    setState((prev) => {
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const rec = (prev.ncaaRecruits ?? []).find((r) => r.id === recruitId);
      if (!uTeam || !rec) return prev;
      const rosterCount = prev.players.filter((p) => p.teamId === uTeam.id).length;
      if (rosterCount >= NCAA_SCHOLARSHIP_LIMIT) return prev;
      const committed: Player = {
        ...rec,
        teamId: uTeam.id,
        transferPortalStatus: 'COMMITTED',
        recruitStatus: 'INCOMING_COMMIT',
      };
      return {
        ...prev,
        players: [committed, ...prev.players],
        ncaaRecruits: (prev.ncaaRecruits ?? []).filter((r) => r.id !== recruitId),
        news: ([
          {
            id: `news_recruit_${Date.now()}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `National Signing Day: ${rec.position} ${rec.name} (${rec.ovr} OVR) Commits to ${uTeam.city}!`,
            detail: `Added to Incoming Recruiting Class (not active on the roster until Spring Practice & the Spring Game finish).`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleHostOfficialVisit = (recruitId: string) => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const used = prev.officialVisitsCount ?? 0;
      if (used >= 3) return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const rec = (prev.ncaaRecruits ?? []).find((r) => r.id === recruitId);
      if (!uTeam || !rec || rec.officialVisitHosted) return prev;

      return {
        ...prev,
        officialVisitsCount: used + 1,
        teams: prev.teams.map((t) =>
          t.id === uTeam.id
            ? { ...t, fanInterest: Math.min(100, t.fanInterest + 1) }
            : t
        ),
        ncaaRecruits: (prev.ncaaRecruits ?? []).map((r) =>
          r.id === recruitId
            ? {
                ...r,
                officialVisitHosted: true,
                ovr: Math.min(95, r.ovr + 2),
                awr: Math.min(99, r.awr + 3),
                spd: Math.min(99, r.spd + 2),
              }
            : r
        ),
        news: ([
          {
            id: `news_visit_${Date.now()}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `Official Visit Hosted: ${rec.position} ${rec.name} Toured ${uTeam.city}`,
            detail: `Weekend campus visit boosted prospect (+2 OVR / +3 AWR / +2 SPD). Remaining official visits: ${2 - used}/3.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handlePitchRecruit = (recruitId: string) => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      const rec = (prev.ncaaRecruits ?? []).find((r) => r.id === recruitId);
      if (!uTeam || !rec || rec.pipelinePitched) return prev;

      return {
        ...prev,
        ncaaRecruits: (prev.ncaaRecruits ?? []).map((r) =>
          r.id === recruitId
            ? {
                ...r,
                pipelinePitched: true,
                ovr: Math.min(95, r.ovr + 1),
                awr: Math.min(99, r.awr + 2),
              }
            : r
        ),
        news: ([
          {
            id: `news_pitch_${Date.now()}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `Pipeline Pitch Delivered: ${rec.position} ${rec.name}`,
            detail: `${uTeam.city} pitched its pro-style pipeline and championship prestige (+1 OVR / +2 AWR for ${rec.name}).`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleApplyUpdateWithoutRollback = useCallback(() => {
    const wasGameOpen = Boolean(activeGameId);
    const activeSnapshot = pausedGameRef.current;
    const mode: LeagueMode = (latestStateRef.current.leagueMode ?? 'NFL') === 'NCAA' ? 'NCAA' : 'NFL';

    if (activeSnapshot) {
      setPausedGame(activeSnapshot);
      savePausedGameToLocalStorage(mode, activeSnapshot);
      void savePausedGameToIDB(mode, activeSnapshot);
    }

    if (wasGameOpen) {
      // Stop the running game cleanly at its saved spot while applying the update
      setResumePromptPending(true);
    }

    setState((prev) => {
      const isNcaaPrev = prev.leagueMode === 'NCAA';
      if (isNcaaPrev) {
        const pollRes = computeNcaaPollRankings(prev.teams, prev.players, prev.schedule);
        const rankedTeams = prev.teams.map((t, idx) => ({
          ...ensureTeamStaff(t, idx),
          apRank: pollRes.rankByTeamId.get(t.id) ?? null,
        }));
        return {
          ...prev,
          appUpdateVersion: APP_UPDATE_VERSION,
          savedAt: Date.now(),
          teams: rankedTeams,
          ncaaPoll: pollRes.rankings,
          news: ([
            {
              id: `news_update_${Date.now()}`,
              week: prev.currentWeek,
              category: 'GAME',
              headline: `Dynasty Update Applied (Week ${prev.currentWeek} Preserved)`,
              detail: `AP Top 25 rankings, staff defaults, and engine updates applied cleanly without rolling back your dynasty week.`,
            } satisfies NewsItem,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60),
        };
      }

      const merged = applyLatestRosterUpdateToSave(prev.teams, prev.players);
      return {
        ...prev,
        appUpdateVersion: APP_UPDATE_VERSION,
        savedAt: Date.now(),
        teams: merged.teams,
        players: merged.players,
        news: ([
          {
            id: `news_roster_sync_${Date.now()}`,
            week: prev.currentWeek,
            category: 'GAME',
            headline: `2026–2027 Official NFL Rosters & App Update Applied (Week ${prev.currentWeek} Preserved)`,
            detail: `All 32 clubs updated with latest starters, 2026 1st-round picks, head coaches, and free agents with zero week rollback.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });

    const curWeek = latestStateRef.current.currentWeek;
    const hasStoppedOrPaused = wasGameOpen || Boolean(activeSnapshot);
    setUpdateNotice(
      hasStoppedOrPaused
        ? `Update applied cleanly — Week ${curWeek} preserved. Click Continue Game to resume right where you left off.`
        : `Update applied cleanly — Week ${curWeek} preserved with zero rollback.`
    );
  }, [activeGameId]);

  const handleSync2026Rosters = () => {
    handleApplyUpdateWithoutRollback();
  };

  const handleExplicitResetFranchise = useCallback(
    (selectedId: string) => {
      const mode: LeagueMode = (latestStateRef.current.leagueMode ?? 'NFL') === 'NCAA' ? 'NCAA' : 'NFL';
      forceResetEpochRef.current += 1;
      clearPausedGame(mode);
      setActiveGameIdState(null);
      setResumePromptPending(false);
      setUpdateNotice(null);
      const fresh: FranchiseSaveState = {
        ...(mode === 'NCAA'
          ? createFreshNcaaFranchise(selectedId)
          : createFreshFranchise(selectedId)),
        appUpdateVersion: APP_UPDATE_VERSION,
        savedAt: Date.now(),
      };
      latestStateRef.current = fresh;
      saveDirtyRef.current = true;
      setState(fresh);
      writeFranchiseToLocalStorage(mode, fresh, { allowRollback: true });
      void saveFranchiseToIDB(mode, fresh);
    },
    [clearPausedGame]
  );

  // Expansion Team Handlers
  const handleAddExpansionNow = (spec: PendingExpansion, takeControl: boolean) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      const { team, roster } = buildExpansionTeamAndRoster(spec, prev.seasonYear);
      const nextTeams = [...prev.teams, team];
      const nextPlayers = [...prev.players, ...roster];
      const nextSchedule =
        prev.currentWeek <= 18
          ? appendGamesForExpansionMidSeason(prev.schedule, team, nextTeams, prev.currentWeek)
          : prev.schedule;

      return {
        ...prev,
        userTeamId: takeControl ? team.id : prev.userTeamId,
        teams: nextTeams,
        players: nextPlayers,
        draftPicks: ensureDraftPicks(nextTeams, prev.draftPicks, prev.draftYear),
        prospects:
          !prev.draftActive && prev.prospects.length < nextTeams.length * 7 + 20
            ? generateDraftClass(prev.draftYear, Math.max(260, nextTeams.length * 7 + 36))
            : prev.prospects,
        schedule: nextSchedule,
        news: ([
          {
            id: `news_exp_now_${Date.now()}`,
            week: prev.currentWeek,
            category: 'EXPANSION',
            headline: `NFL Expands to ${nextTeams.length} Teams: ${team.city} ${team.name} Join Immediately!`,
            detail: `Assigned to ${team.conference} ${team.division} at ${team.stadium.name}. Expansion Draft roster added.`,
            teamId: team.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleCreateNcaaSchool = (spec: CustomNcaaSchoolSpec) => {
    setState((prev) => {
      if (prev.leagueMode !== 'NCAA') return prev;
      const { team, roster } = buildCustomNcaaSchoolAndRoster(spec, prev.seasonYear);
      const nextTeams = [...prev.teams, team];
      const nextPlayers = [...prev.players, ...roster];
      const nextSchedule =
        prev.currentWeek <= 13
          ? appendNcaaSchoolToSchedule(prev.schedule, team, nextTeams, prev.currentWeek)
          : prev.schedule;
      const pollRes = computeNcaaPollRankings(nextTeams, nextPlayers, nextSchedule);
      const rankedTeams = nextTeams.map((t) => ({
        ...t,
        apRank: pollRes.rankByTeamId.get(t.id) ?? null,
      }));
      const confLabel = NCAA_CONFERENCES[spec.ncaaConference].shortName;
      const offLabel = NCAA_SCHOOL_TIER_META[spec.offenseTier].label;
      const defLabel = NCAA_SCHOOL_TIER_META[spec.defenseTier].label;

      return {
        ...prev,
        userTeamId: team.id,
        teams: rankedTeams,
        players: nextPlayers,
        schedule: nextSchedule,
        ncaaPoll: pollRes.rankings,
        news: ([
          {
            id: `news_ncaa_school_${Date.now()}`,
            week: prev.currentWeek,
            category: 'EXPANSION',
            headline: `New FBS Program Launched: ${team.city} ${team.name} Join ${confLabel}!`,
            detail: `${spec.stadiumName} (${spec.stadiumCapacity.toLocaleString()} cap) opens with ${offLabel} Offense & ${defLabel} Defense.`,
            teamId: team.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleScheduleExpansion = (spec: PendingExpansion) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      return {
        ...prev,
        pendingExpansions: [...prev.pendingExpansions, spec],
        news: ([
          {
            id: `news_exp_sched_${Date.now()}`,
            week: prev.currentWeek,
            category: 'EXPANSION',
            headline: `NFL Approves Expansion: ${spec.city} ${spec.teamName} Set for ${spec.entrySeasonYear}`,
            detail: `Will officially join ${spec.conference} ${spec.division} on Opening Day of the ${spec.entrySeasonYear}–${spec.entrySeasonYear + 1} season.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleActivateScheduledNow = (pendingId: string, takeControl: boolean) => {
    if (state.leagueMode === 'NCAA') return;
    const found = state.pendingExpansions.find((p) => p.id === pendingId);
    if (!found) return;
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      return {
        ...prev,
        pendingExpansions: prev.pendingExpansions.filter((p) => p.id !== pendingId),
      };
    });
    handleAddExpansionNow(found, takeControl);
  };

  const handleCancelScheduled = (pendingId: string) => {
    setState((prev) => {
      if (prev.leagueMode === 'NCAA') return prev;
      return {
        ...prev,
        pendingExpansions: prev.pendingExpansions.filter((p) => p.id !== pendingId),
      };
    });
  };

  // Trade Handler
  const handleExecuteTrade = (params: {
    partnerTeamId: string;
    userPlayerIds: string[];
    partnerPlayerIds: string[];
    userPickIds: string[];
    partnerPickIds: string[];
  }) => {
    setState((prev) => {
      const partner = prev.teams.find((t) => t.id === params.partnerTeamId);
      const uTeam = prev.teams.find((t) => t.id === prev.userTeamId);
      if (!partner || !uTeam) return prev;

      const uOutSet = new Set(params.userPlayerIds);
      const pOutSet = new Set(params.partnerPlayerIds);
      const uPkSet = new Set(params.userPickIds);
      const pPkSet = new Set(params.partnerPickIds);

      const nextPlayers = prev.players.map((p) => {
        if (uOutSet.has(p.id)) return { ...p, teamId: partner.id };
        if (pOutSet.has(p.id)) return { ...p, teamId: uTeam.id };
        return p;
      });

      const nextPicks = prev.draftPicks.map((pk) => {
        if (uPkSet.has(pk.id)) return { ...pk, ownerTeamId: partner.id };
        if (pPkSet.has(pk.id)) return { ...pk, ownerTeamId: uTeam.id };
        return pk;
      });

      const uAssetsSummary = [
        ...prev.players.filter((p) => uOutSet.has(p.id)).map((p) => `${p.position} ${p.name}`),
        ...prev.draftPicks.filter((pk) => uPkSet.has(pk.id)).map((pk) => `${pk.year} R${pk.round}`),
      ].join(', ');
      const pAssetsSummary = [
        ...prev.players.filter((p) => pOutSet.has(p.id)).map((p) => `${p.position} ${p.name}`),
        ...prev.draftPicks.filter((pk) => pPkSet.has(pk.id)).map((pk) => `${pk.year} R${pk.round}`),
      ].join(', ');

      return {
        ...prev,
        players: nextPlayers,
        draftPicks: nextPicks,
        news: ([
          {
            id: `news_trade_${Date.now()}`,
            week: prev.currentWeek,
            category: 'TRADE',
            headline: `BLOCKBUSTER TRADE: ${uTeam.abbr} & ${partner.abbr} Swap Assets`,
            detail: `${uTeam.abbr} acquires ${pAssetsSummary} from ${partner.abbr} for ${uAssetsSummary}.`,
            teamId: uTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  // NFL Combine & Draft Handlers
  const handleRunCombine = () => {
    setState((prev) => {
      if (prev.combineCompleted) return prev;
      const tested = prev.prospects.map((pr) => ({ ...pr, combineTested: true }));
      const fastest = [...tested].sort((a, b) => a.fortyYard - b.fortyYard)[0];
      return {
        ...prev,
        combineCompleted: true,
        prospects: tested,
        news: ([
          {
            id: `news_combine_${prev.draftYear}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `${prev.draftYear} NFL Scouting Combine Wraps in Indianapolis`,
            detail: `${fastest.position} ${fastest.name} (${fastest.college}) blazed a ${fastest.fortyYard.toFixed(2)}s 40-yard dash to headline Combine standouts.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleScoutProspect = (prospectId: string) => {
    setState((prev) => {
      if (prev.scoutingPoints <= 0) return prev;
      return {
        ...prev,
        scoutingPoints: prev.scoutingPoints - 1,
        prospects: prev.prospects.map((pr) =>
          pr.id === prospectId ? { ...pr, scouted: true } : pr
        ),
      };
    });
  };

  const handleToggleWatchlist = (prospectId: string) => {
    setState((prev) => ({
      ...prev,
      prospects: prev.prospects.map((pr) =>
        pr.id === prospectId ? { ...pr, watchlisted: !pr.watchlisted } : pr
      ),
    }));
  };

  const handleStartDraft = () => {
    setState((prev) => ({
      ...prev,
      draftActive: true,
      combineCompleted: true,
      prospects: prev.prospects.map((pr) => ({ ...pr, combineTested: true })),
    }));
  };

  const handleUserDraftPlayer = (prospectId: string, orderedPick: DraftPick & { overall: number }) => {
    setState((prev) => {
      const target = prev.prospects.find((p) => p.id === prospectId && !p.draftedByTeamId);
      const draftingTeam = prev.teams.find((t) => t.id === orderedPick.ownerTeamId);
      if (!target || !draftingTeam) return prev;

      const rookie = buildRookieFromProspect(target, draftingTeam.id, orderedPick.round, prev.draftYear);
      return {
        ...prev,
        draftCursor: prev.draftCursor + 1,
        players: [...prev.players, rookie],
        prospects: prev.prospects.map((pr) =>
          pr.id === target.id
            ? {
                ...pr,
                draftedByTeamId: draftingTeam.id,
                draftedRound: orderedPick.round,
                draftedPick: orderedPick.overall,
                scouted: true,
              }
            : pr
        ),
        news: ([
          {
            id: `news_draft_${prev.draftYear}_${orderedPick.overall}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `Pick #${orderedPick.overall}: ${draftingTeam.city} Drafts ${target.position} ${target.name}`,
            detail: `${target.college} standout (${target.trueOvr} OVR · ${target.potential}) signs a 4-year rookie contract.`,
            teamId: draftingTeam.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleSimNextPick = (orderedPick: DraftPick & { overall: number }) => {
    setState((prev) => {
      const available = prev.prospects.filter((p) => !p.draftedByTeamId);
      const draftingTeam = prev.teams.find((t) => t.id === orderedPick.ownerTeamId);
      if (available.length === 0 || !draftingTeam) {
        return { ...prev, draftCursor: prev.draftCursor + 1 };
      }
      const chosen = pickBestProspectForCpu(draftingTeam, available, prev.players);
      const rookie = buildRookieFromProspect(chosen, draftingTeam.id, orderedPick.round, prev.draftYear);

      return {
        ...prev,
        draftCursor: prev.draftCursor + 1,
        players: [...prev.players, rookie],
        prospects: prev.prospects.map((pr) =>
          pr.id === chosen.id
            ? {
                ...pr,
                draftedByTeamId: draftingTeam.id,
                draftedRound: orderedPick.round,
                draftedPick: orderedPick.overall,
                scouted: true,
              }
            : pr
        ),
        news:
          orderedPick.round === 1
            ? ([
                {
                  id: `news_draft_${prev.draftYear}_${orderedPick.overall}`,
                  week: prev.currentWeek,
                  category: 'DRAFT',
                  headline: `Pick #${orderedPick.overall}: ${draftingTeam.abbr} Selects ${chosen.position} ${chosen.name}`,
                  detail: `From ${chosen.college} (${chosen.trueOvr} OVR · ${chosen.potential}).`,
                  teamId: draftingTeam.id,
                } satisfies NewsItem,
                ...prev.news,
              ] as NewsItem[]).slice(0, 60)
            : prev.news,
      };
    });
  };

  const simMultipleCpuPicks = (
    orderedPicks: (DraftPick & { overall: number })[],
    stopOnUserPick: boolean
  ) => {
    setState((prev) => {
      let cursor = prev.draftCursor;
      const curProspects = [...prev.prospects];
      const curPlayers = [...prev.players];
      const addedNews: NewsItem[] = [];

      const teamMap = new Map<string, Team>();
      for (let i = 0; i < prev.teams.length; i++) {
        teamMap.set(prev.teams[i].id, prev.teams[i]);
      }

      // Build per-team positional max OVR map once (O(players))
      const posMaxByTeam = new Map<string, Partial<Record<Position, number>>>();
      for (let i = 0; i < curPlayers.length; i++) {
        const p = curPlayers[i];
        if (!p.teamId || p.suspensionWeeks > 0) continue;
        let map = posMaxByTeam.get(p.teamId);
        if (!map) {
          map = {};
          posMaxByTeam.set(p.teamId, map);
        }
        const prevMax = map[p.position] ?? 0;
        if (p.ovr > prevMax) map[p.position] = p.ovr;
      }

      // Index prospects once and collect available pool
      const prospectIndexById = new Map<string, number>();
      const availablePool: DraftProspect[] = [];
      for (let i = 0; i < curProspects.length; i++) {
        const pr = curProspects[i];
        prospectIndexById.set(pr.id, i);
        if (!pr.draftedByTeamId) availablePool.push(pr);
      }

      while (cursor < orderedPicks.length) {
        const pk = orderedPicks[cursor];
        if (stopOnUserPick && pk.ownerTeamId === prev.userTeamId) break;

        const draftingTeam = teamMap.get(pk.ownerTeamId);
        if (availablePool.length === 0 || !draftingTeam) {
          cursor++;
          continue;
        }

        let teamNeeds = posMaxByTeam.get(draftingTeam.id);
        if (!teamNeeds) {
          teamNeeds = {};
          posMaxByTeam.set(draftingTeam.id, teamNeeds);
        }

        // Single linear pass over available prospects
        let bestIdx = 0;
        let bestScore = -1;
        for (let i = 0; i < availablePool.length; i++) {
          const pr = availablePool[i];
          const posBest = teamNeeds[pr.position] ?? 65;
          const needBonus = posBest < 76 ? 5 : posBest < 81 ? 2 : 0;
          const score = pr.trueOvr + needBonus + (pr.position === 'QB' && posBest < 79 ? 4 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }

        const chosen = availablePool[bestIdx];
        const lastIdx = availablePool.length - 1;
        if (bestIdx !== lastIdx) {
          availablePool[bestIdx] = availablePool[lastIdx];
        }
        availablePool.pop();

        const rookie = buildRookieFromProspect(chosen, draftingTeam.id, pk.round, prev.draftYear);
        curPlayers.push(rookie);
        const curMax = teamNeeds[chosen.position] ?? 0;
        if (chosen.trueOvr > curMax) teamNeeds[chosen.position] = chosen.trueOvr;

        const pIdx = prospectIndexById.get(chosen.id);
        if (pIdx !== undefined) {
          curProspects[pIdx] = {
            ...chosen,
            draftedByTeamId: draftingTeam.id,
            draftedRound: pk.round,
            draftedPick: pk.overall,
            scouted: true,
          };
        }

        if (pk.round === 1 && addedNews.length < 8) {
          addedNews.push({
            id: `news_draft_${prev.draftYear}_${pk.overall}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `Pick #${pk.overall}: ${draftingTeam.abbr} Drafts ${chosen.position} ${chosen.name}`,
            detail: `${chosen.college} (${chosen.trueOvr} OVR · ${chosen.potential}).`,
            teamId: draftingTeam.id,
          });
        }
        cursor++;
      }

      return {
        ...prev,
        draftCursor: cursor,
        players: curPlayers,
        prospects: curProspects,
        news: ([...addedNews.reverse(), ...prev.news] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleFinalizeDraft = () => {
    if (state.leaguePhase === 'DRAFT_LATE_APRIL') {
      handleEnterTrainingCamp();
      setActiveTab('GAMEDAY');
      return;
    }
    setState((prev) => {
      const nextDraftYr = prev.draftYear + 1;
      const nextHost = pickNextDraftHost(prev.draftHostCity, nextDraftYr);
      const nextPicks = ensureDraftPicks(
        prev.teams,
        prev.draftPicks.filter((pk) => pk.year >= nextDraftYr),
        nextDraftYr
      );
      const activeUserTeam = prev.teams.find((tm) => tm.id === prev.userTeamId);
      const gmBonusWorkouts = Math.max(0, Math.floor(((activeUserTeam?.coaches.gm?.ovr ?? 82) - 82) / 2));
      const totalWorkouts = 15 + gmBonusWorkouts;
      return {
        ...prev,
        draftYear: nextDraftYr,
        draftHostCity: nextHost.city,
        draftHostVenue: nextHost.venue,
        draftPicks: nextPicks,
        prospects: generateDraftClass(nextDraftYr, Math.max(260, prev.teams.length * 7 + 36)),
        scoutingPoints: totalWorkouts,
        combineCompleted: false,
        draftActive: false,
        draftCursor: 0,
        news: ([
          {
            id: `news_draft_done_${prev.draftYear}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `${prev.draftYear} NFL Draft Complete in ${prev.draftHostCity} — ${nextDraftYr} Draft Heads to ${nextHost.city}`,
            detail: `All drafted rookies are active on franchise rosters. ${totalWorkouts} Private Workouts unlocked${gmBonusWorkouts > 0 ? ` (+${gmBonusWorkouts} GM scouting bonus)` : ''}.`,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const opponentTeam = useMemo(() => {
    if (!userNextGame) return null;
    const oppId = userNextGame.homeTeamId === userTeam.id ? userNextGame.awayTeamId : userNextGame.homeTeamId;
    return state.teams.find((t) => t.id === oppId) ?? null;
  }, [userNextGame, userTeam.id, state.teams]);

  const oppRatings = useMemo(
    () => (opponentTeam ? getTeamRatings(opponentTeam, state.players) : null),
    [opponentTeam, state.players]
  );

  const leagueMode: LeagueMode = state.leagueMode === 'NCAA' ? 'NCAA' : 'NFL';
  const isNcaa = leagueMode === 'NCAA';

  const teamRanksMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (isNcaa) {
      (state.ncaaPoll ?? []).forEach((r) => {
        map[r.teamId] = r.rank;
      });
    }
    return map;
  }, [isNcaa, state.ncaaPoll]);

  const userRosterCount = useMemo(
    () => state.players.filter((p) => p.teamId === userTeam.id).length,
    [state.players, userTeam.id]
  );

  const userByeWeek = useMemo(() => {
    const maxWeek = isNcaa ? 13 : 18;
    for (let w = 1; w <= maxWeek; w++) {
      const plays = state.schedule.some(
        (g) => g.week === w && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
      );
      if (!plays) return w;
    }
    return null;
  }, [state.schedule, userTeam.id, isNcaa]);

  return (
    <div
      className={
        activeGame
          ? 'h-dvh overflow-hidden bg-[#0B0F17] text-slate-100 flex flex-col'
          : 'min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col'
      }
    >
      {/* TOP BAR CONTRACT: 3 ZONES (Wordmark — Primary Mode Switcher — Actions) */}
      <header className="sticky top-0 z-40 shrink-0 bg-[#0B0F17]/95 backdrop-blur border-b border-white/10">
        <div
          className={`max-w-[1600px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-6 ${
            activeGame ? 'h-12' : 'h-14'
          }`}
        >
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            onClick={() => {
              setActiveGameId(null);
              setAppMode('FRANCHISE');
              setActiveTab('GAMEDAY');
            }}
            className="font-display font-extrabold text-xl tracking-wide text-white whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors"
          >
            GRIDIRON FRANCHISE 27{' '}
            {isNcaa && (
              <span className="ml-1.5 text-xs font-mono-tabular font-bold text-emerald-400">
                NCAA FBS
              </span>
            )}
          </button>

          {/* Zone 2: Primary Functional Modes (Game Intro vs Franchise Mode vs League Operations) */}
          <nav className="flex items-center gap-6 text-sm font-semibold">
            <button
              onClick={() => {
                setActiveGameId(null);
                setAppMode('INTRO');
              }}
              className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                appMode === 'INTRO' && !activeGameId
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Game Intro
            </button>
            <button
              onClick={() => {
                setActiveGameId(null);
                setAppMode('FRANCHISE');
              }}
              className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                appMode === 'FRANCHISE' && !activeGameId
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {isNcaa ? 'College Dynasty' : 'Franchise Mode'}
            </button>
            <button
              onClick={() => {
                setActiveGameId(null);
                setAppMode('OPERATIONS');
              }}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                appMode === 'OPERATIONS' && !activeGameId
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Mic2 className="w-3.5 h-3.5 text-amber-400" />
              {isNcaa ? 'League Operations' : 'NFL Operations'}
            </button>
          </nav>

          {/* Zone 3: Continue Paused Game + Win 11 Installer + Switch Team */}
          <div className="shrink-0 flex items-center gap-2">
            {!activeGame && pausedGame && (() => {
              const pg = pausedGame;
              const gMatch =
                state.schedule.find((g) => g.id === pg.gameId && !g.played) ??
                state.preseasonSchedule.find((g) => g.id === pg.gameId && !g.played);
              if (!gMatch) return null;
              const aT = state.teams.find((t) => t.id === gMatch.awayTeamId);
              const hT = state.teams.find((t) => t.id === gMatch.homeTeamId);
              if (!aT || !hT) return null;
              return (
                <button
                  onClick={() => setActiveGameId(gMatch.id, false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Continue {aT.abbr} {pg.awayScore}–{pg.homeScore} {hT.abbr}
                </button>
              );
            })()}
            {!pwa.isInstalled && (
              <button
                onClick={() => setShowWin11Installer(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-amber-500/40 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0 transition-colors"
              >
                <Monitor className="w-3.5 h-3.5" />
                Win 11 Installer
              </button>
            )}
            <button
              onClick={() => setShowSettingsModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-white/15 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              Settings
            </button>
            <button
              onClick={() => setShowTeamPicker(true)}
              className="px-3.5 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-white/15 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
            >
              {userTeam.abbr} · Switch Team
            </button>
          </div>
        </div>

        {/* UNIFIED FRANCHISE / DYNASTY CATEGORY BAR */}
        {!activeGame && appMode === 'FRANCHISE' && (
          <div className="border-t border-white/5 bg-[#0E141E]">
            <div className="max-w-[1600px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 py-1.5">
              <div className="flex items-center gap-1 overflow-x-auto text-xs">
                {(
                  isNcaa
                    ? ([
                        ['GAMEDAY', 'Game Day'],
                        ['LOCKER_ROOM', 'Locker Room'],
                        ['PRACTICE', 'Practice & Film'],
                        ['STATS', 'Game Stats'],
                        ['STANDINGS', 'Rankings & Bowls'],
                        ['RECORDS', 'Records'],
                        ['ROSTER', 'Roster & Rules'],
                        ['TRADES', 'Transfer Portal'],
                        ['FREE_AGENCY', 'NIL Deals'],
                        ['DRAFT', 'Recruiting'],
                        ['HOF', 'College HOF'],
                        ['OWNER', 'Athletic Dept'],
                        ['ESPN', 'ESPN Wire'],
                      ] as [FranchiseTab, string][])
                    : ([
                        ['GAMEDAY', 'Game Day'],
                        ['LOCKER_ROOM', 'Locker Room'],
                        ['PRACTICE', 'Practice & Film'],
                        ['STATS', 'Game Stats'],
                        ['STANDINGS', 'Standings & Playoffs'],
                        ['RECORDS', 'Records'],
                        ['ROSTER', 'Roster & Cap'],
                        ['TRADES', 'Trades'],
                        ['FREE_AGENCY', 'Free Agency'],
                        ['DRAFT', 'Combine & Draft'],
                        ['HOF', 'Hall of Fame'],
                        ['OWNER', 'Owner Hub'],
                        ['ESPN', 'ESPN Wire'],
                      ] as [FranchiseTab, string][])
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      if (id === 'STANDINGS') setStandingsTabHint('PLAYOFFS');
                      if (id === 'LOCKER_ROOM') setLockerRoomTabHint('COACH_MEETINGS');
                      setActiveTab(id);
                    }}
                    className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
                      activeTab === id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono-tabular text-slate-400 shrink-0">
                <span className="text-amber-400 font-semibold">
                  Season {state.franchiseSeasonNumber}/{MAX_FRANCHISE_SEASONS}
                </span>
                <span aria-hidden="true">·</span>
                <span>{state.seasonYear}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isNcaa
                    ? state.currentWeek <= 13
                      ? `Week ${state.currentWeek} · AP #${teamRanksMap[userTeam.id] ?? 'NR'}`
                      : state.currentWeek === 14
                        ? 'Conference Championship Week'
                        : state.currentWeek === 18
                          ? 'CFP National Championship'
                          : 'Bowl Season & 12-Team CFP'
                    : LEAGUE_PHASE_META[state.leaguePhase].calendarWindow}
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      {!activeGame && updateNotice && (
        <div className="border-b border-emerald-500/30 bg-emerald-950/50">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-200 font-medium">
              <RefreshCw className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{updateNotice}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {pausedGame &&
                (() => {
                  const gMatch =
                    state.schedule.find((g) => g.id === pausedGame.gameId && !g.played) ??
                    state.preseasonSchedule.find((g) => g.id === pausedGame.gameId && !g.played);
                  if (!gMatch) return null;
                  return (
                    <button
                      onClick={() => {
                        setUpdateNotice(null);
                        setActiveGameId(gMatch.id, true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Continue Game ({pausedGame.awayScore}–{pausedGame.homeScore})
                    </button>
                  );
                })()}
              <button
                onClick={() => setUpdateNotice(null)}
                className="px-2 py-1 rounded border border-white/15 text-slate-300 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT VIEWPORT */}
      <main
        className={
          activeGame
            ? 'flex-1 min-h-0 max-w-[1600px] w-full mx-auto px-3 sm:px-4 py-2 flex flex-col overflow-hidden'
            : 'flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-4'
        }
      >
        {activeGame ? (
          <LiveGameCanvas
            key={activeGame.id}
            game={activeGame}
            homeTeam={state.teams.find((t) => t.id === activeGame.homeTeamId)!}
            awayTeam={state.teams.find((t) => t.id === activeGame.awayTeamId)!}
            userTeamId={state.userTeamId}
            allPlayers={state.players}
            initialDifficulty={state.difficulty}
            leagueMode={leagueMode}
            teamRanks={teamRanksMap}
            weather={getMatchupWeather(
              state.teams.find((t) => t.id === activeGame.homeTeamId)!,
              activeGame.week,
              leagueMode
            )}
            weeklyGameplan={state.weeklyGameplan}
            savedState={pausedGame?.gameId === activeGame.id ? pausedGame : null}
            initialResumePrompt={resumePromptPending}
            updateNotice={updateNotice}
            onClearUpdateNotice={() => setUpdateNotice(null)}
            onSaveLiveState={handleSaveLiveState}
            onDiscardSavedState={handleDiscardSavedState}
            onDifficultyChange={(d) => setState((p) => ({ ...p, difficulty: d }))}
            onSetTeamStarterOverride={handleSetStarterOverride}
            onGameComplete={(res) =>
              applyGameResult(
                res.gameId,
                res.homeScore,
                res.awayScore,
                res.quarterScores,
                res.overtime,
                res.boxScore,
                res.mvpName,
                res.mvpLine
              )
            }
            onEnterLockerRoom={() => {
              setLockerRoomTabHint('AFTER_GAME');
              setActiveGameId(null);
              setAppMode('FRANCHISE');
              setActiveTab('LOCKER_ROOM');
            }}
            onExitGame={() => setActiveGameId(null)}
          />
        ) : appMode === 'INTRO' ? (
          <GameIntroView
            leagueMode={leagueMode}
            onToggleLeagueMode={handleToggleLeagueMode}
            userTeam={userTeam}
            totalTeamsCount={state.teams.length}
            seasonYear={state.seasonYear}
            franchiseSeasonNumber={state.franchiseSeasonNumber}
            onEnterFranchise={() => setAppMode('FRANCHISE')}
            onOpenTeamPicker={() => setShowTeamPicker(true)}
            onOpenCreateSchool={() => setShowCreateSchoolModal(true)}
            onOpenOperations={() => setAppMode('OPERATIONS')}
            onStartNewFranchise={() => {
              if (
                window.confirm(
                  isNcaa
                    ? 'Start a brand new 100-season NCAA FBS College Dynasty? Current NCAA progress will be reset.'
                    : 'Start a brand new 100-season NFL franchise dynasty? Current NFL progress will be reset.'
                )
              ) {
                handleExplicitResetFranchise(isNcaa ? 'ncaa_osu' : 'kc');
                setAppMode('FRANCHISE');
              }
            }}
          />
        ) : appMode === 'OPERATIONS' ? (
          <NflOperationsView
            key={`ops_${state.leagueMode}`}
            leagueMode={state.leagueMode}
            teams={state.teams}
            players={state.players}
            seasonYear={state.seasonYear}
            franchiseSeasonNumber={state.franchiseSeasonNumber}
            currentWeek={state.currentWeek}
            leaguePhase={state.leaguePhase}
            draftYear={state.draftYear}
            draftHostCity={state.draftHostCity}
            draftHostVenue={state.draftHostVenue}
            superBowlVenue={state.superBowlVenue}
            superBowlCity={state.superBowlCity}
            pendingExpansions={state.pendingExpansions}
            halftimeShow={state.halftimeShow}
            halftimeHistory={state.halftimeHistory}
            blacklist={state.nflBlacklist ?? DEFAULT_NFL_BLACKLIST}
            onUpdateHalftimeShow={(cfg) =>
              setState((prev) => (prev.leagueMode === 'NCAA' ? prev : { ...prev, halftimeShow: cfg }))
            }
            onUpdateDraftHost={(city, venue) =>
              setState((prev) => ({ ...prev, draftHostCity: city, draftHostVenue: venue }))
            }
            onUpdateSuperBowlSite={(venue, city) =>
              setState((prev) =>
                prev.leagueMode === 'NCAA' ? prev : { ...prev, superBowlVenue: venue, superBowlCity: city }
              )
            }
            onAddExpansionNow={handleAddExpansionNow}
            onScheduleExpansion={handleScheduleExpansion}
            onActivateScheduledNow={handleActivateScheduledNow}
            onCancelScheduled={handleCancelScheduled}
            onAddBlacklistEntry={handleAddBlacklistEntry}
            onRemoveBlacklistEntry={handleRemoveBlacklistEntry}
            onReturnToFranchise={() => setAppMode('FRANCHISE')}
          />
        ) : (
          <>
            <EspnTickerStrip
              wire={espnWire}
              leagueMode={leagueMode}
              isOnTrackerTab={activeTab === 'ESPN'}
              onRandomize={handleRandomizeEspnWire}
              onOpenFullTracker={() => setActiveTab('ESPN')}
            />
            {activeTab === 'GAMEDAY' && (
              <div className="space-y-4">
                {/* OFFSEASON STEPPER: NCAA ROLLOVER & SPRING CAMP vs NFL CONTINUOUS CALENDAR */}
                {isNcaa && state.leaguePhase === 'SPRING_PRACTICE' ? (
                  <div className="rounded-xl bg-[#131A26] border border-emerald-500/45 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-emerald-400">
                          {state.seasonYear} NCAA SPRING CAMP · ENROLLMENT GATE
                        </div>
                        <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                          Spring Practice &amp; Annual Spring Game
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          New recruits remain off the active roster until both Spring Practice and the Spring Game are complete (
                          {state.players.filter((p) => p.teamId === userTeam.id && p.recruitStatus === 'INCOMING_COMMIT').length} incoming commits awaiting activation).
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className={state.ncaaSpringPracticeDone ? 'text-emerald-400' : 'text-amber-300'}>
                          1. Spring Practice: {state.ncaaSpringPracticeDone ? 'Complete' : 'Pending'}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className={state.ncaaSpringGamePlayed ? 'text-emerald-400' : 'text-amber-300'}>
                          2. Spring Game: {state.ncaaSpringGamePlayed ? 'Complete' : 'Pending'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!state.ncaaSpringPracticeDone && (
                        <button
                          onClick={handleRunNcaaSpringPractice}
                          className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                        >
                          Run Spring Practice
                        </button>
                      )}
                      {!state.ncaaSpringGamePlayed && userNextGame && (
                        <>
                          <button
                            onClick={() => setActiveGameId(userNextGame.id, false)}
                            className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                          >
                            Play Spring Game
                          </button>
                          <button
                            onClick={handleSimNcaaSpringGame}
                            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                          >
                            Sim Spring Game
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setActiveTab('PRACTICE')}
                        className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs whitespace-nowrap"
                      >
                        Practice &amp; Film Hub
                      </button>
                      {state.ncaaSpringPracticeDone && state.ncaaSpringGamePlayed && (
                        <button
                          onClick={handleFinishNcaaSpringAndStartFall}
                          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                        >
                          Activate Spring Class &amp; Kick Off {state.seasonYear} Week 1 →
                        </button>
                      )}
                    </div>
                  </div>
                ) : isNcaa && state.leaguePhase !== 'REGULAR_SEASON' && state.leaguePhase !== 'PLAYOFFS' ? (
                  <div className="rounded-xl bg-[#131A26] border border-emerald-500/45 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-emerald-400">
                        {state.seasonYear} NCAA FBS OFFSEASON · TRANSFER PORTAL &amp; SIGNING DAY
                      </div>
                      <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                        National Champion Crowned — Enter {state.seasonYear + 1} Spring Camp
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Sign Transfer Portal stars, lock NIL deals, and recruit HS prospects (held off the active roster until Spring Practice &amp; Spring Game).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setActiveTab('TRADES')}
                        className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                      >
                        Transfer Portal
                      </button>
                      <button
                        onClick={() => setActiveTab('DRAFT')}
                        className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                      >
                        HS Recruiting
                      </button>
                      <button
                        onClick={() => setActiveTab('FREE_AGENCY')}
                        className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs whitespace-nowrap"
                      >
                        NIL Deals
                      </button>
                      <button
                        onClick={handleStartNextNcaaSeason}
                        className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                      >
                        Enter {state.seasonYear + 1} Spring Practice &amp; Game →
                      </button>
                    </div>
                  </div>
                ) : state.leaguePhase !== 'REGULAR_SEASON' && state.leaguePhase !== 'PLAYOFFS' && (
                  <div className="rounded-xl bg-[#131A26] border border-amber-500/45 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-amber-400">
                          {state.seasonYear} NFL CALENDAR · {LEAGUE_PHASE_META[state.leaguePhase].calendarWindow.toUpperCase()}
                          {state.leaguePhase === 'DRAFT_LATE_APRIL' ? ` · HOST: ${state.draftHostCity.toUpperCase()}` : ''}
                        </div>
                        <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                          {state.leaguePhase === 'PRESEASON'
                            ? state.preseasonWeek <= 3
                              ? `Exhibition Week ${state.preseasonWeek} of 4 (3 Games + Week 4 Bye)`
                              : 'Preseason Week 4 of 4 — League-Wide Bye Week'
                            : LEAGUE_PHASE_META[state.leaguePhase].label}
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {state.leaguePhase === 'PRESEASON' && state.preseasonWeek === 4
                            ? 'All 3 exhibition games are complete. Every NFL club is on a Week 4 Bye before Regular Season Week 1 kicks off next week.'
                            : LEAGUE_PHASE_META[state.leaguePhase].summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {state.franchiseSeasonNumber >= MAX_FRANCHISE_SEASONS &&
                        state.leaguePhase === 'OFFSEASON_POST_SB' ? (
                          <div className="px-4 py-2 rounded-lg bg-amber-500/15 border border-amber-400 text-amber-300 text-xs font-bold">
                            100-Season Franchise Complete! Inspect Hall of Fame or Reset to start a new dynasty.
                          </div>
                        ) : state.leaguePhase === 'OFFSEASON_POST_SB' ? (
                          <>
                            <button
                              onClick={() => setActiveTab('FREE_AGENCY')}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                            >
                              Open Free Agency
                            </button>
                            <button
                              onClick={() => {
                                setStandingsTabHint('AWARDS');
                                setActiveTab('STANDINGS');
                              }}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs whitespace-nowrap"
                            >
                              Season Awards
                            </button>
                            <button
                              onClick={() => {
                                setStandingsTabHint('PRO_BOWL');
                                setActiveTab('STANDINGS');
                              }}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                            >
                              Pro Bowl Honors
                            </button>
                            <button
                              onClick={handleAdvanceToMidMarchCombine}
                              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                            >
                              Advance to March Combine →
                            </button>
                          </>
                        ) : state.leaguePhase === 'COMBINE_MID_MARCH' ? (
                          <>
                            <button
                              onClick={() => setActiveTab('DRAFT')}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                            >
                              Open March Combine
                            </button>
                            <button
                              onClick={handleAdvanceToLateAprilDraft}
                              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                            >
                              Advance to April Draft ({state.draftHostCity.split(',')[0]}) →
                            </button>
                          </>
                        ) : state.leaguePhase === 'DRAFT_LATE_APRIL' || state.leaguePhase === 'FISCAL_YEAR_JUNE_1' ? (
                          <>
                            <button
                              onClick={() => setActiveTab('DRAFT')}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                            >
                              Open {state.draftHostCity.split(',')[0]} Draft Room
                            </button>
                            <button
                              onClick={handleEnterTrainingCamp}
                              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                            >
                              Open July Training Camp ({state.seasonYear + 1}) →
                            </button>
                          </>
                        ) : state.leaguePhase === 'TRAINING_CAMP_JULY' ? (
                          <>
                            <button
                              onClick={() => setActiveTab('PRACTICE')}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                            >
                              Run Camp Practice
                            </button>
                            <button
                              onClick={() => setActiveTab('ROSTER')}
                              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs whitespace-nowrap"
                            >
                              Set Depth Starters
                            </button>
                            <button
                              onClick={handleStartPreseason}
                              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                            >
                              Start 4-Week Exhibition Season →
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={handleAdvancePreseasonWeek}
                            className={`px-5 py-2.5 rounded-lg font-bold text-xs whitespace-nowrap ${
                              state.preseasonWeek === 4
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            }`}
                          >
                            {state.preseasonWeek < 3
                              ? `Sim Exhibition Week ${state.preseasonWeek} & Advance →`
                              : state.preseasonWeek === 3
                                ? 'Sim Exhibition Week 3 → Week 4 Bye'
                                : `Kick Off ${state.seasonYear} Regular Season Week 1 →`}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                      {(
                        [
                          ['OFFSEASON_POST_SB', '1. Feb · Free Agency Opens'],
                          ['COMBINE_MID_MARCH', '2. Mar · Scouting Combine'],
                          ['DRAFT_LATE_APRIL', `3. Apr · Draft (${state.draftHostCity.split(',')[0]})`],
                          ['TRAINING_CAMP_JULY', '4. Jul · Training Camp'],
                          ['PRESEASON', '5. Aug · 4-Wk Exhibition (3G + Bye)'],
                        ] as [LeaguePhase, string][]
                      ).map(([ph, title]) => (
                        <div
                          key={ph}
                          className={`rounded-lg px-3 py-2 border ${
                            state.leaguePhase === ph
                              ? 'bg-amber-500/15 border-amber-400 text-amber-300 font-semibold'
                              : 'bg-[#0B0F17] border-white/10 text-slate-400'
                          }`}
                        >
                          {title}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* HERO MATCHUP SPLIT */}
                <div className="relative grid grid-cols-1 lg:grid-cols-12 rounded-xl bg-[#0D131D] border border-white/15 overflow-hidden items-stretch shadow-2xl">
                  {/* Top team-color accent bar */}
                  <div
                    className="lg:col-span-12 h-1.5 w-full"
                    style={{
                      background: `linear-gradient(90deg, ${userTeam.primaryColor}, ${userTeam.secondaryColor}, ${opponentTeam?.primaryColor ?? userTeam.primaryColor})`,
                    }}
                  />
                  <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 relative z-10">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-amber-400 font-mono-tabular font-semibold uppercase tracking-wider">
                        <span>Season {state.franchiseSeasonNumber}/{MAX_FRANCHISE_SEASONS} · {state.seasonYear}–{state.seasonYear + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isNcaa
                            ? state.leaguePhase === 'REGULAR_SEASON' || state.leaguePhase === 'PLAYOFFS'
                              ? state.currentWeek <= 13
                                ? `Week ${state.currentWeek} of 13`
                                : state.currentWeek === 14
                                  ? 'Conference Championship Week'
                                  : state.currentWeek === 15
                                    ? 'CFP First Round & Bowls'
                                    : state.currentWeek === 16
                                      ? 'NY6 Bowls & CFP Quarterfinals'
                                      : state.currentWeek === 17
                                        ? 'CFP Semifinals'
                                        : `CFP National Championship ${state.seasonYear}`
                              : state.leaguePhase === 'SPRING_PRACTICE'
                                ? 'NCAA Spring Practice & Spring Game'
                                : 'NCAA Offseason · Portal & Recruiting'
                            : state.leaguePhase === 'REGULAR_SEASON' || state.leaguePhase === 'PLAYOFFS'
                              ? state.currentWeek <= 18
                                ? `Week ${state.currentWeek}`
                                : state.currentWeek === 19
                                  ? 'Wild Card Round'
                                  : state.currentWeek === 20
                                    ? 'Divisional Round'
                                    : state.currentWeek === 21
                                      ? 'Conference Championships'
                                      : `Super Bowl ${state.seasonYear}`
                              : state.leaguePhase === 'PRESEASON'
                                ? state.preseasonWeek <= 3
                                  ? `Exhibition Week ${state.preseasonWeek} of 4`
                                  : 'Exhibition Week 4 · League-Wide Bye'
                                : LEAGUE_PHASE_META[state.leaguePhase].label}
                        </span>
                        {state.ownerCareer.personalWealthB > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400">Net Wealth ${state.ownerCareer.personalWealthB.toFixed(2)}B</span>
                          </>
                        )}
                      </div>

                      <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-white mt-2 tracking-tight">
                        {isNcaa && teamRanksMap[userTeam.id] && teamRanksMap[userTeam.id] <= 25 ? (
                          <span className="text-amber-400 mr-2">#{teamRanksMap[userTeam.id]}</span>
                        ) : null}
                        {userTeam.city} {userTeam.name}
                      </h1>
                      <p className="text-sm text-slate-300 mt-1.5">
                        {userTeam.stadium.name} · {userTeam.state ? `${userTeam.state} · ` : ''}
                        {isNcaa
                          ? `${NCAA_CONFERENCES[userTeam.ncaaConference ?? 'IND']?.shortName ?? 'FBS'} · HC ${userTeam.coaches.hc.name}`
                          : `GM ${userTeam.coaches.gm?.name ?? 'TBD'} · HC ${userTeam.coaches.hc.name}`}
                        {userByeWeek ? ` · Bye: Week ${userByeWeek}` : ''} · Difficulty:{' '}
                        <span className="text-amber-400 font-semibold">
                          {getDifficultyLabel(state.difficulty, leagueMode)}
                        </span>
                      </p>
                    </div>

                    {/* Next Opponent Strip */}
                    {userNextGame && opponentTeam && oppRatings ? (
                      <div className="rounded-xl bg-[#080C12]/90 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div
                            className="w-12 h-12 rounded-lg flex items-center justify-center font-display font-extrabold text-base text-white border shrink-0 shadow-lg"
                            style={{ backgroundColor: userTeam.primaryColor, borderColor: userTeam.secondaryColor }}
                          >
                            {userTeam.abbr}
                          </div>
                          <div className="text-xs font-mono-tabular text-slate-500 font-bold">VS</div>
                          <div
                            className="w-12 h-12 rounded-lg flex items-center justify-center font-display font-extrabold text-base text-white border shrink-0 shadow-lg"
                            style={{ backgroundColor: opponentTeam.primaryColor, borderColor: opponentTeam.secondaryColor }}
                          >
                            {opponentTeam.abbr}
                          </div>
                          <div>
                            <div className="font-semibold text-white">
                              {userNextGame.bowlName
                                ? `${userNextGame.bowlName} · `
                                : userNextGame.isPreseason
                                  ? `${userNextGame.roundName} · `
                                  : isNcaa && userNextGame.lockedConferenceGame
                                    ? 'Locked Conference Game · '
                                    : ''}
                              {userNextGame.homeTeamId === userTeam.id ? 'Home vs' : 'Away at'}{' '}
                              {isNcaa && teamRanksMap[opponentTeam.id] && teamRanksMap[opponentTeam.id] <= 25
                                ? `#${teamRanksMap[opponentTeam.id]} `
                                : ''}
                              {opponentTeam.city} {opponentTeam.name}
                            </div>
                            <div className="text-xs text-slate-400 font-mono-tabular">
                              {userTeam.abbr} {userRatings.ovr} OVR
                              {leagueRankMap.get(userTeam.id)
                                ? ` (#${leagueRankMap.get(userTeam.id)!.offRank} OFF · #${leagueRankMap.get(userTeam.id)!.defRank} DEF)`
                                : ` (${userRatings.off} OFF / ${userRatings.def} DEF)`}{' '}
                              · {opponentTeam.abbr} {oppRatings.ovr} OVR
                              {leagueRankMap.get(opponentTeam.id)
                                ? ` (#${leagueRankMap.get(opponentTeam.id)!.offRank} OFF · #${leagueRankMap.get(opponentTeam.id)!.defRank} DEF)`
                                : ''}{' '}
                              · Forecast:{' '}
                              <span className="text-sky-300">
                                {
                                  getMatchupWeather(
                                    userNextGame.homeTeamId === userTeam.id ? userTeam : opponentTeam,
                                    userNextGame.week,
                                    leagueMode
                                  ).label
                                }
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => setActiveGameId(userNextGame.id, false)}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            {pausedGame?.gameId === userNextGame.id
                              ? `Continue Game (Q${pausedGame.quarter <= 4 ? pausedGame.quarter : 'OT'} · ${pausedGame.awayScore}–${pausedGame.homeScore})`
                              : state.leaguePhase === 'SPRING_PRACTICE'
                                ? 'Play Spring Game'
                                : userNextGame.isPreseason
                                  ? 'Play Preseason'
                                  : 'Play Game'}
                          </button>
                          {pausedGame?.gameId === userNextGame.id && (
                            <button
                              onClick={() => {
                                handleDiscardSavedState();
                                setActiveGameId(userNextGame.id, false);
                              }}
                              className="px-3 py-2.5 rounded-lg border border-white/15 hover:bg-white/5 text-slate-300 text-xs font-semibold whitespace-nowrap"
                            >
                              Restart Fresh
                            </button>
                          )}
                          <button
                            onClick={
                              state.leaguePhase === 'SPRING_PRACTICE'
                                ? handleSimNcaaSpringGame
                                : state.leaguePhase === 'PRESEASON'
                                  ? handleAdvancePreseasonWeek
                                  : handleAdvanceWeek
                            }
                            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold whitespace-nowrap"
                          >
                            {state.leaguePhase === 'SPRING_PRACTICE'
                              ? 'Sim Spring Game'
                              : state.leaguePhase === 'PRESEASON'
                                ? 'Sim Preseason'
                                : 'Sim Week'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#080C12]/90 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="font-semibold text-white">
                            {isNcaa
                              ? state.leaguePhase === 'SPRING_PRACTICE'
                                ? state.ncaaSpringPracticeDone && state.ncaaSpringGamePlayed
                                  ? `${state.seasonYear} Spring Camp Complete — Recruits Activated!`
                                  : `${state.seasonYear} Spring Practice Active — Complete Practice to Enroll Recruits`
                                : state.leaguePhase === 'OFFSEASON_POST_SB'
                                  ? `${state.seasonYear} College Season Complete — Offseason Active`
                                  : state.currentWeek <= 13
                                    ? 'Open Date / Bye Week — Recruiting, NIL & Film Prep'
                                    : 'Bowl / CFP Week Complete or Ready to Advance'
                              : state.leaguePhase === 'PRESEASON' && state.preseasonWeek === 4
                                ? 'Preseason Week 4 — League-Wide Bye Week for All Teams'
                                : state.leaguePhase !== 'REGULAR_SEASON' && state.leaguePhase !== 'PLAYOFFS'
                                  ? `${LEAGUE_PHASE_META[state.leaguePhase].label}`
                                  : state.currentWeek <= 18
                                    ? 'Bye Week — Rest & Roster Preparation'
                                    : 'Week Complete or Playoff Round Ready'}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {isNcaa
                              ? state.leaguePhase === 'SPRING_PRACTICE'
                                ? state.ncaaSpringPracticeDone && state.ncaaSpringGamePlayed
                                  ? 'Incoming high school commits are now enrolled on the active roster. Kick off Fall Week 1 whenever ready.'
                                  : 'Annual Spring Game finished — run Spring Practice above or in Practice & Film to activate new recruits onto the active roster.'
                                : state.leaguePhase === 'OFFSEASON_POST_SB'
                                  ? 'Manage Transfer Portal, NIL collective contracts, and HS recruiting above, then enter Spring Practice & Spring Game.'
                                  : 'Advance the week to resolve conference results, AP Top 25 rankings, Conference Championships, and 12-team CFP matchups.'
                              : state.leaguePhase === 'PRESEASON' && state.preseasonWeek === 4
                                ? 'All 3 exhibition games finished. Ready to kick off Week 1 of the Regular Season!'
                                : state.leaguePhase !== 'REGULAR_SEASON' && state.leaguePhase !== 'PLAYOFFS'
                                  ? 'Use the NFL Offseason Calendar above to advance phases, manage your roster, or run training.'
                                  : state.currentWeek <= 18
                                    ? 'Your club has a scheduled regular-season Bye Week. Run practice, review film, or advance the week.'
                                    : 'Advance the postseason round or check Standings & Playoffs for active matchups.'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isNcaa &&
                          state.leaguePhase === 'SPRING_PRACTICE' &&
                          state.ncaaSpringPracticeDone &&
                          state.ncaaSpringGamePlayed ? (
                            <button
                              onClick={handleFinishNcaaSpringAndStartFall}
                              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm whitespace-nowrap"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              Start Fall Season Week 1 →
                            </button>
                          ) : state.leaguePhase === 'PRESEASON' && state.preseasonWeek === 4 ? (
                            <button
                              onClick={handleAdvancePreseasonWeek}
                              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm whitespace-nowrap"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              Start Regular Season Week 1 →
                            </button>
                          ) : state.leaguePhase === 'REGULAR_SEASON' || state.leaguePhase === 'PLAYOFFS' ? (
                            <button
                              onClick={handleAdvanceWeek}
                              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold whitespace-nowrap"
                            >
                              Advance Week
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )}

                    {/* Difficulty & Quick Schedule Randomize Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-slate-400">Gameplay Preset:</span>
                        {(['ROOKIE', 'PRO', 'ALL_PRO', 'ALL_MADDEN'] as Difficulty[]).map((d) => (
                          <button
                            key={d}
                            onClick={() => setState((p) => ({ ...p, difficulty: d }))}
                            className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                              state.difficulty === d
                                ? d === 'ALL_MADDEN'
                                  ? 'bg-red-600/20 border-red-500 text-red-300'
                                  : 'bg-amber-500/20 border-amber-400 text-amber-300'
                                : 'bg-[#080C12] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {getDifficultyLabel(d, leagueMode)}
                          </button>
                        ))}
                        {state.difficulty !== 'ALL_PRO' && (
                          <button
                            type="button"
                            onClick={() => setState((p) => ({ ...p, difficulty: 'ALL_PRO' }))}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 text-sky-300 hover:text-white font-medium"
                          >
                            Reset Balanced
                          </button>
                        )}
                      </div>
                      {state.currentWeek === 1 && !state.schedule.some((g) => g.played && !g.isPlayoff) && (
                        <button
                          type="button"
                          onClick={handleRandomizeSchedule}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#080C12] hover:bg-white/5 border border-white/15 text-slate-200 font-medium"
                        >
                          <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                          {isNcaa ? 'Randomize OOC (Keep Conf Locked)' : 'Randomize Schedule'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right Stadium & Tunnel Visual Panel */}
                  <div className="lg:col-span-5 relative min-h-[280px] bg-slate-950">
                    <img
                      src={MADDEN27_HERO_IMAGE}
                      alt={`${userTeam.city} ${userTeam.name} Prime-Time Stadium Tunnel`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-80"
                    />
                    <div
                      className="absolute inset-0 flex flex-col justify-end p-6"
                      style={{
                        background: `linear-gradient(180deg, rgba(8,12,18,0.15) 0%, rgba(8,12,18,0.75) 60%, #0D131D 100%)`,
                      }}
                    >
                      <div className="text-xs font-mono-tabular text-amber-400 font-semibold uppercase tracking-wider">
                        {isNcaa
                          ? `${NCAA_CONFERENCES[userTeam.ncaaConference ?? 'IND']?.name ?? 'FBS'} · Prestige ${userTeam.prestige ?? 80}`
                          : `${userTeam.conference} ${userTeam.division} · ${userTeam.ownerName ?? 'Team Ownership'}`}
                      </div>
                      <div className="font-display font-extrabold text-3xl text-white mt-0.5">
                        {userTeam.stadium.name}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {userTeam.stadium.capacity.toLocaleString()} Capacity · {userTeam.stadium.roof} · Condition {userTeam.stadium.condition}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4-COLUMN KPI STRIP */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-xl bg-[#131A26] border border-white/10 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{isNcaa ? 'Overall & Conf Record' : 'Season Record'}</span>
                      <Trophy className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="font-display font-extrabold text-3xl text-white mt-2 tabular-nums">
                      {userTeam.wins}-{userTeam.losses}{userTeam.ties ? `-${userTeam.ties}` : ''}
                      {isNcaa && (
                        <span className="ml-2 text-base font-semibold text-amber-400">
                          ({userTeam.confWins ?? 0}-{userTeam.confLosses ?? 0} Conf)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {isNcaa ? `AP #${teamRanksMap[userTeam.id] ?? 'NR'} · ` : ''}
                      Team OVR {userRatings.ovr} · OFF #{leagueRankMap.get(userTeam.id)?.offRank ?? '—'} · DEF #{leagueRankMap.get(userTeam.id)?.defRank ?? '—'}
                    </div>
                  </div>

                  {isNcaa ? (
                    <div className="rounded-xl bg-[#131A26] border border-white/10 p-5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>NIL Collective &amp; 85 Cap</span>
                        <Users className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="font-display font-extrabold text-3xl mt-2 tabular-nums text-emerald-400">
                        ${Math.max(0, (userTeam.nilCollectivesBudgetM ?? 14) - (userTeam.nilSpentM ?? 0)).toFixed(2)}M
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        Scholarships: {userRosterCount} / {NCAA_SCHOLARSHIP_LIMIT} · Spent ${(userTeam.nilSpentM ?? 0).toFixed(2)}M
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#131A26] border border-white/10 p-5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>2026–27 Cap Space</span>
                        <Users className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className={`font-display font-extrabold text-3xl mt-2 tabular-nums ${userPayroll.capSpace < 5 ? 'text-red-400' : 'text-emerald-400'}`}>
                        ${userPayroll.capSpace.toFixed(1)}M
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        Used ${userPayroll.totalCapUsed.toFixed(1)}M / $301.2M
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-[#131A26] border border-white/10 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{isNcaa ? 'Athletic Dept Funds' : 'Owner Capital'}</span>
                      <Calendar className="w-4 h-4 text-sky-400" />
                    </div>
                    <div className="font-display font-extrabold text-3xl text-white mt-2 tabular-nums">
                      ${userTeam.ownerFunds.toFixed(0)}M
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Fan Interest {userTeam.fanInterest}% · ${userTeam.ticketPrice} Avg Ticket
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#131A26] border border-white/10 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{isNcaa ? 'NCAA Rules & Medical' : 'Health & Discipline'}</span>
                      <ShieldAlert className="w-4 h-4 text-red-400" />
                    </div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-white mt-2 tabular-nums">
                      {userMedicalSummary.injuredOut} Inj · {userMedicalSummary.onIR} IR · {userSuspendedCount} Susp
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mt-1">
                      <span>HC {userTeam.coaches.hc.name} ({userTeam.coaches.hc.ovr} OVR)</span>
                      {(userMedicalSummary.irEligible > 0 || userMedicalSummary.irReady > 0) && (
                        <button
                          onClick={() => setActiveTab('ROSTER')}
                          className="text-amber-400 hover:text-amber-300 font-semibold whitespace-nowrap"
                        >
                          {userMedicalSummary.irReady > 0
                            ? `${userMedicalSummary.irReady} IR Ready →`
                            : `${userMedicalSummary.irEligible} IR Eligible →`}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* MODE SPOTLIGHT: NFL POWER RANKINGS & STARS / NCAA HEISMAN WATCH & RIVALRIES */}
                {isNcaa ? (
                  (() => {
                    const heismanTop = computeHeismanWatch(
                      state.teams,
                      state.players,
                      state.ncaaPoll ?? []
                    ).slice(0, 3);
                    const rivalryMatches = resolveRivalryGames(state.teams, state.schedule);
                    const userRivalry =
                      rivalryMatches.find(
                        (r) =>
                          r.rivalry.teamAId === userTeam.id ||
                          r.rivalry.teamBId === userTeam.id
                      ) ?? rivalryMatches[0];
                    const rivWinnerAbbr = userRivalry?.winnerTeamId
                      ? state.teams.find((t) => t.id === userRivalry.winnerTeamId)?.abbr
                      : undefined;
                    return (
                      <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Trophy className="w-4 h-4 text-amber-400" />
                            <h2 className="font-display font-bold text-xl text-white">
                              Heisman Watch &amp; Rivalry Trophy Slate
                            </h2>
                          </div>
                          <div className="flex items-center gap-4 text-xs">
                            {state.weeklyGameplan && (
                              <button
                                onClick={() => setActiveTab('PRACTICE')}
                                className="text-sky-300 hover:text-sky-200 font-medium"
                              >
                                Gameplan: {state.weeklyGameplan.offEmphasis.replace(/_/g, ' ')} / {state.weeklyGameplan.defEmphasis.replace(/_/g, ' ')}
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setStandingsTabHint('HEISMAN_RIVALRIES');
                                setActiveTab('STANDINGS');
                              }}
                              className="text-amber-400 hover:text-amber-300 font-semibold"
                            >
                              Full Heisman Race &amp; 12 Rivalries →
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                          {heismanTop.map((cand) => (
                            <div
                              key={cand.player.id}
                              className="rounded-lg bg-[#0B0F17] border border-white/10 px-3.5 py-3 space-y-1"
                            >
                              <div className="text-[11px] font-mono-tabular font-bold text-amber-400">
                                #{cand.rank} Heisman · {cand.team.abbr}
                              </div>
                              <div className="font-semibold text-sm text-white truncate">
                                {cand.player.name} ({cand.player.position})
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono-tabular truncate">
                                {cand.statLine}
                              </div>
                            </div>
                          ))}
                          {userRivalry && (
                            <div className="rounded-lg bg-[#0B0F17] border border-amber-500/30 px-3.5 py-3 space-y-1">
                              <div className="text-[11px] font-mono-tabular font-bold text-amber-300">
                                {userRivalry.rivalry.trophyName}
                              </div>
                              <div className="font-semibold text-sm text-white truncate">
                                {userRivalry.rivalry.title} ({userRivalry.teamA.abbr} vs {userRivalry.teamB.abbr})
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono-tabular">
                                {userRivalry.scheduledGame
                                  ? userRivalry.scheduledGame.played
                                    ? `Final: ${rivWinnerAbbr ?? 'TBD'} Won`
                                    : `Scheduled Week ${userRivalry.scheduledGame.week}`
                                  : 'Check CFP & Rankings Schedule'}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  (() => {
                    const prList = computeNflPowerRankings(state.teams, state.players, state.schedule);
                    const userPr = prList.find((r) => r.team.id === userTeam.id);
                    const potw = computeNflPlayersOfWeek(state.teams, state.players);
                    return (
                      <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Trophy className="w-4 h-4 text-amber-400" />
                            <h2 className="font-display font-bold text-xl text-white">
                              NFL Power Index (#{userPr?.rank ?? '—'} {userTeam.abbr} · {userPr?.tierLabel ?? 'Playoff Mix'}) &amp; Weekly Stars
                            </h2>
                          </div>
                          <div className="flex items-center gap-4 text-xs">
                            {state.weeklyGameplan && (
                              <button
                                onClick={() => setActiveTab('PRACTICE')}
                                className="text-sky-300 hover:text-sky-200 font-medium"
                              >
                                Gameplan: {state.weeklyGameplan.offEmphasis.replace(/_/g, ' ')} / {state.weeklyGameplan.defEmphasis.replace(/_/g, ' ')}
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setStandingsTabHint('POWER_RANKINGS');
                                setActiveTab('STANDINGS');
                              }}
                              className="text-amber-400 hover:text-amber-300 font-semibold"
                            >
                              Full Top 32 &amp; Weekly Stars →
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {potw.map((p) => (
                            <div
                              key={`${p.conference}-${p.side}`}
                              className="rounded-lg bg-[#0B0F17] border border-white/10 px-3.5 py-2.5 space-y-1"
                            >
                              <div className="text-[11px] font-mono-tabular font-bold text-amber-400">
                                {p.conference} {p.side === 'OFFENSE' ? 'OPOTW' : 'DPOTW'} · {p.team.abbr}
                              </div>
                              <div className="font-semibold text-sm text-white truncate">
                                {p.player.name} ({p.player.position})
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono-tabular truncate">
                                {p.statLine}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()
                )}

                {/* SEASON-END AWARDS SPOTLIGHT */}
                {(() => {
                  const currentAwards = state.seasonAwards.find(
                    (r) => r.seasonYear === state.seasonYear
                  );
                  if (!currentAwards) return null;
                  return (
                    <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-amber-400" />
                          <h2 className="font-display font-bold text-xl text-white">
                            {currentAwards.seasonYear} {isNcaa ? 'Heisman & NCAA' : 'NFL'} Season-End Awards &amp; Rewards
                          </h2>
                        </div>
                        <button
                          onClick={() => {
                            setStandingsTabHint('AWARDS');
                            setActiveTab('STANDINGS');
                          }}
                          className="text-xs text-amber-400 hover:text-amber-300 font-semibold"
                        >
                          View All Awards &amp; Rewards →
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {currentAwards.awards.map((item) => (
                          <div
                            key={item.award}
                            className="rounded-lg bg-[#0B0F17] border border-white/10 px-3.5 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-tabular font-bold text-amber-400 uppercase tracking-wider">
                                {item.shortLabel} · {item.teamAbbr}
                              </div>
                              <div className="font-semibold text-sm text-white truncate">
                                {item.recipientName}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {item.roleOrPos} · {item.statSummary}
                              </div>
                            </div>
                            <div className="text-[10px] font-mono-tabular text-emerald-400 text-right shrink-0">
                              {item.rewardSummary.split('·')[0].trim()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* RECENT LEAGUE WIRE & HALFTIME SHOW PREVIEW */}
                <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-2xl text-white">
                      {isNcaa ? 'College Football Wire & Campus Buzz' : 'Recent Franchise & League Wire'}
                    </h2>
                    <div className="flex items-center gap-4 text-xs">
                      <button
                        onClick={() => {
                          setLockerRoomTabHint('COACH_MEETINGS');
                          setActiveTab('LOCKER_ROOM');
                        }}
                        className="text-slate-300 hover:text-amber-300 font-medium flex items-center gap-1"
                      >
                        <Users className="w-3.5 h-3.5 text-amber-400" />
                        Locker Room &amp; Coaches
                      </button>
                      {!isNcaa && (
                        <button
                          onClick={() => setAppMode('OPERATIONS')}
                          className="text-slate-300 hover:text-amber-300 font-medium flex items-center gap-1"
                        >
                          <Mic2 className="w-3.5 h-3.5 text-amber-400" />
                          Halftime: {state.halftimeShow.headliner}
                        </button>
                      )}
                      <button
                        onClick={() => setActiveTab('HOF')}
                        className="text-slate-300 hover:text-amber-300 font-medium flex items-center gap-1"
                      >
                        <Award className="w-3.5 h-3.5 text-amber-400" />
                        {isNcaa ? 'College HOF' : 'Hall of Fame'} ({state.retiredPlayers.filter((r) => r.isHallOfFamer).length})
                      </button>
                      <button
                        onClick={() => setActiveTab('STANDINGS')}
                        className="text-amber-400 hover:text-amber-300 font-semibold"
                      >
                        {isNcaa ? 'View Rankings & Bowls →' : 'View Standings & Playoffs →'}
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-white/5">
                    {state.news.slice(0, 5).map((n) => (
                      <div key={n.id} className="py-2.5 flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="text-xs font-mono-tabular text-amber-400 mr-2">W{n.week}</span>
                          <span className="text-sm font-medium text-white">{n.headline}</span>
                          <span className="text-xs text-slate-400 ml-2">{n.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ROSTER' && (
              isNcaa ? (
                <NcaaComplianceRosterView
                  key="ncaa_roster"
                  userTeam={userTeam}
                  teams={state.teams}
                  players={state.players}
                  recruits={state.ncaaRecruits ?? []}
                  initialSection="ROSTER"
                  officialVisitsLeft={Math.max(0, 3 - (state.officialVisitsCount ?? 0))}
                  onToggleRedshirt={handleToggleRedshirt}
                  onSetStarterOverride={handleSetStarterOverride}
                  onReleaseToPortal={handleReleaseToPortal}
                  onSignPortalPlayer={handleSignPortalPlayer}
                  onRecruitCommit={handleRecruitCommit}
                  onHostOfficialVisit={handleHostOfficialVisit}
                  onPitchRecruit={handlePitchRecruit}
                  onToggleCaptain={handleToggleTeamCaptain}
                  onPitchPlayerReturn={handlePitchPlayerReturn}
                />
              ) : (
                <RosterCapView
                  teams={state.teams}
                  players={state.players}
                  draftPicks={state.draftPicks}
                  userTeamId={state.userTeamId}
                  seasonYear={state.seasonYear}
                  currentWeek={state.currentWeek}
                  franchiseTagUsedYear={state.franchiseTagUsedYear}
                  onCutPlayer={handleCutPlayer}
                  onRestructurePlayer={handleRestructurePlayer}
                  onApplyFranchiseTag={handleApplyFranchiseTag}
                  onToggleCaptain={handleToggleTeamCaptain}
                  onToggleTradeBlock={handleToggleTradeBlock}
                  onElevatePracticeSquad={handleElevatePracticeSquad}
                  onExtendPlayer={handleExtendPlayer}
                  onShopPlayerTrade={handleExecuteTrade}
                  onSuspendPlayer={handleSuspendPlayer}
                  onAppealSuspension={handleAppealSuspension}
                  onSetStarterOverride={handleSetStarterOverride}
                  onMoveToIR={handleMoveToIR}
                  onActivateFromIR={handleActivateFromIR}
                />
              )
            )}

            {activeTab === 'TRADES' && (
              isNcaa ? (
                <NcaaComplianceRosterView
                  key="ncaa_portal"
                  userTeam={userTeam}
                  teams={state.teams}
                  players={state.players}
                  recruits={state.ncaaRecruits ?? []}
                  initialSection="PORTAL"
                  officialVisitsLeft={Math.max(0, 3 - (state.officialVisitsCount ?? 0))}
                  onToggleRedshirt={handleToggleRedshirt}
                  onSetStarterOverride={handleSetStarterOverride}
                  onReleaseToPortal={handleReleaseToPortal}
                  onSignPortalPlayer={handleSignPortalPlayer}
                  onRecruitCommit={handleRecruitCommit}
                  onHostOfficialVisit={handleHostOfficialVisit}
                  onPitchRecruit={handlePitchRecruit}
                />
              ) : (
                <TradeCenterView
                  teams={state.teams}
                  players={state.players}
                  draftPicks={state.draftPicks}
                  userTeam={userTeam}
                  upcomingDraftYear={state.draftYear}
                  onExecuteTrade={handleExecuteTrade}
                />
              )
            )}

            {activeTab === 'FREE_AGENCY' && (
              isNcaa ? (
                <NcaaNilDealsView
                  userTeam={userTeam}
                  players={state.players}
                  nilDeals={state.nilDeals ?? []}
                  currentWeek={state.currentWeek}
                  onSignNilDeal={handleSignNilDeal}
                  onBoostNilCollective={handleBoostNilCollective}
                />
              ) : (
                <FreeAgencyView
                  userTeam={userTeam}
                  players={state.players}
                  nflBlacklist={state.nflBlacklist ?? DEFAULT_NFL_BLACKLIST}
                  onSignFreeAgent={handleSignFreeAgent}
                />
              )
            )}

            {activeTab === 'DRAFT' && (
              isNcaa ? (
                <NcaaComplianceRosterView
                  key="ncaa_recruiting"
                  userTeam={userTeam}
                  teams={state.teams}
                  players={state.players}
                  recruits={state.ncaaRecruits ?? []}
                  initialSection="RECRUITING"
                  officialVisitsLeft={Math.max(0, 3 - (state.officialVisitsCount ?? 0))}
                  onToggleRedshirt={handleToggleRedshirt}
                  onSetStarterOverride={handleSetStarterOverride}
                  onReleaseToPortal={handleReleaseToPortal}
                  onSignPortalPlayer={handleSignPortalPlayer}
                  onRecruitCommit={handleRecruitCommit}
                  onHostOfficialVisit={handleHostOfficialVisit}
                  onPitchRecruit={handlePitchRecruit}
                />
              ) : (
                <CombineDraftView
                  teams={state.teams}
                  players={state.players}
                  userTeam={userTeam}
                  draftYear={state.draftYear}
                  draftHostCity={state.draftHostCity}
                  draftHostVenue={state.draftHostVenue}
                  prospects={state.prospects}
                  draftPicks={state.draftPicks}
                  scoutingPoints={state.scoutingPoints}
                  combineCompleted={state.combineCompleted}
                  draftActive={state.draftActive}
                  draftCursor={state.draftCursor}
                  onRunCombine={handleRunCombine}
                  onScoutProspect={handleScoutProspect}
                  onToggleWatchlist={handleToggleWatchlist}
                  onStartDraft={handleStartDraft}
                  onUserDraftPlayer={handleUserDraftPlayer}
                  onSimNextPick={handleSimNextPick}
                  onSimToUserPick={(orderedPicks) => simMultipleCpuPicks(orderedPicks, true)}
                  onSimAllDraft={(orderedPicks) => simMultipleCpuPicks(orderedPicks, false)}
                  onFinalizeDraft={handleFinalizeDraft}
                />
              )
            )}

            {activeTab === 'OWNER' && (
              <OwnerModeView
                key={`owner_${state.leagueMode}_${userTeam.id}`}
                leagueMode={state.leagueMode}
                team={userTeam}
                players={state.players}
                championshipsWon={state.champions.filter((c) => c.winnerTeamId === userTeam.id).length}
                ownerCareer={state.ownerCareer}
                onUpdatePricing={handleUpdatePricing}
                onFireCoach={handleFireCoach}
                onHireCoach={handleHireCoach}
                onUpgradeStadiumModule={handleUpgradeStadiumModule}
                onBuildNewStadium={handleBuildNewStadium}
                onRelocateTeam={handleRelocateTeam}
                onSellFranchise={handleSellFranchise}
              />
            )}

            {activeTab === 'RECORDS' && (
              <RecordsView
                teams={state.teams}
                players={state.players}
                retiredPlayers={state.retiredPlayers}
                currentSeasonYear={state.seasonYear}
                seasonAwards={state.seasonAwards}
              />
            )}

            {activeTab === 'HOF' && (
              <HallOfFameView
                retiredPlayers={state.retiredPlayers}
                currentSeasonYear={state.seasonYear}
                onElectToHallOfFame={handleElectToHallOfFame}
              />
            )}

            {activeTab === 'LOCKER_ROOM' && (
              <LockerRoomView
                key={`lr_${lockerRoomTabHint}`}
                leagueMode={state.leagueMode}
                leaguePhase={state.leaguePhase}
                userTeam={userTeam}
                teams={state.teams}
                players={state.players}
                schedule={state.schedule}
                preseasonSchedule={state.preseasonSchedule}
                currentWeek={state.currentWeek}
                seasonYear={state.seasonYear}
                userNextGame={userNextGame}
                completedActions={state.lockerRoomActionsDone ?? {}}
                initialSubTab={lockerRoomTabHint}
                onExecuteDirective={(payload: LockerRoomDirectivePayload) => {
                  setState((prev) => {
                    const prevDone = prev.lockerRoomActionsDone ?? {};
                    const activeRoleSlotKey = `dir_active_${payload.scopeKey}_${payload.role}`;
                    const roleBoostKey = `dir_boosted_${payload.scopeKey}_${payload.role}`;
                    const emergencyFixKey =
                      payload.effectType === 'DEFENSE_IMPROVE' && payload.gameId
                        ? `dir_def_fix_${payload.gameId}`
                        : null;

                    const isAlreadyActive = prevDone[activeRoleSlotKey] === payload.actionKey;
                    const shouldApplyWeeklyBoost =
                      payload.effectType === 'DEFENSE_IMPROVE'
                        ? Boolean(emergencyFixKey && !prevDone[emergencyFixKey])
                        : !prevDone[roleBoostKey];

                    if (isAlreadyActive && !shouldApplyWeeklyBoost) return prev;

                    const nextActions: Record<string, string> = {
                      ...prevDone,
                      [activeRoleSlotKey]: payload.actionKey,
                      [payload.actionKey]: payload.title,
                      ...(payload.effectType === 'DEFENSE_IMPROVE' && emergencyFixKey
                        ? { [emergencyFixKey]: payload.title }
                        : { [roleBoostKey]: payload.actionKey }),
                    };

                    let nextPlayers = prev.players;
                    let nextTeams = prev.teams;
                    let nextScoutingPoints = prev.scoutingPoints;
                    let nextGameplan = prev.weeklyGameplan;

                    if (shouldApplyWeeklyBoost) {
                      if (payload.effectType === 'DEFENSE_IMPROVE') {
                        const topDefIds = new Set(
                          prev.players
                            .filter(
                              (p) =>
                                p.teamId === prev.userTeamId &&
                                !isPlayerUnavailable(p) &&
                                ['DL', 'LB', 'CB', 'S'].includes(p.position)
                            )
                            .sort((a, b) => b.ovr - a.ovr)
                            .slice(0, 5)
                            .map((p) => p.id)
                        );
                        nextPlayers = prev.players.map((p) => {
                          if (!topDefIds.has(p.id)) return p;
                          return {
                            ...p,
                            ovr: Math.min(99, p.ovr + 2),
                            awr: Math.min(99, p.awr + 2),
                            tkl: p.tkl ? Math.min(99, p.tkl + 2) : 80,
                            spd: Math.min(99, p.spd + 1),
                          };
                        });
                        nextTeams = prev.teams.map((tm) => {
                          if (tm.id !== prev.userTeamId) return tm;
                          return {
                            ...tm,
                            coaches: {
                              ...tm.coaches,
                              dc: {
                                ...tm.coaches.dc,
                                ovr: Math.min(99, tm.coaches.dc.ovr + 1),
                              },
                            },
                          };
                        });
                        nextGameplan = {
                          offEmphasis: prev.weeklyGameplan?.offEmphasis ?? 'BALANCED',
                          defEmphasis: 'NO_FLY_ZONE',
                          installedWeek: prev.currentWeek,
                        };
                      } else {
                        let boostedCount = 0;
                        nextPlayers = prev.players.map((p) => {
                          if (
                            p.teamId !== prev.userTeamId ||
                            isPlayerUnavailable(p) ||
                            boostedCount >= 3
                          ) {
                            return p;
                          }
                          if (payload.effectType === 'MORALE_AWR' && p.ovr >= 78) {
                            boostedCount++;
                            return { ...p, awr: Math.min(99, p.awr + 1) };
                          }
                          if (
                            payload.effectType === 'OFFENSE_SKILL' &&
                            ['QB', 'WR', 'TE', 'RB'].includes(p.position)
                          ) {
                            boostedCount++;
                            return {
                              ...p,
                              awr: Math.min(99, p.awr + 1),
                              cth: p.cth ? Math.min(99, p.cth + 1) : p.cth,
                              tha: p.tha ? Math.min(99, p.tha + 1) : p.tha,
                            };
                          }
                          if (
                            payload.effectType === 'DEFENSE_STOP' &&
                            ['DL', 'LB', 'CB', 'S'].includes(p.position)
                          ) {
                            boostedCount++;
                            return {
                              ...p,
                              awr: Math.min(99, p.awr + 1),
                              tkl: p.tkl ? Math.min(99, p.tkl + 1) : p.tkl,
                            };
                          }
                          if (
                            payload.effectType === 'SPECIAL_TEAMS' &&
                            ['K', 'P', 'WR', 'CB'].includes(p.position)
                          ) {
                            boostedCount++;
                            return { ...p, awr: Math.min(99, p.awr + 2) };
                          }
                          return p;
                        });
                        nextTeams = prev.teams.map((tm) => {
                          if (tm.id !== prev.userTeamId) return tm;
                          if (payload.effectType === 'MORALE_AWR') {
                            return { ...tm, fanInterest: Math.min(100, tm.fanInterest + 2) };
                          }
                          if (payload.effectType === 'CAP_SCOUT') {
                            return { ...tm, ownerFunds: Number((tm.ownerFunds + 3).toFixed(1)) };
                          }
                          return tm;
                        });
                        if (payload.effectType === 'CAP_SCOUT') {
                          nextScoutingPoints = prev.scoutingPoints + 2;
                        }
                      }
                    }

                    return {
                      ...prev,
                      teams: nextTeams,
                      players: nextPlayers,
                      scoutingPoints: nextScoutingPoints,
                      weeklyGameplan: nextGameplan,
                      lockerRoomActionsDone: nextActions,
                      news: [
                        {
                          id: `news_lr_${Date.now()}`,
                          week: prev.currentWeek,
                          category: 'GAME' as const,
                          headline:
                            payload.effectType === 'DEFENSE_IMPROVE'
                              ? `Defensive Overhaul: ${payload.title}`
                              : `Coach Discussion Choice: ${payload.title}`,
                          detail: payload.summary,
                          teamId: prev.userTeamId,
                        },
                        ...prev.news,
                      ].slice(0, 60),
                    };
                  });
                }}
                onDeliverPostGameSpeech={(payload: PostGameSpeechPayload) => {
                  setState((prev) => {
                    const prevDone = prev.lockerRoomActionsDone ?? {};
                    if (prevDone[payload.actionKey] === payload.stanceTitle) return prev;
                    const fanBoostKey = `postgame_fan_${payload.gameId}`;
                    const shouldApplyFanDelta = !prevDone[fanBoostKey];
                    const nextActions: Record<string, string> = {
                      ...prevDone,
                      [payload.actionKey]: payload.stanceTitle,
                      [fanBoostKey]: '1',
                    };
                    const nextTeams = shouldApplyFanDelta
                      ? prev.teams.map((tm) =>
                          tm.id === prev.userTeamId
                            ? { ...tm, fanInterest: Math.min(100, tm.fanInterest + payload.fanDelta) }
                            : tm
                        )
                      : prev.teams;
                    return {
                      ...prev,
                      teams: nextTeams,
                      lockerRoomActionsDone: nextActions,
                      news: [
                        {
                          id: `news_post_${Date.now()}`,
                          week: prev.currentWeek,
                          category: 'GAME' as const,
                          headline: `After-Game Locker Room: ${payload.stanceTitle}`,
                          detail: payload.quote,
                          teamId: prev.userTeamId,
                        },
                        ...prev.news,
                      ].slice(0, 60),
                    };
                  });
                }}
                onGoToGameDay={() => setActiveTab('GAMEDAY')}
              />
            )}

            {activeTab === 'PRACTICE' && (
              <PracticeHubView
                leagueMode={state.leagueMode}
                leaguePhase={state.leaguePhase}
                userTeam={userTeam}
                userNextGame={userNextGame}
                injuredCount={userMedicalSummary.injuredOut}
                irCount={userMedicalSummary.onIR}
                incomingCommits={
                  isNcaa
                    ? state.players
                        .filter((p) => p.teamId === userTeam.id && p.recruitStatus === 'INCOMING_COMMIT')
                        .sort((a, b) => b.ovr - a.ovr)
                    : []
                }
                ncaaSpringPracticeDone={Boolean(state.ncaaSpringPracticeDone)}
                ncaaSpringGamePlayed={Boolean(state.ncaaSpringGamePlayed)}
                springGame={
                  isNcaa && state.leaguePhase === 'SPRING_PRACTICE'
                    ? state.preseasonSchedule.find(
                        (g) => !g.played && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
                      ) ?? null
                    : null
                }
                onPlaySpringGame={() => {
                  const sg = state.preseasonSchedule.find(
                    (g) => !g.played && (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
                  );
                  if (sg) setActiveGameId(sg.id, false);
                }}
                onSimSpringGame={handleSimNcaaSpringGame}
                onStartFallSeason={handleFinishNcaaSpringAndStartFall}
                weeklyGameplan={state.weeklyGameplan}
                onSelectGameplan={handleSelectGameplan}
                onCompletePractice={(type: PracticeType, summary: string) => {
                  const riskMap: Record<PracticeType, number> = {
                    LIGHT_NO_PADS: 0.005,
                    LIGHT_WITH_PADS: 0.012,
                    TOUGH_NO_PADS: 0.028,
                    TOUGH_WITH_PADS: 0.05,
                    WALKTHROUGH: 0,
                    FILM_REVIEW: 0,
                  };
                  const risk = riskMap[type] ?? 0;
                  let injuryAlert: string | null = null;
                  let practiceRoll: ReturnType<typeof rollMatchupInjury> | null = null;
                  if (risk > 0 && Math.random() < risk) {
                    practiceRoll = rollMatchupInjury({
                      players: state.players,
                      teams: state.teams,
                      homeTeamId: userTeam.id,
                      week: state.currentWeek,
                      userTeamId: userTeam.id,
                      autoCpuIR: false,
                    });
                    if (practiceRoll.injuredPlayer) {
                      const ip = practiceRoll.injuredPlayer;
                      injuryAlert = `Practice Injury: ${ip.position} ${ip.name} suffered ${ip.injuryType} (${ip.injurySeverity}, out ${ip.injuryWeeks}w).${
                        (ip.injuryWeeks ?? 0) >= 4 ? ' Eligible for Injured Reserve (IR) in Roster & Cap.' : ''
                      }`;
                    }
                  }

                  setState((prev) => {
                    const isSpringPrac = prev.leagueMode === 'NCAA' && prev.leaguePhase === 'SPRING_PRACTICE';
                    const enrollOnComplete = isSpringPrac && Boolean(prev.ncaaSpringGamePlayed);

                    let nextPlayers = practiceRoll?.injuredPlayer
                      ? prev.players.map((p) =>
                          p.id === practiceRoll!.injuredPlayer!.id ? practiceRoll!.injuredPlayer! : p
                        )
                      : prev.players;

                    if (enrollOnComplete) {
                      nextPlayers = nextPlayers.map((p) =>
                        p.recruitStatus === 'INCOMING_COMMIT'
                          ? { ...p, recruitStatus: 'ENROLLED', transferPortalStatus: 'ROSTERED' }
                          : p
                      );
                    }

                    const practiceNews: NewsItem = {
                      id: `news_prac_${Date.now()}`,
                      week: prev.currentWeek,
                      category: 'GAME',
                      headline: isSpringPrac
                        ? enrollOnComplete
                          ? `${userTeam.abbr} Spring Practice & Spring Game Complete — Incoming Class Enrolled!`
                          : `${userTeam.abbr} Complete Spring Practice (${type.replace(/_/g, ' ')})`
                        : `${userTeam.abbr} Complete ${type.replace(/_/g, ' ')} Session`,
                      detail: isSpringPrac && enrollOnComplete
                        ? `All incoming high school commits are now active on the 85-man Fall roster.`
                        : summary,
                      teamId: prev.userTeamId,
                    };
                    const appended = practiceRoll?.news
                      ? [practiceRoll.news, practiceNews]
                      : [practiceNews];
                    return {
                      ...prev,
                      players: nextPlayers,
                      ncaaSpringPracticeDone: isSpringPrac ? true : prev.ncaaSpringPracticeDone,
                      news: [...appended, ...prev.news].slice(0, 60),
                    };
                  });

                  return injuryAlert;
                }}
              />
            )}

            {activeTab === 'STATS' && (
              <GameStatsView
                teams={state.teams}
                players={state.players}
                schedule={state.schedule}
                userTeamId={state.userTeamId}
                currentWeek={state.currentWeek}
                seasonYear={state.seasonYear}
                onGoToGameDay={() => setActiveTab('GAMEDAY')}
                onAdvanceWeek={handleAdvanceWeek}
              />
            )}

            {activeTab === 'STANDINGS' && (
              isNcaa ? (
                <NcaaRankingsBowlsView
                  key={`ncaa_rank_${standingsTabHint}`}
                  teams={state.teams}
                  players={state.players}
                  userTeamId={state.userTeamId}
                  seasonYear={state.seasonYear}
                  currentWeek={state.currentWeek}
                  schedule={state.schedule}
                  rankings={state.ncaaPoll ?? []}
                  champions={state.champions}
                  allAmericaBySeason={state.proBowlBySeason}
                  seasonAwards={state.seasonAwards}
                  initialTab={
                    standingsTabHint === 'AWARDS'
                      ? 'AWARDS'
                      : standingsTabHint === 'HEISMAN_RIVALRIES'
                        ? 'HEISMAN_RIVALRIES'
                        : 'CFP_BOWLS'
                  }
                  pausedGame={pausedGame}
                  onPlayGame={(g) => setActiveGameId(g.id, false)}
                  onSimGame={handleSimSingleGame}
                  onAdvanceWeek={handleAdvanceWeek}
                  onRandomizeOocSchedule={handleRandomizeSchedule}
                  onStartNextNcaaSeason={handleStartNextNcaaSeason}
                  onHostCollegeGameday={handleHostCollegeGameday}
                  onHostWhiteoutNight={handleHostWhiteoutNight}
                />
              ) : (
                <LeaguePlayoffsView
                  teams={state.teams}
                  players={state.players}
                  userTeamId={state.userTeamId}
                  seasonYear={state.seasonYear}
                  currentWeek={state.currentWeek}
                  schedule={state.schedule}
                  news={state.news}
                  champions={state.champions}
                  proBowlBySeason={state.proBowlBySeason}
                  seasonAwards={state.seasonAwards}
                  superBowlVenue={state.superBowlVenue}
                  superBowlCity={state.superBowlCity}
                  initialTab={
                    standingsTabHint === 'HEISMAN_RIVALRIES' ? 'PLAYOFFS' : standingsTabHint
                  }
                  pausedGame={pausedGame}
                  onPlayGame={(g) => setActiveGameId(g.id, false)}
                  onSimGame={handleSimSingleGame}
                  onAdvanceWeek={handleAdvanceWeek}
                  onStartNewSeason={() => {
                    setState((prev) =>
                      prev.leaguePhase === 'PLAYOFFS' || prev.leaguePhase === 'REGULAR_SEASON'
                        ? { ...prev, leaguePhase: 'OFFSEASON_POST_SB' }
                        : prev
                    );
                    setActiveTab('GAMEDAY');
                  }}
                  onToggleProBowlPlayer={handleToggleProBowlPlayer}
                  onRandomizeSchedule={handleRandomizeSchedule}
                />
              )
            )}

            {activeTab === 'ESPN' && (
              <EspnTrackerView
                wire={espnWire}
                leagueMode={leagueMode}
                seasonYear={state.seasonYear}
                currentWeek={state.currentWeek}
                onRandomize={handleRandomizeEspnWire}
              />
            )}
          </>
        )}
      </main>

      {/* POST-SALE 3-OPTION WORKFLOW / RETIREMENT LEGACY MODAL */}
      <PostSaleWorkflowModal
        ownerCareer={state.ownerCareer}
        teams={state.teams}
        players={state.players}
        champions={state.champions}
        seasonYear={state.seasonYear}
        currentWeek={state.currentWeek}
        onBuyExpansionTeam={handlePostSaleBuyExpansion}
        onJoinOwnershipGroup={handlePostSaleJoinOwnership}
        onRetireFromLeague={handlePostSaleRetire}
        onUnretireToChoice={() =>
          setState((prev) => ({
            ...prev,
            ownerCareer: { ...prev.ownerCareer, status: 'POST_SALE_CHOICE' },
          }))
        }
        onStartFreshDynasty={() => {
          clearPausedGame();
          setState(createFreshFranchise('kc'));
          setActiveGameId(null);
          setAppMode('FRANCHISE');
          setActiveTab('GAMEDAY');
        }}
      />

      {/* CREATE-A-TEAM MODAL (FROM TEAM PICKER) */}
      {showCreateTeamModal && !isNcaa && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-5xl w-full my-auto">
            <CreateTeamBuilder
              existingTeams={state.teams}
              pendingExpansions={state.pendingExpansions}
              seasonYear={state.seasonYear}
              currentWeek={state.currentWeek}
              mode="QUICK_CREATE"
              submitLabel="Create Custom Franchise & Take Control"
              onCreateTeam={({ spec }) => {
                handleAddExpansionNow(spec, true);
                setShowCreateTeamModal(false);
                setShowTeamPicker(false);
                setAppMode('FRANCHISE');
                setActiveTab('GAMEDAY');
              }}
              onCancel={() => setShowCreateTeamModal(false)}
            />
          </div>
        </div>
      )}

      {/* NCAA CREATE-A-SCHOOL STUDIO MODAL */}
      {showCreateSchoolModal && isNcaa && (
        <CreateNcaaSchoolModal
          existingTeams={state.teams}
          seasonYear={state.seasonYear}
          onCreateSchool={(spec) => {
            handleCreateNcaaSchool(spec);
            setShowCreateSchoolModal(false);
            setShowTeamPicker(false);
            setAppMode('FRANCHISE');
            setActiveTab('GAMEDAY');
          }}
          onCancel={() => setShowCreateSchoolModal(false)}
        />
      )}

      {/* FRANCHISE / PROGRAM PICKER MODAL */}
      {showTeamPicker && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-5xl w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-white">
                  {isNcaa
                    ? `Select Your ${state.seasonYear} NCAA FBS Program (${state.teams.length} Schools)`
                    : `Select Your ${state.seasonYear} NFL Franchise (${state.teams.length} Teams)`}
                </h2>
                <p className="text-xs text-slate-400">
                  {isNcaa
                    ? 'Switch active college program across all 11 conferences + Independents, or create a custom FBS school.'
                    : 'Switch active club, create a custom team with city/state/colors, sync 2026–27 rosters, or open NFL Operations.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isNcaa && (
                  <button
                    onClick={() => {
                      setShowTeamPicker(false);
                      setShowCreateSchoolModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Create-A-School
                  </button>
                )}
                {!isNcaa && (
                  <button
                    onClick={() => {
                      setShowTeamPicker(false);
                      setShowCreateTeamModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Create-A-Team
                  </button>
                )}
                {!isNcaa && (
                  <button
                    onClick={() => {
                      handleSync2026Rosters();
                      setShowTeamPicker(false);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Sync 2026–27 Rosters
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowTeamPicker(false);
                    setShowWin11Installer(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B0F17] hover:bg-white/5 border border-white/15 text-slate-200 text-xs font-semibold"
                >
                  <Monitor className="w-3.5 h-3.5 text-amber-400" />
                  Win 11 Installer
                </button>
                <button
                  onClick={() => {
                    setShowTeamPicker(false);
                    setActiveGameId(null);
                    setAppMode('OPERATIONS');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0F17] hover:bg-white/5 border border-white/15 text-amber-300 text-xs font-semibold"
                >
                  {isNcaa ? 'League Operations' : 'NFL Operations'}
                </button>
                <button
                  onClick={() => {
                    handleExplicitResetFranchise(state.userTeamId);
                    setShowTeamPicker(false);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isNcaa ? 'Reset Dynasty' : 'Reset Franchise'}
                </button>
                <button
                  onClick={() => setShowTeamPicker(false)}
                  className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>

            {isNcaa && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={teamPickerSearch}
                  onChange={(e) => setTeamPickerSearch(e.target.value)}
                  placeholder="Search 134 FBS programs by school name, nickname, state, or abbr..."
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    onClick={() => setTeamPickerConf('ALL')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                      teamPickerConf === 'ALL'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B0F17] text-slate-300 border border-white/10 hover:text-white'
                    }`}
                  >
                    All 134 FBS
                  </button>
                  {(Object.keys(NCAA_CONFERENCES) as NcaaConferenceId[]).map((cId) => (
                    <button
                      key={cId}
                      onClick={() => setTeamPickerConf(cId)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                        teamPickerConf === cId
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0B0F17] text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {NCAA_CONFERENCES[cId].shortName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 overflow-y-auto pr-1">
              {state.teams
                .filter((t) => {
                  if (!isNcaa) return true;
                  if (teamPickerConf !== 'ALL' && (t.ncaaConference ?? 'IND') !== teamPickerConf) {
                    return false;
                  }
                  const q = teamPickerSearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${t.city} ${t.name} ${t.abbr} ${t.state ?? ''}`.toLowerCase().includes(q);
                })
                .map((t) => {
                  const rat = getTeamRatings(t, state.players);
                  const selected = t.id === state.userTeamId;
                  const apRank = isNcaa ? teamRanksMap[t.id] : undefined;
                  return (
                    <button
                      key={t.id}
                      onClick={() => {
                        setState((prev) => ({ ...prev, userTeamId: t.id }));
                        setActiveGameId(null);
                        setShowTeamPicker(false);
                      }}
                      className={`text-left rounded-lg p-3 border transition-colors ${
                        selected
                          ? 'bg-[#1D283A] border-amber-400'
                          : 'bg-[#0B0F17] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="px-2 py-0.5 rounded font-display font-bold text-xs text-white"
                          style={{ backgroundColor: t.primaryColor }}
                        >
                          {t.abbr}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-amber-400">
                          {apRank && apRank <= 25 ? `#${apRank} · ` : ''}
                          {rat.ovr} OVR
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-white mt-2 truncate">
                        {t.city} {t.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {isNcaa
                          ? `${NCAA_CONFERENCES[t.ncaaConference ?? 'IND']?.shortName ?? 'FBS'} · ${t.state ?? ''} · ${t.wins}-${t.losses}`
                          : `${t.state ? `${t.state} · ` : ''}${t.conference} ${t.division} · ${t.wins}-${t.losses}`}
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* GAME SETTINGS MODAL (WINDOW MODE / FULL SCREEN & DIFFICULTY) */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display font-bold text-xl text-white">Game Settings</h2>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              {/* Display Mode */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Display Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setFullscreenMode(false)}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                      !isFullscreen
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Window Mode
                  </button>
                  <button
                    onClick={() => setFullscreenMode(true)}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                      isFullscreen
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    Full Screen Mode
                  </button>
                </div>
              </div>

              {/* Gameplay Difficulty */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Gameplay Difficulty</label>
                  <button
                    type="button"
                    onClick={() => setState((p) => ({ ...p, difficulty: 'ALL_PRO' }))}
                    className="text-[11px] font-semibold text-sky-300 hover:text-white"
                  >
                    Reset to Balanced
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['ROOKIE', 'PRO', 'ALL_PRO', 'ALL_MADDEN'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setState((p) => ({ ...p, difficulty: d }))}
                      className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors ${
                        state.difficulty === d
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {getDifficultyLabel(d, leagueMode)}
                    </button>
                  ))}
                </div>
              </div>
              {/* Update & Save Protection */}
              <div className="space-y-2 rounded-lg bg-[#0B0F17] border border-white/10 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300 uppercase tracking-wider">
                    Updates &amp; Week Save Lock
                  </span>
                  <span className="font-mono-tabular text-emerald-400 font-semibold">
                    Week {state.currentWeek} · {state.seasonYear}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Updates pause active games in place without rolling back weeks, then let you continue right from the snap.
                </p>
                <button
                  onClick={() => {
                    handleApplyUpdateWithoutRollback();
                    setShowSettingsModal(false);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {activeGameId
                    ? isNcaa
                      ? 'Stop Game, Apply Update & Continue'
                      : 'Stop Game, Sync Rosters & Continue'
                    : isNcaa
                      ? 'Apply Dynasty Update (Keep Week)'
                      : 'Sync 2026–27 Rosters & Update (Keep Week)'}
                </button>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4 flex justify-end">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Save &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}

      <Windows11InstallerModal
        isOpen={showWin11Installer}
        onClose={() => setShowWin11Installer(false)}
        isInstallable={pwa.isInstallable}
        isInstalled={pwa.isInstalled}
        isDesktopApp={pwa.isDesktopApp}
        isIOS={pwa.isIOS}
        onTriggerBrowserInstall={pwa.install}
      />

      {!pwa.isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-lg">
          Offline Mode — Cached game assets active
        </div>
      )}
    </div>
  );
}
