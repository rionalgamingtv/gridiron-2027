import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Monitor, Play, RefreshCw, ShieldAlert, Trophy, Users } from 'lucide-react';
import { CombineDraftView } from './components/CombineDraftView';
import { ExpansionHubView } from './components/ExpansionHubView';
import { FreeAgencyView } from './components/FreeAgencyView';
import { GameStatsView } from './components/GameStatsView';
import { LeaguePlayoffsView } from './components/LeaguePlayoffsView';
import { LiveGameCanvas } from './components/LiveGameCanvas';
import { OwnerModeView } from './components/OwnerModeView';
import { PracticeHubView, PracticeType } from './components/PracticeHubView';
import { RosterCapView } from './components/RosterCapView';
import { TradeCenterView } from './components/TradeCenterView';
import { Windows11InstallerModal } from './components/Windows11InstallerModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  INITIAL_FREE_AGENTS,
  STADIUM_IMAGES,
  createInitialTeamsAndPlayers,
} from './data/nfl2026Teams';
import {
  ChampionRecord,
  Coach,
  CoachRole,
  Difficulty,
  DraftPick,
  DraftProspect,
  GameResultPayload,
  NewsItem,
  PendingExpansion,
  Player,
  Position,
  RelocationCity,
  SavedLiveGameState,
  ScheduledGame,
  StadiumStyle,
  SuspensionReason,
  Team,
} from './types/nfl';
import {
  appendGamesForExpansionMidSeason,
  buildExpansionTeamAndRoster,
  buildRookieFromProspect,
  calculateTeamPayroll,
  ensureDraftPicks,
  generateDraftClass,
  generateNextPlayoffRound,
  generateSeasonSchedule,
  generateWildCardGames,
  getTeamRatings,
  pickBestProspectForCpu,
  processWeeklySuspensions,
  simulateCpuGame,
} from './utils/franchiseEngine';

type NavTab = 'GAMEDAY' | 'PRACTICE' | 'STATS' | 'ROSTER' | 'TRADES' | 'FREE_AGENCY' | 'DRAFT' | 'OWNER' | 'EXPANSION' | 'LEAGUE';

interface FranchiseSaveState {
  seasonYear: number;
  currentWeek: number;
  userTeamId: string;
  difficulty: Difficulty;
  teams: Team[];
  players: Player[];
  schedule: ScheduledGame[];
  news: NewsItem[];
  champions: ChampionRecord[];
  pendingExpansions: PendingExpansion[];
  pausedGame?: SavedLiveGameState | null;
  activeGameId?: string | null;
  draftYear: number;
  draftPicks: DraftPick[];
  prospects: DraftProspect[];
  scoutingPoints: number;
  combineCompleted: boolean;
  draftActive: boolean;
  draftCursor: number;
}

const STORAGE_KEY = 'gridiron_franchise_27_v1';
const PAUSED_GAME_STORAGE_KEY = 'gridiron_paused_game_v1';

function createFreshFranchise(selectedTeamId = 'kc'): FranchiseSaveState {
  const { teams, players } = createInitialTeamsAndPlayers();
  const allPlayers = [...players, ...INITIAL_FREE_AGENTS];
  const schedule = generateSeasonSchedule(teams);
  const draftYear = 2027;

  return {
    seasonYear: 2026,
    currentWeek: 1,
    userTeamId: selectedTeamId,
    difficulty: 'ALL_MADDEN',
    teams,
    players: allPlayers,
    schedule,
    news: [
      {
        id: 'news_init_1',
        week: 1,
        category: 'GAME',
        headline: '2026–2027 NFL Season Kickoff & $301.2M Salary Cap Active',
        detail:
          'All 32 franchises are locked in with 2026–2027 rosters. Owner Mode, Trades, Combine & Draft, Free Agency, and All-Madden Visual Gameplay are ready.',
      },
    ],
    champions: [],
    pendingExpansions: [],
    pausedGame: null,
    activeGameId: null,
    draftYear,
    draftPicks: ensureDraftPicks(teams, [], draftYear),
    prospects: generateDraftClass(draftYear, Math.max(260, teams.length * 7 + 36)),
    scoutingPoints: 15,
    combineCompleted: false,
    draftActive: false,
    draftCursor: 0,
  };
}

export default function App() {
  const [state, setState] = useState<FranchiseSaveState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FranchiseSaveState;
        if (parsed && parsed.teams?.length >= 32 && parsed.players?.length > 400) {
          const dYear = parsed.draftYear ?? parsed.seasonYear + 1;
          const neededProspects = Math.max(260, parsed.teams.length * 7 + 36);
          return {
            ...parsed,
            pendingExpansions: parsed.pendingExpansions ?? [],
            pausedGame: parsed.pausedGame ?? null,
            activeGameId: parsed.activeGameId ?? null,
            draftYear: dYear,
            draftPicks: ensureDraftPicks(parsed.teams, parsed.draftPicks ?? [], dYear),
            prospects:
              parsed.prospects &&
              (parsed.draftActive || parsed.prospects.length >= parsed.teams.length * 7)
                ? parsed.prospects
                : generateDraftClass(dYear, neededProspects),
            scoutingPoints: parsed.scoutingPoints ?? 15,
            combineCompleted: parsed.combineCompleted ?? false,
            draftActive: parsed.draftActive ?? false,
            draftCursor: parsed.draftCursor ?? 0,
          };
        }
      }
    } catch {
      // Fallback to fresh state
    }
    return createFreshFranchise('buf');
  });

  const [pausedGame, setPausedGame] = useState<SavedLiveGameState | null>(() => {
    try {
      const rawPaused = localStorage.getItem(PAUSED_GAME_STORAGE_KEY);
      if (rawPaused) return JSON.parse(rawPaused) as SavedLiveGameState;
    } catch {
      // Ignore parse errors
    }
    return state.pausedGame ?? null;
  });
  const pausedGameRef = useRef<SavedLiveGameState | null>(pausedGame);
  pausedGameRef.current = pausedGame;

  const [activeTab, setActiveTab] = useState<NavTab>('GAMEDAY');
  const [activeGameId, setActiveGameIdState] = useState<string | null>(() => state.activeGameId ?? null);
  const [resumePromptPending, setResumePromptPending] = useState<boolean>(() =>
    Boolean(state.activeGameId && pausedGame?.gameId === state.activeGameId)
  );
  const [showTeamPicker, setShowTeamPicker] = useState(false);
  const [showWin11Installer, setShowWin11Installer] = useState(false);
  const pwa = usePWAInstall();

  const clearPausedGame = useCallback(() => {
    pausedGameRef.current = null;
    setPausedGame(null);
    try {
      localStorage.removeItem(PAUSED_GAME_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setActiveGameId = useCallback((id: string | null, showResume = false) => {
    setActiveGameIdState(id);
    setResumePromptPending(showResume);
    if (id === null) {
      setPausedGame(pausedGameRef.current);
    }
    setState((prev) => (prev.activeGameId === id ? prev : { ...prev, activeGameId: id }));
  }, []);

  const latestStateRef = useRef<FranchiseSaveState>(state);
  latestStateRef.current = state;
  const saveDirtyRef = useRef<boolean>(false);

  const flushFranchiseSave = useCallback(() => {
    if (!saveDirtyRef.current) return;
    saveDirtyRef.current = false;
    try {
      const { pausedGame: _legacyPaused, ...coreState } = latestStateRef.current;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...coreState, pausedGame: null }));
    } catch {
      // Ignore quota issues
    }
  }, []);

  useEffect(() => {
    saveDirtyRef.current = true;
    const id = window.setTimeout(() => {
      flushFranchiseSave();
    }, 450);
    return () => window.clearTimeout(id);
  }, [state, flushFranchiseSave]);

  useEffect(() => {
    const handleFlush = () => flushFranchiseSave();
    window.addEventListener('beforeunload', handleFlush);
    window.addEventListener('pagehide', handleFlush);
    return () => {
      flushFranchiseSave();
      window.removeEventListener('beforeunload', handleFlush);
      window.removeEventListener('pagehide', handleFlush);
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

  const userNextGame = useMemo(() => {
    return state.schedule.find(
      (g) =>
        g.week === state.currentWeek &&
        !g.played &&
        (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
    );
  }, [state.schedule, state.currentWeek, userTeam.id]);

  const activeGame = useMemo(
    () => (activeGameId ? state.schedule.find((g) => g.id === activeGameId) ?? null : null),
    [activeGameId, state.schedule]
  );

  const userSuspendedCount = useMemo(
    () => state.players.filter((p) => p.teamId === userTeam.id && p.suspensionWeeks > 0).length,
    [state.players, userTeam.id]
  );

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
        const game = prev.schedule.find((g) => g.id === gameId);
        if (!game || game.played) return prev;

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

        // Update standings only during Regular Season (weeks 1-18)
        const updatedTeams = prev.teams.map((t) => {
          let updated = { ...t };
          if (!game.isPlayoff && (t.id === game.homeTeamId || t.id === game.awayTeamId)) {
            const isHome = t.id === game.homeTeamId;
            const myPts = isHome ? homeScore : awayScore;
            const oppPts = isHome ? awayScore : homeScore;
            updated = {
              ...updated,
              wins: updated.wins + (myPts > oppPts ? 1 : 0),
              losses: updated.losses + (myPts < oppPts ? 1 : 0),
              ties: updated.ties + (myPts === oppPts ? 1 : 0),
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
              },
            };
          });
        }

        // Check if Super Bowl LXI just finished!
        let nextChampions = prev.champions;
        let nextNews = prev.news;
        if (game.week === 22) {
          const winnerId = homeScore >= awayScore ? game.homeTeamId : game.awayTeamId;
          const loserId = winnerId === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
          const winTeam = updatedTeams.find((t) => t.id === winnerId)!;
          nextChampions = [
            {
              seasonYear: prev.seasonYear,
              winnerTeamId: winnerId,
              loserTeamId: loserId,
              winnerScore: Math.max(homeScore, awayScore),
              loserScore: Math.min(homeScore, awayScore),
              mvpName: mvpName ?? 'Championship MVP',
              mvpStats: mvpLine ?? 'Super Bowl LXI',
            },
            ...prev.champions,
          ];
          nextNews = ([
            {
              id: `news_sb_${prev.seasonYear}`,
              week: 22,
              category: 'PLAYOFFS',
              headline: `${winTeam.city} ${winTeam.name} Win Super Bowl LXI!`,
              detail: `Final Score: ${Math.max(homeScore, awayScore)}–${Math.min(homeScore, awayScore)}. MVP: ${mvpName ?? 'Team Captain'}.`,
              teamId: winnerId,
            } satisfies NewsItem,
            ...prev.news,
          ] as NewsItem[]).slice(0, 60);
        }

        return {
          ...prev,
          teams: updatedTeams,
          players: updatedPlayers,
          schedule: updatedSchedule,
          champions: nextChampions,
          news: nextNews,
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
    pausedGameRef.current = snapshot;
    try {
      localStorage.setItem(PAUSED_GAME_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota issues
    }
  }, []);

  const handleDiscardSavedState = useCallback(() => {
    clearPausedGame();
  }, [clearPausedGame]);

  // Sim single scheduled game
  const handleSimSingleGame = (game: ScheduledGame) => {
    if (game.played) return;
    const sim = simulateCpuGame(game, state.teams, state.players, state.difficulty);
    setState((prev) => ({ ...prev, players: sim.updatedPlayers }));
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

  // Advance Current Week (sims all remaining games in currentWeek, runs weekly suspensions, generates playoffs!)
  const handleAdvanceWeek = () => {
    setState((prev) => {
      let curTeams = [...prev.teams];
      let curPlayers = [...prev.players];
      let curSchedule = [...prev.schedule];
      let curNews = [...prev.news];
      let curChamps = [...prev.champions];

      const weekGames = curSchedule.filter((g) => g.week === prev.currentWeek && !g.played);
      for (const g of weekGames) {
        const sim = simulateCpuGame(g, curTeams, curPlayers, prev.difficulty);
        curPlayers = sim.updatedPlayers;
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

        if (!g.isPlayoff) {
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
              pf: t.pf + myPts,
              pa: t.pa + oppPts,
              ownerFunds: isHome
                ? Number((t.ownerFunds + 6.5).toFixed(1))
                : t.ownerFunds,
            };
          });
        } else if (g.week === 22) {
          const winnerId = sim.homeScore >= sim.awayScore ? g.homeTeamId : g.awayTeamId;
          const loserId = winnerId === g.homeTeamId ? g.awayTeamId : g.homeTeamId;
          const winT = curTeams.find((t) => t.id === winnerId)!;
          const qb = curPlayers.find((p) => p.teamId === winnerId && p.position === 'QB');
          curChamps = [
            {
              seasonYear: prev.seasonYear,
              winnerTeamId: winnerId,
              loserTeamId: loserId,
              winnerScore: Math.max(sim.homeScore, sim.awayScore),
              loserScore: Math.min(sim.homeScore, sim.awayScore),
              mvpName: qb?.name ?? winT.name,
              mvpStats: 'Super Bowl LXI Champion',
            },
            ...curChamps,
          ];
          curNews = [
            {
              id: `news_sb_sim_${prev.seasonYear}`,
              week: 22,
              category: 'PLAYOFFS',
              headline: `${winT.city} ${winT.name} Capture Super Bowl LXI!`,
              detail: `Defeated opponent ${Math.max(sim.homeScore, sim.awayScore)}–${Math.min(sim.homeScore, sim.awayScore)}.`,
              teamId: winnerId,
            },
            ...curNews,
          ];
        }
      }

      // Weekly Suspension & Drug/Conduct Processing
      const susp = processWeeklySuspensions(prev.currentWeek, curPlayers, curTeams);
      curPlayers = susp.players;
      curNews = [...susp.news, ...curNews].slice(0, 60);

      // Advance week & generate playoff rounds if ready
      let nextWeek = prev.currentWeek;
      if (prev.currentWeek < 22) {
        nextWeek = prev.currentWeek + 1;
        if (nextWeek === 19 && !curSchedule.some((g) => g.week === 19)) {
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
        } else if (nextWeek >= 20 && nextWeek <= 22 && !curSchedule.some((g) => g.week === nextWeek)) {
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
        teams: curTeams,
        players: curPlayers,
        schedule: curSchedule,
        news: curNews.slice(0, 60),
        champions: curChamps,
        pausedGame: null,
      };
    });
  };

  // Start Next Season after Super Bowl (and debut any scheduled Expansion Teams!)
  const handleStartNewSeason = () => {
    clearPausedGame();
    setState((prev) => {
      const nextYear = prev.seasonYear + 1;
      const resetTeams = prev.teams.map((t) => ({
        ...t,
        wins: 0,
        losses: 0,
        ties: 0,
        pf: 0,
        pa: 0,
        deadMoney: 6.0,
        ownerFunds: Number((t.ownerFunds + 35).toFixed(1)),
      }));
      const agedPlayers = prev.players.map((p) => ({
        ...p,
        age: p.age + 1,
        yearsLeft: Math.max(1, p.yearsLeft - 1),
        suspensionWeeks: 0,
        suspensionReason: undefined,
        stats: {
          gamesPlayed: 0,
          passYards: 0,
          passTD: 0,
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
        },
      }));

      // Check for Expansion Teams scheduled to join in nextYear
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
          detail: `Assigned to ${built.team.conference} ${built.team.division}. Expansion Draft roster loaded and full ${nextYear} schedule generated.`,
          teamId: built.team.id,
        });
      });

      const finalTeams = [...resetTeams, ...addedTeams];
      const finalPlayers = [...agedPlayers, ...addedPlayers];

      return {
        ...prev,
        seasonYear: nextYear,
        currentWeek: 1,
        teams: finalTeams,
        players: finalPlayers,
        pendingExpansions: remainingPending,
        pausedGame: null,
        activeGameId: null,
        draftPicks: ensureDraftPicks(finalTeams, prev.draftPicks, prev.draftYear),
        prospects:
          !prev.draftActive && prev.prospects.length < finalTeams.length * 7 + 20
            ? generateDraftClass(prev.draftYear, Math.max(260, finalTeams.length * 7 + 36))
            : prev.prospects,
        schedule: generateSeasonSchedule(finalTeams),
        news: ([
          ...expansionNews,
          {
            id: `news_newseason_${nextYear}`,
            week: 1,
            category: 'GAME',
            headline: `${nextYear} NFL Season Underway (${finalTeams.length} Teams)!`,
            detail: 'Fresh 18-week schedule generated. Salary caps and rosters carried over.',
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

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

  const handleSignFreeAgent = (playerId: string, salary: number, years: number) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target) return prev;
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
      const key = role === 'HC' ? 'hc' : role === 'OC' ? 'oc' : 'dc';
      const oldCoach = t.coaches[key];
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
      };
      return {
        ...prev,
        teams: prev.teams.map((tm) =>
          tm.id === prev.userTeamId
            ? {
                ...tm,
                ownerFunds: Number((tm.ownerFunds - buyout).toFixed(1)),
                coaches: { ...tm.coaches, [key]: interim },
              }
            : tm
        ),
        news: ([
          {
            id: `news_fire_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `${t.city} ${t.name} Fire ${role} ${oldCoach.name}`,
            detail: `Owner paid $${buyout}M buyout and opened the ${role} coaching search.`,
            teamId: t.id,
          } satisfies NewsItem,
          ...prev.news,
        ] as NewsItem[]).slice(0, 60),
      };
    });
  };

  const handleHireCoach = (coach: Coach) => {
    setState((prev) => {
      const key = coach.role === 'HC' ? 'hc' : coach.role === 'OC' ? 'oc' : 'dc';
      const t = prev.teams.find((tm) => tm.id === prev.userTeamId)!;
      return {
        ...prev,
        teams: prev.teams.map((tm) =>
          tm.id === prev.userTeamId ? { ...tm, coaches: { ...tm.coaches, [key]: coach } } : tm
        ),
        news: ([
          {
            id: `news_hire_${Date.now()}`,
            week: prev.currentWeek,
            category: 'OWNER',
            headline: `${t.city} ${t.name} Hire ${coach.name} as ${coach.role}`,
            detail: `${coach.ovr} OVR (${coach.scheme}) signed for $${coach.salary.toFixed(1)}M/yr.`,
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

  // Expansion Team Handlers
  const handleAddExpansionNow = (spec: PendingExpansion, takeControl: boolean) => {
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

  const handleScheduleExpansion = (spec: PendingExpansion) => {
    setState((prev) => ({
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
    }));
  };

  const handleActivateScheduledNow = (pendingId: string, takeControl: boolean) => {
    const found = state.pendingExpansions.find((p) => p.id === pendingId);
    if (!found) return;
    setState((prev) => ({
      ...prev,
      pendingExpansions: prev.pendingExpansions.filter((p) => p.id !== pendingId),
    }));
    handleAddExpansionNow(found, takeControl);
  };

  const handleCancelScheduled = (pendingId: string) => {
    setState((prev) => ({
      ...prev,
      pendingExpansions: prev.pendingExpansions.filter((p) => p.id !== pendingId),
    }));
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

      const rookie = buildRookieFromProspect(target, draftingTeam.id, orderedPick.round);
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
      const rookie = buildRookieFromProspect(chosen, draftingTeam.id, orderedPick.round);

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

        const rookie = buildRookieFromProspect(chosen, draftingTeam.id, pk.round);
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
    setState((prev) => {
      const nextDraftYr = prev.draftYear + 1;
      const nextPicks = ensureDraftPicks(
        prev.teams,
        prev.draftPicks.filter((pk) => pk.year >= nextDraftYr),
        nextDraftYr
      );
      return {
        ...prev,
        draftYear: nextDraftYr,
        draftPicks: nextPicks,
        prospects: generateDraftClass(nextDraftYr, Math.max(260, prev.teams.length * 7 + 36)),
        scoutingPoints: 15,
        combineCompleted: false,
        draftActive: false,
        draftCursor: 0,
        news: ([
          {
            id: `news_draft_done_${prev.draftYear}`,
            week: prev.currentWeek,
            category: 'DRAFT',
            headline: `${prev.draftYear} NFL Draft Class Signed — ${nextDraftYr} Prospects Now Scouting`,
            detail: `All drafted rookies are active on franchise rosters. 15 new Private Workouts unlocked for the ${nextDraftYr} Combine.`,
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

  // Quick Exhibition matchup if user is on Bye or eliminated in playoffs
  const launchExhibition = () => {
    const opp = state.teams.find((t) => t.id !== userTeam.id) ?? state.teams[0];
    const exhId = `exh_${Date.now()}`;
    const exhGame: ScheduledGame = {
      id: exhId,
      week: state.currentWeek,
      homeTeamId: userTeam.id,
      awayTeamId: opp.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
      roundName: 'Exhibition Kickoff',
    };
    setState((prev) => ({ ...prev, schedule: [...prev.schedule, exhGame] }));
    setActiveGameId(exhId);
  };

  return (
    <div
      className={
        activeGame
          ? 'h-dvh overflow-hidden bg-[#0B0F17] text-slate-100 flex flex-col'
          : 'min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col'
      }
    >
      {/* TOP BAR CONTRACT: 3 ZONES (Wordmark — Nav Links — 1 Primary Action) */}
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
              setActiveTab('GAMEDAY');
            }}
            className="font-display font-extrabold text-xl tracking-wide text-white whitespace-nowrap shrink-0 hover:text-amber-400 transition-colors"
          >
            GRIDIRON FRANCHISE 27
          </button>

          {/* Zone 2: Concise Single-line Nav Links */}
          <nav className="hidden lg:flex items-center gap-4 text-xs xl:text-sm font-medium">
            {(
              [
                ['GAMEDAY', 'Game Day'],
                ['PRACTICE', 'Practice & Film'],
                ['STATS', 'Game Stats'],
                ['ROSTER', 'Roster & Cap'],
                ['TRADES', 'Trades'],
                ['FREE_AGENCY', 'Free Agency'],
                ['DRAFT', 'Combine & Draft'],
                ['OWNER', 'Owner Hub'],
                ['EXPANSION', 'Expansion'],
                ['LEAGUE', 'Playoffs'],
              ] as [NavTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setActiveGameId(null);
                  setActiveTab(id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === id && !activeGameId
                    ? 'border-amber-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Continue Paused Game (when applicable) + Switch Team */}
          <div className="shrink-0 flex items-center gap-2">
            {!activeGame && pausedGame && (() => {
              const pg = pausedGame;
              const gMatch = state.schedule.find((g) => g.id === pg.gameId && !g.played);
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
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-amber-500/40 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0 transition-colors"
              >
                <Monitor className="w-3.5 h-3.5" />
                Win 11 Installer
              </button>
            )}
            <button
              onClick={() => setShowTeamPicker(true)}
              className="px-3.5 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1C2636] border border-white/15 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
            >
              {userTeam.abbr} · Switch Team
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Nav Strip */}
        <div className="lg:hidden flex items-center gap-2 overflow-x-auto px-4 pb-2 text-xs">
          {(
            [
              ['GAMEDAY', 'Game Day'],
              ['PRACTICE', 'Practice'],
              ['STATS', 'Stats'],
              ['ROSTER', 'Roster'],
              ['TRADES', 'Trades'],
              ['FREE_AGENCY', 'Free Agency'],
              ['DRAFT', 'Combine & Draft'],
              ['OWNER', 'Owner'],
              ['EXPANSION', 'Expansion'],
              ['LEAGUE', 'Playoffs'],
            ] as [NavTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setActiveGameId(null);
                setActiveTab(id);
              }}
              className={`px-3 py-1 rounded-md whitespace-nowrap ${
                activeTab === id && !activeGameId ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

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
            savedState={pausedGame?.gameId === activeGame.id ? pausedGame : null}
            initialResumePrompt={resumePromptPending}
            onSaveLiveState={handleSaveLiveState}
            onDiscardSavedState={handleDiscardSavedState}
            onDifficultyChange={(d) => setState((p) => ({ ...p, difficulty: d }))}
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
            onExitGame={() => setActiveGameId(null)}
          />
        ) : (
          <>
            {activeTab === 'GAMEDAY' && (
              <div className="space-y-4">
                {/* HERO MATCHUP SPLIT */}
                <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl bg-[#131A26] border border-white/10 overflow-hidden items-stretch">
                  <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                        <span>{state.seasonYear}–{state.seasonYear + 1} NFL Season</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {state.currentWeek <= 18
                            ? `Week ${state.currentWeek}`
                            : state.currentWeek === 19
                              ? 'Wild Card Round'
                              : state.currentWeek === 20
                                ? 'Divisional Round'
                                : state.currentWeek === 21
                                  ? 'Conference Championships'
                                  : 'Super Bowl LXI'}
                        </span>
                      </div>

                      <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-white mt-2 tracking-tight">
                        {userTeam.city} {userTeam.name}
                      </h1>
                      <p className="text-sm text-slate-400 mt-1.5">
                        {userTeam.stadium.name} · HC {userTeam.coaches.hc.name} · Difficulty:{' '}
                        <span className="text-amber-400 font-semibold">
                          {state.difficulty === 'ALL_MADDEN'
                            ? 'All-Madden'
                            : state.difficulty === 'ALL_PRO'
                              ? 'All-Pro'
                              : state.difficulty === 'PRO'
                                ? 'Pro'
                                : 'Rookie'}
                        </span>
                      </p>
                    </div>

                    {/* Next Opponent Strip */}
                    {userNextGame && opponentTeam && oppRatings ? (
                      <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div
                            className="w-12 h-12 rounded-lg flex items-center justify-center font-display font-extrabold text-base text-white border border-white/15 shrink-0"
                            style={{ backgroundColor: userTeam.primaryColor }}
                          >
                            {userTeam.abbr}
                          </div>
                          <div className="text-xs font-mono-tabular text-slate-500">VS</div>
                          <div
                            className="w-12 h-12 rounded-lg flex items-center justify-center font-display font-extrabold text-base text-white border border-white/15 shrink-0"
                            style={{ backgroundColor: opponentTeam.primaryColor }}
                          >
                            {opponentTeam.abbr}
                          </div>
                          <div>
                            <div className="font-semibold text-white">
                              {userNextGame.homeTeamId === userTeam.id ? 'Home vs' : 'Away at'}{' '}
                              {opponentTeam.city} {opponentTeam.name}
                            </div>
                            <div className="text-xs text-slate-400 font-mono-tabular">
                              {userTeam.abbr} {userRatings.ovr} OVR ({userRatings.off} OFF / {userRatings.def} DEF) ·{' '}
                              {opponentTeam.abbr} {oppRatings.ovr} OVR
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
                            onClick={handleAdvanceWeek}
                            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold whitespace-nowrap"
                          >
                            Sim Week
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="font-semibold text-white">
                            {state.currentWeek <= 18
                              ? 'Bye Week — Rest & Roster Preparation'
                              : 'Week Complete or Playoff Round Ready'}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Advance the league week or jump into an exhibition game right now.
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={launchExhibition}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            Play Exhibition
                          </button>
                          <button
                            onClick={handleAdvanceWeek}
                            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold"
                          >
                            Advance Week
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Difficulty Quick Selector */}
                    <div className="flex flex-wrap items-center gap-3 text-xs">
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
                              : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {d === 'ALL_MADDEN' ? 'All-Madden' : d === 'ALL_PRO' ? 'All-Pro' : d === 'PRO' ? 'Pro' : 'Rookie'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Right Stadium Visual Panel */}
                  <div className="lg:col-span-5 relative min-h-[260px] bg-slate-900">
                    <img
                      src={userTeam.stadium.imageUrl}
                      alt={userTeam.stadium.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-black/35 to-transparent flex flex-col justify-end p-6">
                      <div className="text-xs text-amber-400 font-semibold">{userTeam.conference} {userTeam.division}</div>
                      <div className="font-display font-bold text-2xl text-white">{userTeam.stadium.name}</div>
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
                      <span>Season Record</span>
                      <Trophy className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="font-display font-extrabold text-3xl text-white mt-2 tabular-nums">
                      {userTeam.wins}-{userTeam.losses}{userTeam.ties ? `-${userTeam.ties}` : ''}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Team OVR {userRatings.ovr} · PF {userTeam.pf} / PA {userTeam.pa}
                    </div>
                  </div>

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

                  <div className="rounded-xl bg-[#131A26] border border-white/10 p-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Owner Capital</span>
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
                      <span>Roster Discipline</span>
                      <ShieldAlert className="w-4 h-4 text-red-400" />
                    </div>
                    <div className="font-display font-extrabold text-3xl text-white mt-2 tabular-nums">
                      {userSuspendedCount} Suspended
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      HC {userTeam.coaches.hc.name} ({userTeam.coaches.hc.ovr} OVR)
                    </div>
                  </div>
                </div>

                {/* RECENT LEAGUE WIRE PREVIEW */}
                <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-2xl text-white">Recent Franchise &amp; League Wire</h2>
                    <button
                      onClick={() => setActiveTab('LEAGUE')}
                      className="text-xs text-amber-400 hover:text-amber-300 font-semibold"
                    >
                      View Full Schedule &amp; Playoffs →
                    </button>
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
              <RosterCapView
                teams={state.teams}
                players={state.players}
                userTeamId={state.userTeamId}
                onCutPlayer={handleCutPlayer}
                onRestructurePlayer={handleRestructurePlayer}
                onSuspendPlayer={handleSuspendPlayer}
                onAppealSuspension={handleAppealSuspension}
              />
            )}

            {activeTab === 'TRADES' && (
              <TradeCenterView
                teams={state.teams}
                players={state.players}
                draftPicks={state.draftPicks}
                userTeam={userTeam}
                upcomingDraftYear={state.draftYear}
                onExecuteTrade={handleExecuteTrade}
              />
            )}

            {activeTab === 'FREE_AGENCY' && (
              <FreeAgencyView
                userTeam={userTeam}
                players={state.players}
                onSignFreeAgent={handleSignFreeAgent}
              />
            )}

            {activeTab === 'DRAFT' && (
              <CombineDraftView
                teams={state.teams}
                players={state.players}
                userTeam={userTeam}
                draftYear={state.draftYear}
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
            )}

            {activeTab === 'OWNER' && (
              <OwnerModeView
                team={userTeam}
                onUpdatePricing={handleUpdatePricing}
                onFireCoach={handleFireCoach}
                onHireCoach={handleHireCoach}
                onUpgradeStadiumModule={handleUpgradeStadiumModule}
                onBuildNewStadium={handleBuildNewStadium}
                onRelocateTeam={handleRelocateTeam}
              />
            )}

            {activeTab === 'EXPANSION' && (
              <ExpansionHubView
                teams={state.teams}
                seasonYear={state.seasonYear}
                currentWeek={state.currentWeek}
                pendingExpansions={state.pendingExpansions}
                onAddExpansionNow={handleAddExpansionNow}
                onScheduleExpansion={handleScheduleExpansion}
                onActivateScheduledNow={handleActivateScheduledNow}
                onCancelScheduled={handleCancelScheduled}
              />
            )}

            {activeTab === 'PRACTICE' && (
              <PracticeHubView
                userTeam={userTeam}
                userNextGame={userNextGame}
                onCompletePractice={(type: PracticeType, summary: string) => {
                  setState((prev) => ({
                    ...prev,
                    news: ([
                      {
                        id: `news_prac_${Date.now()}`,
                        week: prev.currentWeek,
                        category: 'GAME',
                        headline: `${userTeam.abbr} Complete ${type.replace(/_/g, ' ')} Session`,
                        detail: summary,
                        teamId: prev.userTeamId,
                      },
                      ...prev.news,
                    ] as NewsItem[]).slice(0, 60),
                  }));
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

            {activeTab === 'LEAGUE' && (
              <LeaguePlayoffsView
                teams={state.teams}
                players={state.players}
                userTeamId={state.userTeamId}
                currentWeek={state.currentWeek}
                schedule={state.schedule}
                news={state.news}
                champions={state.champions}
                pausedGame={pausedGame}
                onPlayGame={(g) => setActiveGameId(g.id, false)}
                onSimGame={handleSimSingleGame}
                onAdvanceWeek={handleAdvanceWeek}
                onStartNewSeason={handleStartNewSeason}
              />
            )}
          </>
        )}
      </main>

      {/* FRANCHISE PICKER MODAL */}
      {showTeamPicker && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-4xl w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-white">
                  Select Your {state.seasonYear} NFL Franchise ({state.teams.length} Teams)
                </h2>
                <p className="text-xs text-slate-400">
                  Switch active team control at any time, add an expansion franchise, or reset the league.
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                    setActiveTab('EXPANSION');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  + Add Expansion Team
                </button>
                <button
                  onClick={() => {
                    clearPausedGame();
                    setState(createFreshFranchise(state.userTeamId));
                    setActiveGameId(null);
                    setShowTeamPicker(false);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Franchise
                </button>
                <button
                  onClick={() => setShowTeamPicker(false)}
                  className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 overflow-y-auto pr-1">
              {state.teams.map((t) => {
                const rat = getTeamRatings(t, state.players);
                const selected = t.id === state.userTeamId;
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
                      <span className="font-mono-tabular text-xs font-bold text-amber-400">{rat.ovr} OVR</span>
                    </div>
                    <div className="font-semibold text-sm text-white mt-2 truncate">
                      {t.city} {t.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {t.conference} {t.division} · {t.wins}-{t.losses}
                    </div>
                  </button>
                );
              })}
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
