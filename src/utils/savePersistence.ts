import type { FranchiseSaveState } from '../App';
import type { LeagueMode, SavedLiveGameState } from '../types/nfl';

export const APP_UPDATE_VERSION = '2026.12.10.3';

export const STORAGE_KEY_NFL = 'gridiron_franchise_27_v1';
export const STORAGE_KEY_NCAA = 'gridiron_ncaa_franchise_27_v1';
export const ACTIVE_MODE_STORAGE_KEY = 'gridiron_active_mode_v1';
export const PAUSED_GAME_STORAGE_KEY_NFL = 'gridiron_paused_game_nfl_v1';
export const PAUSED_GAME_STORAGE_KEY_NCAA = 'gridiron_paused_game_ncaa_v1';
export const LEGACY_PAUSED_GAME_STORAGE_KEY = 'gridiron_paused_game_v1';

const IDB_NAME = 'gridiron_dynasty_db_v1';
const IDB_VERSION = 1;
const STORE_FRANCHISES = 'franchises';
const STORE_PAUSED_GAMES = 'pausedGames';

const PHASE_ORDER: Record<string, number> = {
  SPRING_PRACTICE: 0,
  PRESEASON: 0,
  REGULAR_SEASON: 1,
  PLAYOFFS: 2,
  OFFSEASON_POST_SB: 3,
  COMBINE_MID_MARCH: 4,
  DRAFT_LATE_APRIL: 5,
  FISCAL_YEAR_JUNE_1: 6,
  TRAINING_CAMP_JULY: 7,
};

function getProgressTuple(s: Partial<FranchiseSaveState> | null | undefined): number[] {
  if (!s) return [0, 0, 0, 0, 0, 0, 0];
  const seasonNum = Number(s.franchiseSeasonNumber ?? 1);
  const seasonYear = Number(s.seasonYear ?? 2026);
  const week = Number(s.currentWeek ?? 1);
  const phaseRank = PHASE_ORDER[String(s.leaguePhase ?? 'REGULAR_SEASON')] ?? 1;
  const preseasonWk = Number(s.preseasonWeek ?? 1);
  const playedReg = Array.isArray(s.schedule)
    ? s.schedule.reduce((acc, g) => acc + (g?.played ? 1 : 0), 0)
    : 0;
  const playedPre = Array.isArray(s.preseasonSchedule)
    ? s.preseasonSchedule.reduce((acc, g) => acc + (g?.played ? 1 : 0), 0)
    : 0;
  const savedAt = Number(s.savedAt ?? 0);
  return [seasonNum, seasonYear, phaseRank >= 3 ? 1 : 0, week, phaseRank, preseasonWk, playedReg + playedPre, savedAt];
}

/**
 * Returns > 0 if `candidate` is strictly further along in the dynasty (or newer at same progress) than `baseline`.
 * Prevents an older cached save from ever rolling back `currentWeek`, `seasonYear`, or played games.
 */
export function compareFranchiseProgress(
  candidate: Partial<FranchiseSaveState> | null | undefined,
  baseline: Partial<FranchiseSaveState> | null | undefined
): number {
  const a = getProgressTuple(candidate);
  const b = getProgressTuple(baseline);
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return a[i] - b[i];
    }
  }
  return 0;
}

export function getPausedStorageKeyForMode(mode: LeagueMode): string {
  return mode === 'NCAA' ? PAUSED_GAME_STORAGE_KEY_NCAA : PAUSED_GAME_STORAGE_KEY_NFL;
}

export function getFranchiseStorageKeyForMode(mode: LeagueMode): string {
  return mode === 'NCAA' ? STORAGE_KEY_NCAA : STORAGE_KEY_NFL;
}

/**
 * Compacts played game boxScore maps and long news arrays ONLY when raw localStorage hits 5MB quota,
 * ensuring currentWeek, seasonYear, schedule outcomes, teams, and rosters are NEVER dropped.
 */
function buildCompactedCopyForLocalStorage(
  state: FranchiseSaveState,
  stripAllPlayedBoxScores: boolean
): FranchiseSaveState {
  const keepRecentWeek = Math.max(1, (state.currentWeek ?? 1) - 1);
  return {
    ...state,
    pausedGame: null,
    news: (state.news ?? []).slice(0, stripAllPlayedBoxScores ? 12 : 25),
    schedule: (state.schedule ?? []).map((g) => {
      if (!g.played) return g;
      if (stripAllPlayedBoxScores || g.week < keepRecentWeek) {
        return { ...g, boxScore: undefined };
      }
      return g;
    }),
    preseasonSchedule: (state.preseasonSchedule ?? []).map((g) =>
      g.played ? { ...g, boxScore: undefined } : g
    ),
  };
}

export function writeFranchiseToLocalStorage(
  mode: LeagueMode,
  state: FranchiseSaveState,
  options?: { allowRollback?: boolean }
): boolean {
  const targetKey = getFranchiseStorageKeyForMode(mode);
  const stamped: FranchiseSaveState = {
    ...state,
    pausedGame: null,
    appUpdateVersion: APP_UPDATE_VERSION,
    savedAt: Date.now(),
  };

  try {
    if (!options?.allowRollback) {
      const existingRaw = localStorage.getItem(targetKey);
      if (existingRaw) {
        const existing = JSON.parse(existingRaw) as Partial<FranchiseSaveState>;
        // Guard: never overwrite a strictly further-along week/season with an older state unless explicitly resetting
        const existingSeason = Number(existing.franchiseSeasonNumber ?? 1);
        const nextSeason = Number(stamped.franchiseSeasonNumber ?? 1);
        const existingWeek = Number(existing.currentWeek ?? 1);
        const nextWeek = Number(stamped.currentWeek ?? 1);
        if (
          existingSeason > nextSeason ||
          (existingSeason === nextSeason && existingWeek > nextWeek && existing.leaguePhase === stamped.leaguePhase)
        ) {
          return false;
        }
      }
    }
  } catch {
    // Proceed if existing raw cannot be parsed
  }

  try {
    localStorage.setItem(ACTIVE_MODE_STORAGE_KEY, mode);
    localStorage.setItem(targetKey, JSON.stringify(stamped));
    return true;
  } catch {
    // QuotaExceededError fallback #1: trim older played game boxScores & old news
    try {
      const compact1 = buildCompactedCopyForLocalStorage(stamped, false);
      localStorage.setItem(targetKey, JSON.stringify(compact1));
      return true;
    } catch {
      // QuotaExceededError fallback #2: strip all historical boxScores (player season/career stats are already saved)
      try {
        const compact2 = buildCompactedCopyForLocalStorage(stamped, true);
        localStorage.setItem(targetKey, JSON.stringify(compact2));
        return true;
      } catch {
        return false;
      }
    }
  }
}

export function savePausedGameToLocalStorage(mode: LeagueMode, snapshot: SavedLiveGameState): void {
  const key = getPausedStorageKeyForMode(mode);
  const serialized = JSON.stringify(snapshot);
  try {
    localStorage.setItem(key, serialized);
    localStorage.setItem(LEGACY_PAUSED_GAME_STORAGE_KEY, serialized);
  } catch {
    // Compact playLog if localStorage is tight
    try {
      const compact: SavedLiveGameState = {
        ...snapshot,
        playLog: snapshot.playLog.slice(0, 12),
      };
      const compactStr = JSON.stringify(compact);
      localStorage.setItem(key, compactStr);
      localStorage.setItem(LEGACY_PAUSED_GAME_STORAGE_KEY, compactStr);
    } catch {
      // IndexedDB backup still persists full snapshot below
    }
  }
}

export function loadPausedGameFromLocalStorage(
  mode: LeagueMode,
  validGameIds?: Set<string>
): SavedLiveGameState | null {
  const modeKey = getPausedStorageKeyForMode(mode);
  try {
    const rawMode = localStorage.getItem(modeKey);
    if (rawMode) {
      const parsed = JSON.parse(rawMode) as SavedLiveGameState;
      if (parsed && parsed.gameId && (!validGameIds || validGameIds.has(parsed.gameId))) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse errors
  }

  // Fallback to legacy shared key only if it belongs to this mode's schedule
  try {
    const rawLegacy = localStorage.getItem(LEGACY_PAUSED_GAME_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as SavedLiveGameState;
      if (parsed && parsed.gameId && (!validGameIds || validGameIds.has(parsed.gameId))) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function clearPausedGameFromLocalStorage(mode: LeagueMode): void {
  const modeKey = getPausedStorageKeyForMode(mode);
  try {
    const modeRaw = localStorage.getItem(modeKey);
    const legacyRaw = localStorage.getItem(LEGACY_PAUSED_GAME_STORAGE_KEY);
    if (modeRaw && legacyRaw) {
      try {
        const m = JSON.parse(modeRaw) as SavedLiveGameState;
        const l = JSON.parse(legacyRaw) as SavedLiveGameState;
        if (m.gameId === l.gameId) {
          localStorage.removeItem(LEGACY_PAUSED_GAME_STORAGE_KEY);
        }
      } catch {
        localStorage.removeItem(LEGACY_PAUSED_GAME_STORAGE_KEY);
      }
    } else if (!modeRaw) {
      localStorage.removeItem(LEGACY_PAUSED_GAME_STORAGE_KEY);
    }
    localStorage.removeItem(modeKey);
  } catch {
    // Ignore storage errors
  }
}

// --- IndexedDB Backup Layer (immune to 5MB localStorage limit, prevents week rollbacks) ---

function openPersistenceDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_FRANCHISES)) {
          db.createObjectStore(STORE_FRANCHISES);
        }
        if (!db.objectStoreNames.contains(STORE_PAUSED_GAMES)) {
          db.createObjectStore(STORE_PAUSED_GAMES);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveFranchiseToIDB(
  mode: LeagueMode,
  state: FranchiseSaveState
): Promise<void> {
  const db = await openPersistenceDb();
  if (!db) return;
  try {
    const stamped: FranchiseSaveState = {
      ...state,
      pausedGame: null,
      appUpdateVersion: APP_UPDATE_VERSION,
      savedAt: state.savedAt ?? Date.now(),
    };
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_FRANCHISES, 'readwrite');
      tx.objectStore(STORE_FRANCHISES).put(stamped, mode);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal
  }
}

export async function readFranchiseFromIDB(mode: LeagueMode): Promise<FranchiseSaveState | null> {
  const db = await openPersistenceDb();
  if (!db) return null;
  try {
    return await new Promise<FranchiseSaveState | null>((resolve) => {
      const tx = db.transaction(STORE_FRANCHISES, 'readonly');
      const req = tx.objectStore(STORE_FRANCHISES).get(mode);
      req.onsuccess = () => resolve((req.result as FranchiseSaveState | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function savePausedGameToIDB(
  mode: LeagueMode,
  snapshot: SavedLiveGameState | null
): Promise<void> {
  const db = await openPersistenceDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PAUSED_GAMES, 'readwrite');
      const store = tx.objectStore(STORE_PAUSED_GAMES);
      if (snapshot) {
        store.put(snapshot, mode);
      } else {
        store.delete(mode);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal
  }
}

export async function readPausedGameFromIDB(mode: LeagueMode): Promise<SavedLiveGameState | null> {
  const db = await openPersistenceDb();
  if (!db) return null;
  try {
    return await new Promise<SavedLiveGameState | null>((resolve) => {
      const tx = db.transaction(STORE_PAUSED_GAMES, 'readonly');
      const req = tx.objectStore(STORE_PAUSED_GAMES).get(mode);
      req.onsuccess = () => resolve((req.result as SavedLiveGameState | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}
