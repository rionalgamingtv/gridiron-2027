import {
  buildDefaultExtendedStaffForTeam,
  CLASS_2026_ROOKIE_NAMES,
  SALARY_CAP_2026,
  STADIUM_IMAGES,
} from '../data/nfl2026Teams';
import {
  CareerStatTotals,
  Coach,
  CoachRole,
  Conference,
  CpuTradeOffer,
  Difficulty,
  DraftHostCity,
  DraftPick,
  DraftProspect,
  HalftimeShowConfig,
  InjurySeverity,
  LeagueMode,
  LeaguePhase,
  LiveGameBoxEntry,
  MatchupWeather,
  NewsItem,
  NflBlacklistEntry,
  NflPlayerOfWeekEntry,
  NflPowerRankingEntry,
  NflShopOffer,
  PendingExpansion,
  Player,
  PlayoffSeed,
  Position,
  ProBowlSelection,
  RetiredPlayer,
  ScheduledGame,
  SeasonAwardCategory,
  SeasonAwardRecipient,
  SeasonAwardsRecord,
  SuspensionReason,
  Team,
} from '../types/nfl';

export function getDifficultyLabel(difficulty: Difficulty, leagueMode: LeagueMode = 'NFL'): string {
  const isNcaa = leagueMode === 'NCAA';
  switch (difficulty) {
    case 'ROOKIE':
      return isNcaa ? 'Freshman' : 'Rookie';
    case 'PRO':
      return isNcaa ? 'Varsity' : 'Pro';
    case 'ALL_PRO':
      return isNcaa ? 'All-American' : 'All-Pro';
    case 'ALL_MADDEN':
      return isNcaa ? 'Heisman' : 'All-Madden';
  }
}

export const COACH_ROLE_META: Record<
  CoachRole,
  { key: keyof Team['coaches']; title: string; shortLabel: string; impactNote: string }
> = {
  GM: {
    key: 'gm',
    title: 'General Manager',
    shortLabel: 'GM',
    impactNote: 'Boosts team roster synergy & extra Draft Private Workouts',
  },
  HC: {
    key: 'hc',
    title: 'Head Coach',
    shortLabel: 'HC',
    impactNote: 'Boosts overall offense & defense execution',
  },
  OC: {
    key: 'oc',
    title: 'Offensive Coordinator',
    shortLabel: 'OC',
    impactNote: 'Boosts offensive playcalling & scoring efficiency',
  },
  DC: {
    key: 'dc',
    title: 'Defensive Coordinator',
    shortLabel: 'DC',
    impactNote: 'Boosts defensive scheme & pass rush',
  },
  STC: {
    key: 'stc',
    title: 'Special Teams Coordinator',
    shortLabel: 'STC',
    impactNote: 'Improves kicking accuracy, coverage & field position',
  },
  QBC: {
    key: 'qbc',
    title: 'Quarterbacks Coach',
    shortLabel: 'QBC',
    impactNote: 'Enhances passing efficiency & QB development',
  },
};

export function getCoachByRole(team: Team, role: CoachRole): Coach {
  const key = COACH_ROLE_META[role].key;
  const existing = team.coaches[key];
  if (existing) return existing;
  const fallback = buildDefaultExtendedStaffForTeam(team.id, team.city, 0);
  if (role === 'GM') return fallback.gm;
  if (role === 'STC') return fallback.stc;
  if (role === 'QBC') return fallback.qbc;
  return team.coaches.hc;
}

export function ensureTeamStaff(team: Team, idx = 0): Team {
  if (team.coaches.gm && team.coaches.stc && team.coaches.qbc) {
    return team;
  }
  const defaults = buildDefaultExtendedStaffForTeam(team.id, team.city, idx);
  return {
    ...team,
    coaches: {
      ...team.coaches,
      gm: team.coaches.gm ?? defaults.gm,
      stc: team.coaches.stc ?? defaults.stc,
      qbc: team.coaches.qbc ?? defaults.qbc,
    },
  };
}

export function isPlayerUnavailable(p: Player): boolean {
  return (
    p.recruitStatus === 'INCOMING_COMMIT' ||
    p.suspensionWeeks > 0 ||
    (p.injuryWeeks ?? 0) > 0 ||
    Boolean(p.onInjuredReserve)
  );
}

export function canMoveToInjuredReserve(p: Player): boolean {
  return Boolean(p.teamId) && !p.onInjuredReserve && (p.injuryWeeks ?? 0) >= 4;
}

export function canActivateFromInjuredReserve(p: Player): boolean {
  return (
    Boolean(p.onInjuredReserve) &&
    (p.injuryWeeks ?? 0) === 0 &&
    (p.irMinimumReturnWeeks ?? 0) === 0
  );
}

export function getTeamRoster(teamId: string, players: Player[], includeUnavailable = true): Player[] {
  return players
    .filter((p) => p.teamId === teamId && (includeUnavailable || !isPlayerUnavailable(p)))
    .sort((a, b) => b.ovr - a.ovr);
}

export function getPositionStarterId(
  team: Team | undefined,
  pos: Position,
  activeTeamPlayers: Player[]
): string | null {
  const candidates = activeTeamPlayers
    .filter((p) => p.position === pos && !isPlayerUnavailable(p))
    .sort((a, b) => b.ovr - a.ovr);
  if (candidates.length === 0) return null;
  const overrideId = team?.starterOverrideIds?.[pos];
  if (overrideId) {
    const found = candidates.find((p) => p.id === overrideId);
    if (found) return found.id;
  }
  return candidates[0].id;
}

// Baseline depth cap allocation ($96M) accounts for the remaining 35 depth/practice-squad players of a 53-man roster
export const DEPTH_SQUAD_ALLOCATION = 96.0;

export function calculateTeamPayroll(team: Team, players: Player[]): {
  activeRosterSalary: number;
  depthAllocation: number;
  deadMoney: number;
  totalCapUsed: number;
  capSpace: number;
} {
  const roster = players.filter((p) => p.teamId === team.id);
  const activeRosterSalary = Number(roster.reduce((sum, p) => sum + p.salary, 0).toFixed(1));
  const totalCapUsed = Number((activeRosterSalary + DEPTH_SQUAD_ALLOCATION + team.deadMoney).toFixed(1));
  const capSpace = Number((SALARY_CAP_2026 - totalCapUsed).toFixed(1));
  return {
    activeRosterSalary,
    depthAllocation: DEPTH_SQUAD_ALLOCATION,
    deadMoney: team.deadMoney,
    totalCapUsed,
    capSpace,
  };
}

export function getTeamRatings(team: Team, players: Player[]): {
  ovr: number;
  off: number;
  def: number;
} {
  const active = players.filter((p) => p.teamId === team.id && !isPlayerUnavailable(p));
  const offPos = new Set<Position>(['QB', 'RB', 'WR', 'TE', 'OL']);
  const defPos = new Set<Position>(['DL', 'LB', 'CB', 'S']);
  const overrides = team.starterOverrideIds ?? {};
  const overrideSet = new Set(Object.values(overrides).filter(Boolean) as string[]);

  const sortWithStarterBoost = (a: Player, b: Player) => {
    const aOvr = overrideSet.has(a.id) ? a.ovr + 40 : a.ovr;
    const bOvr = overrideSet.has(b.id) ? b.ovr + 40 : b.ovr;
    return bOvr - aOvr;
  };

  const offPlayers = active.filter((p) => offPos.has(p.position)).sort(sortWithStarterBoost).slice(0, 9);
  const defPlayers = active.filter((p) => defPos.has(p.position)).sort(sortWithStarterBoost).slice(0, 7);

  const avg = (arr: Player[]) => (arr.length ? arr.reduce((s, p) => s + p.ovr, 0) / arr.length : 72);
  const hcBonus = (team.coaches.hc.ovr - 82) * 0.12;
  const ocBonus = (team.coaches.oc.ovr - 82) * 0.15;
  const dcBonus = (team.coaches.dc.ovr - 82) * 0.15;
  const gmBonus = team.coaches.gm ? (team.coaches.gm.ovr - 82) * 0.08 : 0;
  const qbcBonus = team.coaches.qbc ? (team.coaches.qbc.ovr - 80) * 0.08 : 0;
  const stcBonus = team.coaches.stc ? (team.coaches.stc.ovr - 80) * 0.05 : 0;

  const off = Math.round(Math.min(99, Math.max(65, avg(offPlayers) + hcBonus + ocBonus + gmBonus + qbcBonus + stcBonus)));
  const def = Math.round(Math.min(99, Math.max(65, avg(defPlayers) + hcBonus + dcBonus + gmBonus + stcBonus)));
  const ovr = Math.round((off + def) / 2);

  return { ovr, off, def };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateSeasonSchedule(teams: Team[]): ScheduledGame[] {
  // Generate randomized 18-week NFL schedule where every team gets 1 random bye week each year
  const ids = teams.map((t) => t.id);
  const n = ids.length;
  if (n < 2) return [];
  const isOdd = n % 2 === 1;
  const schedule: ScheduledGame[] = [];

  let finalWeeks: { week: number; pairs: [string, string][] }[] | null = null;

  for (let outer = 0; outer < 60; outer++) {
    const shuffledTeams = shuffleArray(ids);
    const byeWeekMap = new Map<string, number[]>();
    ids.forEach((id) => byeWeekMap.set(id, []));

    if (!isOdd) {
      // Even N (e.g. 32, 34, 36): EVERY team gets EXACTLY 1 random bye week across Weeks 5..14
      const byeWeeksPool = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
      const byeCounts = new Array(byeWeeksPool.length).fill(2);
      let assigned = byeWeeksPool.length * 2;
      while (assigned < n) {
        const idx = Math.floor(Math.random() * byeWeeksPool.length);
        if (byeCounts[idx] < 6) {
          byeCounts[idx] += 2;
          assigned += 2;
        }
      }
      let cursor = 0;
      byeWeeksPool.forEach((wk, idx) => {
        for (let k = 0; k < byeCounts[idx]; k++) {
          if (cursor < shuffledTeams.length) {
            byeWeekMap.get(shuffledTeams[cursor++])!.push(wk);
          }
        }
      });
    } else {
      // Odd N (e.g. 33, 35): keep active teams per week even so every team gets at least 1 random bye
      const byeCounts = new Array(18).fill(1);
      let assigned = 18;
      const targetByes = Math.max(18, n + 1);
      const midWeeks = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
      while (assigned < targetByes) {
        const idx = midWeeks[Math.floor(Math.random() * midWeeks.length)];
        if (byeCounts[idx] < 5) {
          byeCounts[idx] += 2;
          assigned += 2;
        }
      }
      const extraTeam = shuffledTeams[0];
      const teamPool = shuffleArray([...shuffledTeams, extraTeam]);
      let cursor = 0;
      for (let wIdx = 0; wIdx < 18; wIdx++) {
        for (let k = 0; k < byeCounts[wIdx]; k++) {
          if (cursor < teamPool.length) {
            byeWeekMap.get(teamPool[cursor++])!.push(wIdx + 1);
          }
        }
      }
      const extraByes = byeWeekMap.get(extraTeam)!;
      if (extraByes.length === 2 && extraByes[0] === extraByes[1]) continue;
    }

    const playedOpp = new Map<string, Set<string>>();
    ids.forEach((id) => playedOpp.set(id, new Set()));
    const weekPairs: { week: number; pairs: [string, string][] }[] = [];
    let ok = true;

    for (let w = 1; w <= 18; w++) {
      const active = shuffleArray(ids.filter((id) => !byeWeekMap.get(id)!.includes(w)));
      const pairs: [string, string][] = [];
      let ops = 0;

      const matchWeek = (remaining: string[]): boolean => {
        if (remaining.length === 0) return true;
        if (++ops > 400) return false;
        let bestIdx = 0;
        let bestCands: string[] | null = null;
        for (let i = 0; i < remaining.length; i++) {
          const t = remaining[i];
          const oppSet = playedOpp.get(t)!;
          const cands: string[] = [];
          for (let j = 0; j < remaining.length; j++) {
            if (i === j) continue;
            if (!oppSet.has(remaining[j])) cands.push(remaining[j]);
          }
          if (cands.length === 0) return false;
          if (!bestCands || cands.length < bestCands.length) {
            bestIdx = i;
            bestCands = cands;
            if (cands.length === 1) break;
          }
        }
        const t1 = remaining[bestIdx];
        const cands = shuffleArray(bestCands ?? []);
        for (const t2 of cands) {
          const nextRem = remaining.filter((x) => x !== t1 && x !== t2);
          pairs.push(Math.random() < 0.5 ? [t1, t2] : [t2, t1]);
          if (matchWeek(nextRem)) return true;
          pairs.pop();
        }
        return false;
      };

      if (!matchWeek(active)) {
        ok = false;
        break;
      }
      for (const [a, b] of pairs) {
        playedOpp.get(a)!.add(b);
        playedOpp.get(b)!.add(a);
      }
      weekPairs.push({ week: w, pairs });
    }

    if (ok) {
      finalWeeks = weekPairs;
      break;
    }
  }

  // Fallback for unusually small leagues (< 18 teams) where unique opponents run out
  if (!finalWeeks) {
    const shuffled = shuffleArray(ids);
    const byeWeekById = new Map<string, number>();
    shuffled.forEach((id, idx) => {
      byeWeekById.set(id, 5 + (idx % 10));
    });
    finalWeeks = [];
    for (let w = 1; w <= 18; w++) {
      const active = shuffleArray(shuffled.filter((id) => byeWeekById.get(id) !== w));
      const pairs: [string, string][] = [];
      for (let i = 0; i + 1 < active.length; i += 2) {
        pairs.push(Math.random() < 0.5 ? [active[i], active[i + 1]] : [active[i + 1], active[i]]);
      }
      finalWeeks.push({ week: w, pairs });
    }
  }

  finalWeeks.forEach(({ week, pairs }) => {
    pairs.forEach(([homeTeamId, awayTeamId], gIdx) => {
      schedule.push({
        id: `w${week}_g${gIdx + 1}_${homeTeamId}_${awayTeamId}`,
        week,
        homeTeamId,
        awayTeamId,
        played: false,
        homeScore: 0,
        awayScore: 0,
      });
    });
  });

  return schedule;
}

const EXPANSION_FIRST_NAMES = [
  'Marcus', 'Jalen', 'Tanner', 'Devon', 'Caleb', 'Jordan', 'Darius', 'Trevor',
  'Bryce', 'Nolan', 'Cameron', 'Xavier', 'Kendrick', 'Logan', 'Isaiah', 'Malik',
  'Austin', 'Garrett',
];
const EXPANSION_LAST_NAMES = [
  'Vance', 'Mercer', 'Holloway', 'Callahan', 'Bridges', 'Thornton', 'Keller',
  'Whitaker', 'Reyes', 'Booker', 'Strickland', 'Donovan', 'Hawkins', 'McAllister',
  'Presley', 'Cunningham', 'Fletcher', 'Simmons',
];

export function buildExpansionTeamAndRoster(
  spec: PendingExpansion,
  seasonYear: number
): { team: Team; roster: Player[] } {
  const teamId = `exp_${spec.abbr.toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
  const positions: { pos: Position; ovr: number; spd: number; sal: number; jersey: number }[] = [
    { pos: 'QB', ovr: 82, spd: 83, sal: 18.5, jersey: 7 },
    { pos: 'QB', ovr: 74, spd: 76, sal: 3.0, jersey: 14 },
    { pos: 'RB', ovr: 81, spd: 91, sal: 6.5, jersey: 24 },
    { pos: 'RB', ovr: 76, spd: 89, sal: 2.2, jersey: 31 },
    { pos: 'WR', ovr: 83, spd: 92, sal: 13.5, jersey: 11 },
    { pos: 'WR', ovr: 79, spd: 91, sal: 7.2, jersey: 84 },
    { pos: 'WR', ovr: 76, spd: 90, sal: 2.8, jersey: 19 },
    { pos: 'TE', ovr: 80, spd: 84, sal: 6.8, jersey: 88 },
    { pos: 'OL', ovr: 82, spd: 70, sal: 12.0, jersey: 71 },
    { pos: 'OL', ovr: 79, spd: 68, sal: 8.5, jersey: 75 },
    { pos: 'OL', ovr: 77, spd: 69, sal: 4.5, jersey: 63 },
    { pos: 'DL', ovr: 83, spd: 84, sal: 15.0, jersey: 95 },
    { pos: 'DL', ovr: 79, spd: 80, sal: 8.2, jersey: 91 },
    { pos: 'LB', ovr: 81, spd: 87, sal: 9.0, jersey: 54 },
    { pos: 'LB', ovr: 77, spd: 86, sal: 4.2, jersey: 58 },
    { pos: 'CB', ovr: 82, spd: 92, sal: 11.5, jersey: 21 },
    { pos: 'S', ovr: 80, spd: 89, sal: 7.5, jersey: 29 },
    { pos: 'K', ovr: 81, spd: 60, sal: 2.8, jersey: 4 },
  ];

  const roster: Player[] = positions.map((cfg, i) => {
    const fn = EXPANSION_FIRST_NAMES[(i * 5 + spec.city.length) % EXPANSION_FIRST_NAMES.length];
    const ln = EXPANSION_LAST_NAMES[(i * 3 + spec.teamName.length) % EXPANSION_LAST_NAMES.length];
    const ovr = cfg.ovr;
    return {
      id: `${teamId}_p${i + 1}`,
      name: `${fn} ${ln}`,
      position: cfg.pos,
      teamId,
      age: 23 + (i % 7),
      jersey: cfg.jersey,
      ovr,
      spd: cfg.spd,
      str: cfg.pos === 'OL' || cfg.pos === 'DL' ? 86 : 74,
      awr: ovr - 1,
      thp: cfg.pos === 'QB' ? 89 : undefined,
      tha: cfg.pos === 'QB' ? 84 : undefined,
      cth: cfg.pos === 'WR' || cfg.pos === 'TE' || cfg.pos === 'RB' ? 85 : undefined,
      tkl: ['DL', 'LB', 'CB', 'S'].includes(cfg.pos) ? 84 : undefined,
      salary: cfg.sal,
      yearsLeft: (i % 3) + 2,
      askingPrice: Number((cfg.sal * 1.05).toFixed(1)),
      discipline: 84 + (i % 12),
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
    };
  });

  const team: Team = {
    id: teamId,
    city: spec.city,
    state: spec.region,
    name: spec.teamName,
    abbr: spec.abbr,
    conference: spec.conference,
    division: spec.division,
    primaryColor: spec.primaryColor,
    secondaryColor: spec.secondaryColor,
    stadium: {
      name: spec.stadiumName,
      city: spec.city,
      style: spec.stadiumStyle,
      roof: spec.stadiumStyle === 'MODERN_DOME' ? 'Retractable' : 'Open-Air',
      turf: spec.stadiumStyle === 'CLASSIC_BOWL' ? 'Natural Grass' : 'FieldTurf',
      capacity: 72000,
      condition: 100,
      luxurySuitesLevel: 4,
      scoreboardLevel: 4,
      concessionsLevel: 4,
      trainingFacilityLevel: 4,
      imageUrl: STADIUM_IMAGES[spec.stadiumStyle],
    },
    coaches: {
      gm: {
        id: `${teamId}_gm`,
        name: 'Rick Spielman',
        role: 'GM',
        ovr: 83,
        age: 63,
        scheme: 'Expansion Draft & Volume Picks',
        salary: 4.8,
        yearsLeft: 4,
        specialty: 'Trade-Down Value & Comp Picks',
        background: 'Front Office Exec',
        pedigree: `${spec.city} Expansion Front Office`,
      },
      hc: {
        id: `${teamId}_hc`,
        name: 'Eric Bieniemy',
        role: 'HC',
        ovr: 83,
        age: 56,
        scheme: 'West Coast Motion',
        salary: 6.5,
        yearsLeft: 4,
        specialty: 'Expansion Culture Builder',
        background: 'NFL Assistant',
        pedigree: 'Chiefs / Commanders OC',
      },
      oc: {
        id: `${teamId}_oc`,
        name: 'Shane Waldron',
        role: 'OC',
        ovr: 80,
        age: 47,
        scheme: 'Wide Zone Timing',
        salary: 2.8,
        yearsLeft: 3,
        specialty: 'Balanced Play Calling',
        background: 'NFL Assistant',
        pedigree: 'Seahawks / Bears OC',
      },
      dc: {
        id: `${teamId}_dc`,
        name: 'Wink Martindale',
        role: 'DC',
        ovr: 84,
        age: 63,
        scheme: 'Cover 0 Pressure',
        salary: 3.4,
        yearsLeft: 3,
        specialty: 'Aggressive Blitz',
        background: 'College Coordinator',
        pedigree: 'Michigan DC / Ravens DC',
      },
      ...(() => {
        const ext = buildDefaultExtendedStaffForTeam(teamId, spec.city, spec.city.length);
        return { stc: ext.stc, qbc: ext.qbc };
      })(),
    },
    wins: 0,
    losses: 0,
    ties: 0,
    pf: 0,
    pa: 0,
    ownerFunds: 480,
    ownerName: 'Your Ownership Group',
    ownershipSharePct: 100,
    ticketPrice: 140,
    concessionPrice: 24,
    fanInterest: spec.fanDemand,
    deadMoney: 4.0,
    isExpansion: true,
    joinedSeasonYear: seasonYear,
  };

  return { team, roster };
}

export function calculateFranchiseValuationB(
  team: Team,
  players: Player[],
  championshipsWon = 0
): number {
  const rat = getTeamRatings(team, players);
  const megaMarkets = new Set(['New York', 'Los Angeles', 'Dallas', 'Chicago', 'San Francisco', 'Las Vegas', 'London', 'Mexico City', 'Toronto']);
  const marketPremium = megaMarkets.has(team.city) ? 1.45 : 0.45;
  const ovrValue = Math.max(0, rat.ovr - 74) * 0.08;
  const stadiumValue =
    (team.stadium.condition / 100) * 0.65 +
    (team.stadium.luxurySuitesLevel + team.stadium.scoreboardLevel) * 0.09;
  const fanValue = (team.fanInterest / 100) * 0.85;
  const winBonus = team.wins * 0.045 + championshipsWon * 0.42;
  const baseValuation = 4.65;
  return Number((baseValuation + marketPremium + ovrValue + stadiumValue + fanValue + winBonus).toFixed(2));
}

export function appendGamesForExpansionMidSeason(
  schedule: ScheduledGame[],
  newTeam: Team,
  allTeams: Team[],
  currentWeek: number
): ScheduledGame[] {
  // If we are in regular season (Week <= 18) and no games have been played yet in Week 1, regenerate full schedule
  const anyPlayed = schedule.some((g) => g.played);
  if (!anyPlayed && currentWeek === 1) {
    return generateSeasonSchedule(allTeams);
  }

  // Otherwise, add matchups in remaining regular-season weeks against bye teams or a paired opponent
  const others = allTeams.filter((t) => t.id !== newTeam.id);
  const additions: ScheduledGame[] = [];
  for (let w = currentWeek; w <= 18; w++) {
    const busyIds = new Set<string>();
    schedule
      .filter((g) => g.week === w)
      .forEach((g) => {
        busyIds.add(g.homeTeamId);
        busyIds.add(g.awayTeamId);
      });
    const byeOpp = others.find((t) => !busyIds.has(t.id));
    const opp = byeOpp ?? others[(w * 3) % others.length];
    const isHome = w % 2 === 0;
    additions.push({
      id: `exp_w${w}_${newTeam.id}_${opp.id}`,
      week: w,
      homeTeamId: isHome ? newTeam.id : opp.id,
      awayTeamId: isHome ? opp.id : newTeam.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
    });
  }
  return [...schedule, ...additions];
}

export function simulateCpuGame(
  game: ScheduledGame,
  teams: Team[],
  players: Player[],
  difficulty: Difficulty = 'ALL_PRO'
): {
  homeScore: number;
  awayScore: number;
  quarterScores: { home: number[]; away: number[] };
  overtime: boolean;
  updatedPlayers: Player[];
  boxScore: Record<string, LiveGameBoxEntry>;
  mvpName: string;
  mvpLine: string;
  injuryNews: NewsItem[];
} {
  const home = teams.find((t) => t.id === game.homeTeamId)!;
  const away = teams.find((t) => t.id === game.awayTeamId)!;
  const homeRat = getTeamRatings(home, players);
  const awayRat = getTeamRatings(away, players);

  const diffEdge =
    difficulty === 'ALL_MADDEN' ? 2.0 : difficulty === 'ALL_PRO' ? 1.0 : difficulty === 'PRO' ? 0 : -1.5;
  const homePower = homeRat.ovr + 2.2 + (Math.random() * 14 - 7); // Home field advantage
  const awayPower = awayRat.ovr + diffEdge + (Math.random() * 14 - 7);

  const makeQtrPts = (power: number) => {
    const base = Math.max(0, Math.round((power - 68) * 0.25 + Math.random() * 9));
    // Snap to realistic football quarter totals (0, FG=3, TD+miss=6, TD+PAT=7, TD+2PT=8, 10, 14)
    const buckets = [0, 0, 3, 3, 6, 7, 7, 7, 8, 10, 14];
    const idx = Math.min(buckets.length - 1, Math.max(0, Math.floor((base / 14) * buckets.length)));
    return buckets[idx];
  };

  const hQ = [makeQtrPts(homePower), makeQtrPts(homePower), makeQtrPts(homePower), makeQtrPts(homePower)];
  const aQ = [makeQtrPts(awayPower), makeQtrPts(awayPower), makeQtrPts(awayPower), makeQtrPts(awayPower)];

  let homeScore = hQ.reduce((a, b) => a + b, 0);
  let awayScore = aQ.reduce((a, b) => a + b, 0);
  let overtime = false;

  if (homeScore === awayScore) {
    overtime = true;
    const roll = Math.random() + (homePower - awayPower) * 0.02;
    // Sudden-death Overtime: first team to score a Field Goal (3) or Touchdown (6) wins
    const otPts = Math.random() < 0.55 ? 3 : 6;
    if (roll >= 0.5) {
      hQ.push(otPts);
      aQ.push(0);
      homeScore += otPts;
    } else {
      hQ.push(0);
      aQ.push(otPts);
      awayScore += otPts;
    }
  }

  // Distribute realistic stats to starters on both teams (precomputed O(N) lookup)
  const buildTeamRoleMap = (teamObj: Team) => {
    const teamPlayers = players.filter((pl) => pl.teamId === teamObj.id && !isPlayerUnavailable(pl));
    const overrides = teamObj.starterOverrideIds ?? {};
    const qb1Id = getPositionStarterId(teamObj, 'QB', teamPlayers) ?? undefined;
    const rb1Id = getPositionStarterId(teamObj, 'RB', teamPlayers) ?? undefined;
    const wrOverrideId = overrides.WR;
    const teOverrideId = overrides.TE;
    const wrCandidates = teamPlayers
      .filter((pl) => pl.position === 'WR' || pl.position === 'TE')
      .sort((a, b) => {
        const aScore = a.id === wrOverrideId || a.id === teOverrideId ? a.ovr + 40 : a.ovr;
        const bScore = b.id === wrOverrideId || b.id === teOverrideId ? b.ovr + 40 : b.ovr;
        return bScore - aScore;
      });
    const wrTopIds = wrCandidates.slice(0, 3).map((w) => w.id);
    const defIds = new Set<string>();
    for (const pl of teamPlayers) {
      if (pl.position === 'DL' || pl.position === 'LB' || pl.position === 'CB' || pl.position === 'S') {
        defIds.add(pl.id);
      }
    }
    return { qb1Id, rb1Id, wrTopIds, defIds };
  };

  const homeRoles = buildTeamRoleMap(home);
  const awayRoles = buildTeamRoleMap(away);
  const boxScore: Record<string, LiveGameBoxEntry> = {};
  let bestMvpScore = -1;
  let mvpName = homeScore >= awayScore ? `${home.abbr} Offense` : `${away.abbr} Offense`;
  let mvpLine = `${Math.max(homeScore, awayScore)}–${Math.min(homeScore, awayScore)}`;

  let updatedPlayers = players.map((p) => {
    if ((p.teamId !== home.id && p.teamId !== away.id) || isPlayerUnavailable(p)) return p;
    const isHome = p.teamId === home.id;
    const teamPts = isHome ? homeScore : awayScore;
    const teamWon = isHome ? homeScore >= awayScore : awayScore > homeScore;
    const roles = isHome ? homeRoles : awayRoles;

    const stats = { ...p.stats, gamesPlayed: p.stats.gamesPlayed + 1 };
    const totalTDs = Math.max(1, Math.floor(teamPts / 7));

    let gPassYds = 0;
    let gPassTD = 0;
    let gIntThrown = 0;
    let gRushYds = 0;
    let gRushTD = 0;
    let gRec = 0;
    let gRecYds = 0;
    let gRecTD = 0;
    let gTackles = 0;
    let gSacks = 0;
    let gDefInt = 0;

    let gCompletions = 0;
    let gAttempts = 0;
    let gFumbles = 0;
    if (roles.qb1Id && p.id === roles.qb1Id) {
      const compPct = Math.max(
        0.5,
        Math.min(0.76, 0.585 + (p.ovr - 78) * 0.0065 + (Math.random() * 0.08 - 0.04))
      );
      gAttempts = Math.max(20, Math.round(25 + Math.random() * 14));
      gCompletions = Math.min(gAttempts, Math.max(10, Math.round(gAttempts * compPct)));
      gPassYds = Math.round(gCompletions * (10.2 + Math.random() * 2.8));
      gPassTD = Math.max(0, Math.round(totalTDs * 0.68));
      gIntThrown = Math.random() < 0.36 ? 1 : 0;
      gFumbles = Math.random() < 0.25 ? 1 : 0;
      stats.passYards += gPassYds;
      stats.completions += gCompletions;
      stats.attempts += gAttempts;
      stats.passTD += gPassTD;
      stats.interceptions += gIntThrown;
      stats.fumbles += gFumbles;
    } else if (roles.rb1Id && p.id === roles.rb1Id) {
      gRushYds = Math.round(45 + Math.random() * 78 + (p.ovr - 80) * 1.5);
      gRushTD = Math.max(0, totalTDs - Math.round(totalTDs * 0.68));
      gFumbles = Math.random() < 0.28 ? 1 : 0;
      stats.rushYards += gRushYds;
      stats.rushTD += gRushTD;
      stats.fumbles += gFumbles;
    } else if (roles.wrTopIds.includes(p.id)) {
      const rank = roles.wrTopIds.indexOf(p.id);
      const factor = rank === 0 ? 1 : rank === 1 ? 0.72 : 0.45;
      gRec = Math.max(1, Math.round((3 + Math.random() * 5) * factor));
      gRecYds = Math.round(gRec * (10 + Math.random() * 7));
      gRecTD = Math.random() < 0.35 * factor ? 1 : 0;
      stats.receptions += gRec;
      stats.recYards += gRecYds;
      stats.recTD += gRecTD;
    } else if (roles.defIds.has(p.id)) {
      gTackles = Math.round(2 + Math.random() * 6);
      if (p.position === 'DL' || p.position === 'LB') {
        const passRushBase = p.position === 'DL' ? 0.26 : 0.17;
        const sackChance = Math.max(0.1, Math.min(0.52, passRushBase + (p.ovr - 80) * 0.018));
        if (Math.random() < sackChance) {
          gSacks = p.ovr >= 88 && Math.random() < 0.18 ? 2 : 1;
        }
      }
      if (p.position === 'CB' || p.position === 'S') {
        if (Math.random() < 0.12) gDefInt = 1;
      }
      stats.tackles += gTackles;
      stats.sacks += gSacks;
      stats.defInt += gDefInt;
    } else if (p.position === 'K') {
      const fg = Math.max(0, Math.floor((teamPts % 7) / 3) + (Math.random() > 0.5 ? 1 : 0));
      stats.fgMade += fg;
      stats.fgAtt += fg + (Math.random() < 0.18 ? 1 : 0);
    }

    const hasNotableStat =
      gPassYds > 0 ||
      gAttempts > 0 ||
      gRushYds > 0 ||
      gRec > 0 ||
      gSacks > 0 ||
      gDefInt > 0 ||
      gTackles >= 5;

    if (hasNotableStat) {
      boxScore[p.id] = {
        playerId: p.id,
        name: p.name,
        pos: p.position,
        passYds: gPassYds,
        passTD: gPassTD,
        completions: gCompletions,
        attempts: gAttempts,
        intThrown: gIntThrown,
        rushYds: gRushYds,
        rushTD: gRushTD,
        rec: gRec,
        recYds: gRecYds,
        recTD: gRecTD,
        tackles: gTackles,
        sacks: gSacks,
        defInt: gDefInt,
        fumbles: gFumbles,
      };
      const mvpScore =
        (gPassYds * 0.05 + gPassTD * 6 + gRushYds * 0.1 + gRushTD * 6 + gRecYds * 0.1 + gRecTD * 6 + gDefInt * 8 + gSacks * 4) *
        (teamWon ? 1.25 : 0.75);
      if (mvpScore > bestMvpScore) {
        bestMvpScore = mvpScore;
        mvpName = p.name;
        mvpLine =
          gPassYds > 0
            ? `${gPassYds} PASS YDS · ${gPassTD} TD`
            : gRushYds > gRecYds
              ? `${gRushYds} RUSH YDS · ${gRushTD} TD`
              : gRecYds > 0
                ? `${gRec} REC · ${gRecYds} YDS`
                : `${gTackles} TKL · ${gSacks} SCK · ${gDefInt} INT`;
      }
    }

    return { ...p, stats };
  });

  // Small realistic chance (~5%) of an in-game injury during simulated CPU games
  const injuryNews: NewsItem[] = [];
  if (Math.random() < 0.05) {
    const rolled = rollMatchupInjury({
      players: updatedPlayers,
      teams,
      homeTeamId: home.id,
      awayTeamId: away.id,
      week: game.week,
      userTeamId: undefined, // simulateCpuGame handles team checks below; user live games handle separately
      autoCpuIR: true,
    });
    if (rolled.injuredPlayer) {
      updatedPlayers = rolled.players;
      if (rolled.news) injuryNews.push(rolled.news);
    }
  }

  return {
    homeScore,
    awayScore,
    quarterScores: { home: hQ, away: aQ },
    overtime,
    updatedPlayers,
    boxScore,
    mvpName,
    mvpLine,
    injuryNews,
  };
}

const SUSPENSION_REASONS: { reason: SuspensionReason; minWks: number; maxWks: number }[] = [
  { reason: 'PED / Drug Policy Violation', minWks: 2, maxWks: 6 },
  { reason: 'Substance Abuse Policy', minWks: 2, maxWks: 4 },
  { reason: 'Personal Conduct / Off-Field Incident', minWks: 2, maxWks: 6 },
  { reason: 'League Integrity / Gambling Policy', minWks: 4, maxWks: 8 },
];

export function processWeeklySuspensions(
  week: number,
  players: Player[],
  teams: Team[]
): { players: Player[]; news: NewsItem[] } {
  const news: NewsItem[] = [];
  // 1. Decrement active suspensions
  let updated = players.map((p) => {
    if (p.suspensionWeeks > 0) {
      const next = p.suspensionWeeks - 1;
      if (next === 0 && p.teamId) {
        const t = teams.find((tm) => tm.id === p.teamId);
        news.push({
          id: `news_reinst_${week}_${p.id}`,
          week,
          category: 'SUSPENSION',
          headline: `${p.name} (${t?.abbr ?? 'FA'}) Reinstated`,
          detail: `${p.position} ${p.name} has completed his league suspension and is eligible to return to active duty.`,
          teamId: p.teamId,
        });
      }
      return {
        ...p,
        suspensionWeeks: next,
        suspensionReason: next === 0 ? undefined : p.suspensionReason,
      };
    }
    return p;
  });

  // 2. Roll for 1-2 new league-wide drug/off-field suspensions during regular season weeks
  if (week <= 17) {
    const candidates = updated.filter(
      (p) => p.teamId !== null && p.suspensionWeeks === 0 && p.discipline < 88 && p.ovr >= 76
    );
    // Pick up to 2 incidents per week weighted by low discipline
    const maxIncidents = Math.random() < 0.72 ? 1 : 2;
    for (let i = 0; i < maxIncidents; i++) {
      if (candidates.length === 0) break;
      const idx = Math.floor(Math.random() * candidates.length);
      const target = candidates[idx];
      // Higher chance if discipline is lower
      const risk = (95 - target.discipline) * 0.025;
      if (Math.random() < Math.max(0.25, risk)) {
        const spec = SUSPENSION_REASONS[Math.floor(Math.random() * SUSPENSION_REASONS.length)];
        const weeks = spec.minWks + Math.floor(Math.random() * (spec.maxWks - spec.minWks + 1));
        const team = teams.find((t) => t.id === target.teamId);
        updated = updated.map((p) =>
          p.id === target.id
            ? {
                ...p,
                suspensionWeeks: weeks,
                suspensionReason: spec.reason,
                totalSuspensions: p.totalSuspensions + 1,
              }
            : p
        );
        news.push({
          id: `news_susp_${week}_${target.id}`,
          week,
          category: 'SUSPENSION',
          headline: `NFL Suspends ${target.name} (${team?.abbr}) ${weeks} Games`,
          detail: `League office announced a ${weeks}-game suspension for ${target.position} ${target.name} citing a ${spec.reason}.`,
          teamId: target.teamId ?? undefined,
        });
      }
      candidates.splice(idx, 1);
    }
  }

  return { players: updated, news };
}

export interface InjurySpec {
  type: string;
  severity: InjurySeverity;
  minWks: number;
  maxWks: number;
}

export const INJURY_CATALOG: InjurySpec[] = [
  // Minor (1-2 weeks)
  { type: 'Hamstring Tightness', severity: 'Minor', minWks: 1, maxWks: 2 },
  { type: 'Turf Toe', severity: 'Minor', minWks: 1, maxWks: 2 },
  { type: 'Quad Contusion', severity: 'Minor', minWks: 1, maxWks: 1 },
  { type: 'Hip Pointer', severity: 'Minor', minWks: 1, maxWks: 2 },
  { type: 'Finger Sprain', severity: 'Minor', minWks: 1, maxWks: 1 },
  // Moderate (2-3 weeks)
  { type: 'Ankle Sprain', severity: 'Moderate', minWks: 2, maxWks: 3 },
  { type: 'Concussion Protocol', severity: 'Moderate', minWks: 1, maxWks: 3 },
  { type: 'Rib Contusion', severity: 'Moderate', minWks: 2, maxWks: 3 },
  { type: 'Shoulder AC Sprain', severity: 'Moderate', minWks: 2, maxWks: 3 },
  { type: 'Calf Strain', severity: 'Moderate', minWks: 2, maxWks: 3 },
  // Severe (4-8 weeks — IR Eligible!)
  { type: 'High Ankle Sprain', severity: 'Severe', minWks: 4, maxWks: 6 },
  { type: 'MCL Sprain', severity: 'Severe', minWks: 4, maxWks: 7 },
  { type: 'Fractured Clavicle', severity: 'Severe', minWks: 6, maxWks: 8 },
  { type: 'Meniscus Tear', severity: 'Severe', minWks: 5, maxWks: 8 },
  { type: 'Torn Labrum', severity: 'Severe', minWks: 5, maxWks: 8 },
  // Season-Ending (12-18 weeks — IR Eligible!)
  { type: 'Torn ACL', severity: 'Season-Ending', minWks: 14, maxWks: 18 },
  { type: 'Ruptured Achilles', severity: 'Season-Ending', minWks: 14, maxWks: 18 },
  { type: 'Torn Patellar Tendon', severity: 'Season-Ending', minWks: 12, maxWks: 16 },
  { type: 'Fractured Fibula', severity: 'Season-Ending', minWks: 10, maxWks: 14 },
];

export function rollInjurySpec(forceSeverity?: InjurySeverity): {
  type: string;
  severity: InjurySeverity;
  weeks: number;
} {
  let targetSeverity: InjurySeverity;
  if (forceSeverity) {
    targetSeverity = forceSeverity;
  } else {
    const r = Math.random();
    if (r < 0.34) targetSeverity = 'Minor';
    else if (r < 0.68) targetSeverity = 'Moderate';
    else if (r < 0.89) targetSeverity = 'Severe';
    else targetSeverity = 'Season-Ending';
  }
  const pool = INJURY_CATALOG.filter((s) => s.severity === targetSeverity);
  const spec = pool[Math.floor(Math.random() * pool.length)] ?? INJURY_CATALOG[0];
  const weeks = spec.minWks + Math.floor(Math.random() * (spec.maxWks - spec.minWks + 1));
  return { type: spec.type, severity: spec.severity, weeks };
}

export function rollMatchupInjury(params: {
  players: Player[];
  teams: Team[];
  homeTeamId: string;
  awayTeamId?: string;
  week: number;
  userTeamId?: string;
  autoCpuIR?: boolean;
  forceSeverity?: InjurySeverity;
  candidateIds?: string[];
}): {
  players: Player[];
  injuredPlayer?: Player;
  news?: NewsItem;
} {
  const {
    players,
    teams,
    homeTeamId,
    awayTeamId,
    week,
    userTeamId,
    autoCpuIR = true,
    forceSeverity,
    candidateIds,
  } = params;

  const candidateSet = candidateIds ? new Set(candidateIds) : null;
  const activeQbCounts = new Map<string, number>();
  for (const p of players) {
    if ((p.teamId === homeTeamId || p.teamId === awayTeamId) && p.position === 'QB' && !isPlayerUnavailable(p)) {
      activeQbCounts.set(p.teamId!, (activeQbCounts.get(p.teamId!) ?? 0) + 1);
    }
  }

  const eligible = players.filter((p) => {
    if (p.teamId !== homeTeamId && p.teamId !== awayTeamId) return false;
    if (isPlayerUnavailable(p)) return false;
    if (candidateSet && !candidateSet.has(p.id)) return false;
    if (p.position === 'QB' && (activeQbCounts.get(p.teamId!) ?? 0) <= 1) return false;
    if (p.position === 'K' || p.position === 'P') return false;
    return true;
  });

  if (eligible.length === 0) return { players };

  // Weight toward high-contact positions & older/lower-STR players
  const weighted: Player[] = [];
  for (const p of eligible) {
    const contactWt =
      p.position === 'RB' || p.position === 'LB' || p.position === 'WR' || p.position === 'DL' ? 3 : 2;
    const ageWt = p.age >= 30 ? 2 : 1;
    const totalWt = contactWt + ageWt;
    for (let k = 0; k < totalWt; k++) weighted.push(p);
  }

  const target = weighted[Math.floor(Math.random() * weighted.length)] ?? eligible[0];
  const spec = rollInjurySpec(forceSeverity);
  const isUser = Boolean(userTeamId && target.teamId === userTeamId);
  const placeOnIR = autoCpuIR && !isUser && spec.weeks >= 4;
  const team = teams.find((t) => t.id === target.teamId);

  const updatedTarget: Player = {
    ...target,
    injuryType: spec.type,
    injurySeverity: spec.severity,
    injuryWeeks: spec.weeks,
    onInjuredReserve: placeOnIR,
    irMinimumReturnWeeks: placeOnIR ? 4 : 0,
    totalInjuries: (target.totalInjuries ?? 0) + 1,
  };

  const nextPlayers = players.map((p) => (p.id === target.id ? updatedTarget : p));

  const irNote = placeOnIR
    ? ` Placed on Injured Reserve (min 4 weeks).`
    : spec.weeks >= 4 && isUser
      ? ` Severe injury — eligible to be placed on Injured Reserve (IR) in Roster & Cap.`
      : '';

  const news: NewsItem = {
    id: `news_inj_${week}_${target.id}_${Date.now()}`,
    week,
    category: 'INJURY',
    headline: `${team?.abbr ?? 'NFL'} Injury: ${target.position} ${target.name} Out ${spec.weeks}w (${spec.type})`,
    detail: `Severity: ${spec.severity} (${spec.weeks} week${spec.weeks === 1 ? '' : 's'}).${irNote}`,
    teamId: target.teamId ?? undefined,
  };

  return { players: nextPlayers, injuredPlayer: updatedTarget, news };
}

export function processWeeklyInjuries(
  week: number,
  players: Player[],
  teams: Team[],
  userTeamId: string,
  rollNewInjuries = true
): { players: Player[]; news: NewsItem[] } {
  const news: NewsItem[] = [];
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));

  // 1. Heal / decrement existing injuries and IR minimum-stay counters
  let updated = players.map((p) => {
    const curWks = p.injuryWeeks ?? 0;
    const curIrMin = p.irMinimumReturnWeeks ?? 0;
    if (curWks <= 0 && !p.onInjuredReserve) return p;

    const nextWks = Math.max(0, curWks - 1);
    const nextIrMin = p.onInjuredReserve ? Math.max(0, curIrMin - 1) : 0;
    const team = p.teamId ? teamMap.get(p.teamId) : undefined;
    const isUser = p.teamId === userTeamId;

    if (p.onInjuredReserve) {
      const wasReadyBefore = curWks === 0 && curIrMin === 0;
      const isReadyNow = nextWks === 0 && nextIrMin === 0;

      if (isReadyNow && !isUser) {
        // CPU team automatically activates player once healthy and 4-week IR minimum has elapsed
        if (p.ovr >= 82) {
          news.push({
            id: `news_ir_act_${week}_${p.id}`,
            week,
            category: 'INJURY',
            headline: `${team?.abbr ?? 'NFL'} Activate ${p.position} ${p.name} from IR`,
            detail: `Cleared following ${p.injuryType ?? 'injury'} recovery and mandatory IR stint.`,
            teamId: p.teamId ?? undefined,
          });
        }
        return {
          ...p,
          injuryWeeks: 0,
          injuryType: undefined,
          injurySeverity: undefined,
          onInjuredReserve: false,
          irMinimumReturnWeeks: 0,
        };
      }

      if (isReadyNow && isUser && !wasReadyBefore) {
        news.push({
          id: `news_ir_ready_${week}_${p.id}`,
          week,
          category: 'INJURY',
          headline: `${p.name} (${team?.abbr ?? 'TEAM'}) Cleared for IR Activation`,
          detail: `${p.position} ${p.name} has recovered from ${p.injuryType ?? 'injury'} and met the 4-week IR minimum. Activate in Roster & Cap.`,
          teamId: p.teamId ?? undefined,
        });
      }

      return {
        ...p,
        injuryWeeks: nextWks,
        irMinimumReturnWeeks: nextIrMin,
      };
    }

    // Standard non-IR injury recovery
    if (nextWks === 0) {
      if (isUser || p.ovr >= 83) {
        news.push({
          id: `news_heal_${week}_${p.id}`,
          week,
          category: 'INJURY',
          headline: `${p.name} (${team?.abbr ?? 'FA'}) Cleared to Play`,
          detail: `${p.position} ${p.name} has recovered from ${p.injuryType ?? 'an injury'} and is active.`,
          teamId: p.teamId ?? undefined,
        });
      }
      return {
        ...p,
        injuryWeeks: 0,
        injuryType: undefined,
        injurySeverity: undefined,
        irMinimumReturnWeeks: 0,
      };
    }

    return {
      ...p,
      injuryWeeks: nextWks,
    };
  });

  // 2. Roll 1-3 new weekly league-wide football injuries during active weeks
  if (rollNewInjuries && week <= 20) {
    const newCount = Math.random() < 0.45 ? 1 : Math.random() < 0.8 ? 2 : 3;
    const activeQbCounts = new Map<string, number>();
    for (const p of updated) {
      if (p.teamId && p.position === 'QB' && !isPlayerUnavailable(p)) {
        activeQbCounts.set(p.teamId, (activeQbCounts.get(p.teamId) ?? 0) + 1);
      }
    }

    const pickedTeams = new Set<string>();
    for (let i = 0; i < newCount; i++) {
      const pool = updated.filter((p) => {
        if (!p.teamId || isPlayerUnavailable(p)) return false;
        if (pickedTeams.has(p.teamId)) return false;
        if (p.position === 'K' || p.position === 'P') return false;
        if (p.position === 'QB' && (activeQbCounts.get(p.teamId) ?? 0) <= 1) return false;
        return p.ovr >= 74;
      });
      if (pool.length === 0) break;

      const target = pool[Math.floor(Math.random() * pool.length)];
      pickedTeams.add(target.teamId!);
      const spec = rollInjurySpec();
      const isUser = target.teamId === userTeamId;
      const placeOnIR = !isUser && spec.weeks >= 4;
      const team = teamMap.get(target.teamId!);

      updated = updated.map((p) =>
        p.id === target.id
          ? {
              ...p,
              injuryType: spec.type,
              injurySeverity: spec.severity,
              injuryWeeks: spec.weeks,
              onInjuredReserve: placeOnIR,
              irMinimumReturnWeeks: placeOnIR ? 4 : 0,
              totalInjuries: (p.totalInjuries ?? 0) + 1,
            }
          : p
      );

      const irSuffix = placeOnIR
        ? ' Placed on Injured Reserve (IR).'
        : spec.weeks >= 4 && isUser
          ? ' Severe injury — eligible for Injured Reserve (IR) in Roster & Cap.'
          : '';

      news.push({
        id: `news_inj_wk_${week}_${target.id}`,
        week,
        category: 'INJURY',
        headline: `${team?.abbr ?? 'NFL'} Injury: ${target.position} ${target.name} Out ${spec.weeks}w (${spec.type})`,
        detail: `${spec.severity} ${spec.type}.${irSuffix}`,
        teamId: target.teamId ?? undefined,
      });
    }
  }

  return { players: updated, news };
}

export function computeConferenceSeeds(teams: Team[], conference: 'AFC' | 'NFC'): PlayoffSeed[] {
  const confTeams = teams.filter((t) => t.conference === conference);
  const divisions: ('East' | 'North' | 'South' | 'West')[] = ['East', 'North', 'South', 'West'];

  const winPct = (t: Team) => {
    const g = t.wins + t.losses + t.ties;
    return g === 0 ? 0 : (t.wins + t.ties * 0.5) / g;
  };
  const sortTeams = (a: Team, b: Team) => {
    const diff = winPct(b) - winPct(a);
    if (Math.abs(diff) > 0.0001) return diff;
    return b.pf - b.pa - (a.pf - a.pa);
  };

  const divWinners: Team[] = divisions.map((div) => {
    return confTeams.filter((t) => t.division === div).sort(sortTeams)[0];
  });
  divWinners.sort(sortTeams);

  const winnerIds = new Set(divWinners.map((t) => t.id));
  const wildCards = confTeams.filter((t) => !winnerIds.has(t.id)).sort(sortTeams).slice(0, 3);

  const ordered = [...divWinners, ...wildCards];
  return ordered.map((t, idx) => ({
    seed: idx + 1,
    teamId: t.id,
    isDivisionWinner: idx < 4,
    recordLabel: `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ''}`,
  }));
}

export function generateWildCardGames(teams: Team[]): ScheduledGame[] {
  const afc = computeConferenceSeeds(teams, 'AFC');
  const nfc = computeConferenceSeeds(teams, 'NFC');
  const games: ScheduledGame[] = [];

  // #2 vs #7, #3 vs #6, #4 vs #5 (#1 gets bye)
  const pairs: [number, number][] = [
    [1, 6],
    [2, 5],
    [3, 4],
  ];

  pairs.forEach(([hi, lo], idx) => {
    games.push({
      id: `po_wc_afc_${idx}`,
      week: 19,
      homeTeamId: afc[hi].teamId,
      awayTeamId: afc[lo].teamId,
      played: false,
      homeScore: 0,
      awayScore: 0,
      isPlayoff: true,
      roundName: `AFC Wild Card (#${hi + 1} vs #${lo + 1})`,
    });
    games.push({
      id: `po_wc_nfc_${idx}`,
      week: 19,
      homeTeamId: nfc[hi].teamId,
      awayTeamId: nfc[lo].teamId,
      played: false,
      homeScore: 0,
      awayScore: 0,
      isPlayoff: true,
      roundName: `NFC Wild Card (#${hi + 1} vs #${lo + 1})`,
    });
  });

  return games;
}

export function generateNextPlayoffRound(
  week: number,
  teams: Team[],
  existingPlayoffGames: ScheduledGame[]
): ScheduledGame[] {
  const afcSeeds = computeConferenceSeeds(teams, 'AFC');
  const nfcSeeds = computeConferenceSeeds(teams, 'NFC');
  const seedMap = new Map<string, number>();
  afcSeeds.forEach((s) => seedMap.set(s.teamId, s.seed));
  nfcSeeds.forEach((s) => seedMap.set(s.teamId, s.seed));

  const winnerOf = (g: ScheduledGame) => (g.homeScore >= g.awayScore ? g.homeTeamId : g.awayTeamId);

  if (week === 20) {
    // Divisional Round: #1 seed + 3 WC winners per conference
    const buildConfDiv = (conf: 'AFC' | 'NFC', seeds: PlayoffSeed[]) => {
      const wcWinners = existingPlayoffGames
        .filter((g) => g.week === 19 && g.roundName?.startsWith(conf) && g.played)
        .map(winnerOf);
      const participants = [seeds[0].teamId, ...wcWinners].sort(
        (a, b) => (seedMap.get(a) ?? 9) - (seedMap.get(b) ?? 9)
      );
      if (participants.length < 4) return [];
      return [
        {
          id: `po_div_${conf.toLowerCase()}_1`,
          week: 20,
          homeTeamId: participants[0],
          awayTeamId: participants[3],
          played: false,
          homeScore: 0,
          awayScore: 0,
          isPlayoff: true,
          roundName: `${conf} Divisional`,
        },
        {
          id: `po_div_${conf.toLowerCase()}_2`,
          week: 20,
          homeTeamId: participants[1],
          awayTeamId: participants[2],
          played: false,
          homeScore: 0,
          awayScore: 0,
          isPlayoff: true,
          roundName: `${conf} Divisional`,
        },
      ] as ScheduledGame[];
    };
    return [...buildConfDiv('AFC', afcSeeds), ...buildConfDiv('NFC', nfcSeeds)];
  }

  if (week === 21) {
    const buildConfChamp = (conf: 'AFC' | 'NFC') => {
      const divWinners = existingPlayoffGames
        .filter((g) => g.week === 20 && g.roundName?.startsWith(conf) && g.played)
        .map(winnerOf)
        .sort((a, b) => (seedMap.get(a) ?? 9) - (seedMap.get(b) ?? 9));
      if (divWinners.length < 2) return [];
      return [
        {
          id: `po_conf_${conf.toLowerCase()}`,
          week: 21,
          homeTeamId: divWinners[0],
          awayTeamId: divWinners[1],
          played: false,
          homeScore: 0,
          awayScore: 0,
          isPlayoff: true,
          roundName: `${conf} Championship`,
        },
      ] as ScheduledGame[];
    };
    return [...buildConfChamp('AFC'), ...buildConfChamp('NFC')];
  }

  if (week === 22) {
    const afcChamp = existingPlayoffGames.find((g) => g.id === 'po_conf_afc' && g.played);
    const nfcChamp = existingPlayoffGames.find((g) => g.id === 'po_conf_nfc' && g.played);
    if (!afcChamp || !nfcChamp) return [];
    return [
      {
        id: 'po_superbowl',
        week: 22,
        homeTeamId: winnerOf(afcChamp),
        awayTeamId: winnerOf(nfcChamp),
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPlayoff: true,
        roundName: 'Super Bowl LXI',
      },
    ];
  }

  return [];
}

// ============================
// TRADES, COMBINE & NFL DRAFT
// ============================

export function ensureDraftPicks(
  teams: Team[],
  existingPicks: DraftPick[],
  upcomingDraftYear: number
): DraftPick[] {
  const years = [upcomingDraftYear, upcomingDraftYear + 1];
  const next = [...existingPicks];
  const existingKeys = new Set(
    existingPicks.map((p) => `${p.year}_${p.round}_${p.originalTeamId}`)
  );

  years.forEach((yr) => {
    teams.forEach((t) => {
      for (let r = 1; r <= 7; r++) {
        const key = `${yr}_${r}_${t.id}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          next.push({
            id: `pick_${yr}_r${r}_${t.id}`,
            year: yr,
            round: r,
            originalTeamId: t.id,
            ownerTeamId: t.id,
          });
        }
      }
    });
  });

  return next;
}

const POS_TRADE_WEIGHT: Record<Position, number> = {
  QB: 1.38,
  WR: 1.15,
  DL: 1.14,
  CB: 1.12,
  OL: 1.06,
  LB: 1.0,
  S: 0.96,
  TE: 0.95,
  RB: 0.88,
  K: 0.45,
  P: 0.35,
};

export function getPlayerTradeValue(p: Player): number {
  const base = Math.max(25, Math.pow(Math.max(1, p.ovr - 62), 1.85) * 4.2);
  const ageFactor =
    p.age <= 24 ? 1.24 : p.age <= 27 ? 1.12 : p.age <= 29 ? 0.96 : p.age <= 32 ? 0.72 : 0.45;
  const posMult = POS_TRADE_WEIGHT[p.position] ?? 1;
  const contractMult = p.salary > 35 && p.ovr < 88 ? 0.82 : p.salary < 8 && p.ovr >= 80 ? 1.15 : 1.0;
  const suspPenalty = p.suspensionWeeks > 0 ? 0.78 : 1.0;
  return Math.round(base * ageFactor * posMult * contractMult * suspPenalty);
}

export function getPickTradeValue(pick: DraftPick, teams: Team[], upcomingDraftYear: number): number {
  const roundBase: Record<number, number> = {
    1: 1250,
    2: 520,
    3: 245,
    4: 115,
    5: 62,
    6: 35,
    7: 18,
  };
  const base = roundBase[pick.round] ?? 18;
  const orig = teams.find((t) => t.id === pick.originalTeamId);
  let standingBonus = 1.0;
  if (orig) {
    const games = orig.wins + orig.losses + orig.ties;
    const winPct = games === 0 ? 0.5 : orig.wins / games;
    standingBonus = 1.28 - winPct * 0.52; // Worse teams = higher pick value
  }
  const yearDiscount = pick.year > upcomingDraftYear ? 0.84 : 1.0;
  return Math.round(base * standingBonus * yearDiscount);
}

export function evaluateTradeProposal(params: {
  userTeam: Team;
  partnerTeam: Team;
  userPlayers: Player[];
  partnerPlayers: Player[];
  userPicks: DraftPick[];
  partnerPicks: DraftPick[];
  allTeams: Team[];
  allPlayers: Player[];
  upcomingDraftYear: number;
}): {
  accepted: boolean;
  userTotalValue: number;
  partnerTotalValue: number;
  fairnessPct: number;
  capOkUser: boolean;
  capOkPartner: boolean;
  userNewCapSpace: number;
  partnerNewCapSpace: number;
  reason: string;
} {
  const {
    userTeam,
    partnerTeam,
    userPlayers,
    partnerPlayers,
    userPicks,
    partnerPicks,
    allTeams,
    allPlayers,
    upcomingDraftYear,
  } = params;

  const userTotalValue =
    userPlayers.reduce((s, p) => s + getPlayerTradeValue(p), 0) +
    userPicks.reduce((s, pk) => s + getPickTradeValue(pk, allTeams, upcomingDraftYear), 0);

  const partnerTotalValue =
    partnerPlayers.reduce((s, p) => s + getPlayerTradeValue(p), 0) +
    partnerPicks.reduce((s, pk) => s + getPickTradeValue(pk, allTeams, upcomingDraftYear), 0);

  const userPay = calculateTeamPayroll(userTeam, allPlayers);
  const partnerPay = calculateTeamPayroll(partnerTeam, allPlayers);

  const userOutSal = userPlayers.reduce((s, p) => s + p.salary, 0);
  const partnerOutSal = partnerPlayers.reduce((s, p) => s + p.salary, 0);

  const userNewCapSpace = Number((userPay.capSpace + userOutSal - partnerOutSal).toFixed(1));
  const partnerNewCapSpace = Number((partnerPay.capSpace + partnerOutSal - userOutSal).toFixed(1));

  const capOkUser = userNewCapSpace >= 0;
  const capOkPartner = partnerNewCapSpace >= 0;

  const hasAssetsBoth =
    userPlayers.length + userPicks.length > 0 && partnerPlayers.length + partnerPicks.length > 0;

  const fairnessPct =
    partnerTotalValue === 0 ? 0 : Math.round((userTotalValue / partnerTotalValue) * 100);

  if (!hasAssetsBoth) {
    return {
      accepted: false,
      userTotalValue,
      partnerTotalValue,
      fairnessPct,
      capOkUser,
      capOkPartner,
      userNewCapSpace,
      partnerNewCapSpace,
      reason: 'Select at least one player or draft pick on both sides.',
    };
  }

  if (!capOkUser) {
    return {
      accepted: false,
      userTotalValue,
      partnerTotalValue,
      fairnessPct,
      capOkUser,
      capOkPartner,
      userNewCapSpace,
      partnerNewCapSpace,
      reason: `${userTeam.abbr} would exceed the $301.2M salary cap by $${Math.abs(userNewCapSpace).toFixed(1)}M.`,
    };
  }

  if (!capOkPartner) {
    return {
      accepted: false,
      userTotalValue,
      partnerTotalValue,
      fairnessPct,
      capOkUser,
      capOkPartner,
      userNewCapSpace,
      partnerNewCapSpace,
      reason: `${partnerTeam.abbr} lacks cap space to absorb incoming salary ($${Math.abs(partnerNewCapSpace).toFixed(1)}M over).`,
    };
  }

  // CPU GM requires at least 95% value fairness (slightly tougher for top-tier QBs)
  const involvesFranchiseQb = partnerPlayers.some((p) => p.position === 'QB' && p.ovr >= 88);
  const requiredRatio = involvesFranchiseQb ? 1.08 : 0.95;

  if (userTotalValue >= partnerTotalValue * requiredRatio) {
    return {
      accepted: true,
      userTotalValue,
      partnerTotalValue,
      fairnessPct,
      capOkUser,
      capOkPartner,
      userNewCapSpace,
      partnerNewCapSpace,
      reason: `${partnerTeam.abbr} GM agrees to the deal! Value matches team evaluation.`,
    };
  }

  return {
    accepted: false,
    userTotalValue,
    partnerTotalValue,
    fairnessPct,
    capOkUser,
    capOkPartner,
    userNewCapSpace,
    partnerNewCapSpace,
    reason: involvesFranchiseQb
      ? `${partnerTeam.abbr} values their franchise QB higher — add a 1st-round pick or top starter.`
      : `${partnerTeam.abbr} declined (${fairnessPct}% value). Add draft capital or higher-rated talent.`,
  };
}

export function generateCpuTradeOffers(
  userTeam: Team,
  allTeams: Team[],
  allPlayers: Player[],
  draftPicks: DraftPick[],
  upcomingDraftYear: number
): CpuTradeOffer[] {
  const userRoster = getTeamRoster(userTeam.id, allPlayers, true).filter((p) => p.ovr >= 76);
  const userPicks = draftPicks.filter(
    (pk) => pk.ownerTeamId === userTeam.id && pk.year === upcomingDraftYear
  );
  const userPay = calculateTeamPayroll(userTeam, allPlayers);
  const others = allTeams.filter((t) => t.id !== userTeam.id);
  const offers: CpuTradeOffer[] = [];

  for (let i = 0; i < 6 && offers.length < 4; i++) {
    const partner = others[Math.floor(Math.random() * others.length)];
    if (!partner) continue;
    const partnerRoster = getTeamRoster(partner.id, allPlayers, true).filter((p) => p.ovr >= 78 && p.ovr <= 91);
    const partnerPicks = draftPicks.filter(
      (pk) => pk.ownerTeamId === partner.id && pk.year === upcomingDraftYear
    );
    const partnerPay = calculateTeamPayroll(partner, allPlayers);

    if (i % 2 === 0 && userRoster.length > 3 && partnerPicks.length > 0) {
      // CPU offers Draft Pick(s) for a User Starter
      const target = userRoster[1 + Math.floor(Math.random() * Math.min(8, userRoster.length - 1))];
      const tVal = getPlayerTradeValue(target);
      const bestPick =
        partnerPicks.find((pk) => getPickTradeValue(pk, allTeams, upcomingDraftYear) >= tVal * 0.85) ??
        partnerPicks[0];
      const extraPick = partnerPicks.find((pk) => pk.id !== bestPick.id && pk.round >= 2);
      const offerPicks =
        getPickTradeValue(bestPick, allTeams, upcomingDraftYear) < tVal * 0.9 && extraPick
          ? [bestPick, extraPick]
          : [bestPick];
      if (partnerPay.capSpace >= target.salary * 0.7) {
        offers.push({
          id: `offer_${Date.now()}_${i}`,
          partnerTeamId: partner.id,
          userPlayerIds: [target.id],
          userPickIds: [],
          partnerPlayerIds: [],
          partnerPickIds: offerPicks.map((p) => p.id),
          pitch: `${partner.city} wants ${target.position} ${target.name} (${target.ovr} OVR) for draft capital.`,
        });
      }
    } else if (partnerRoster.length > 3 && userPicks.length > 0) {
      // CPU offers a Veteran Starter for a User Draft Pick
      const pTarget = partnerRoster[Math.floor(Math.random() * Math.min(6, partnerRoster.length))];
      if (userPay.capSpace < pTarget.salary) continue;
      const pVal = getPlayerTradeValue(pTarget);
      const matchPick =
        userPicks.find((pk) => Math.abs(getPickTradeValue(pk, allTeams, upcomingDraftYear) - pVal) < 420) ??
        userPicks[0];
      offers.push({
        id: `offer_${Date.now()}_${i}`,
        partnerTeamId: partner.id,
        userPlayerIds: [],
        userPickIds: [matchPick.id],
        partnerPlayerIds: [pTarget.id],
        partnerPickIds: [],
        pitch: `${partner.abbr} shops ${pTarget.position} ${pTarget.name} (${pTarget.ovr} OVR, $${pTarget.salary}M) for your Rd ${matchPick.round} pick.`,
      });
    }
  }
  return offers;
}

const PROSPECT_FIRST = [
  'Cam', 'Shedeur', 'Travis', 'Abdul', 'Mason', 'Tetairoa', 'Ashton', 'Will',
  'Kelvin', 'Malaki', 'Mykel', 'Tyler', 'Luther', 'Jalon', 'Emeka', 'Omarion',
  'Jahdae', 'Nic', 'Derrick', 'Armand', 'Colston', 'Kenneth', 'TreVeyon', 'Donovan',
  'Jihaad', 'Benjamin', 'Xavier', 'Kaleb', 'Jayden', 'Trey', 'Carson', 'Gunnar',
  'Arch', 'Drew', 'Caleb', 'Dillon', 'Bryce', 'Jaxson', 'Riley', 'Quinn',
];
const PROSPECT_LAST = [
  'Ward', 'Sanders', 'Hunter', 'Carter', 'Graham', 'McMillan', 'Jeanty', 'Johnson',
  'Banks', 'Starks', 'Williams', 'Warren', 'Burden', 'Walker', 'Egbuka', 'Hampton',
  'Barron', 'Scourton', 'Harmon', 'Membou', 'Loveland', 'Grant', 'Henderson', 'Jackson',
  'Campbell', 'Morrison', 'Watts', 'Pearce', 'Higgins', 'Amos', 'Beck', 'Stockton',
  'Ewers', 'Allar', 'Milroe', 'Gabriel', 'Nussmeier', 'Dart', 'Howard', 'klubnik',
];
const COLLEGES = [
  'Alabama', 'Ohio State', 'Georgia', 'Texas', 'Michigan', 'LSU', 'Oregon', 'Penn State',
  'Clemson', 'Notre Dame', 'Miami', 'Tennessee', 'Ole Miss', 'Colorado', 'USC', 'Florida State',
  'Boise State', 'Arizona', 'Missouri', 'Texas A&M', 'Utah', 'Iowa', 'Washington', 'Oklahoma',
];

export function generateDraftClass(draftYear: number, count = 260): DraftProspect[] {
  const posPool: Position[] = [
    'QB', 'WR', 'DL', 'CB', 'OL', 'LB', 'RB', 'S', 'TE',
    'WR', 'DL', 'OL', 'CB', 'QB', 'LB', 'RB', 'DL', 'OL', 'WR', 'S', 'TE', 'CB', 'LB', 'K', 'P',
  ];

  const prospects: DraftProspect[] = [];
  for (let i = 0; i < count; i++) {
    const pos = posPool[i % posPool.length];
    const fn = PROSPECT_FIRST[(i * 7 + Math.floor(i / 29) + draftYear) % PROSPECT_FIRST.length];
    const lnRaw = PROSPECT_LAST[(i * 11 + Math.floor(i / 5) + draftYear) % PROSPECT_LAST.length];
    const ln = lnRaw.charAt(0).toUpperCase() + lnRaw.slice(1);
    const college = COLLEGES[(i * 5 + draftYear) % COLLEGES.length];
    const round =
      i < 32 ? 1 : i < 64 ? 2 : i < 96 ? 3 : i < 132 ? 4 : i < 168 ? 5 : i < 208 ? 6 : 7;

    const baseOvrByRound: Record<number, number> = {
      1: 79,
      2: 75,
      3: 72,
      4: 70,
      5: 68,
      6: 66,
      7: 64,
    };
    const trueOvr = Math.min(86, Math.max(61, baseOvrByRound[round] + Math.floor(Math.random() * 8) - 2));
    const potential: DraftProspect['potential'] =
      trueOvr >= 82 ? 'Superstar' : trueOvr >= 76 ? 'Star' : trueOvr >= 70 ? 'Starter' : 'Backup';

    const spdBase =
      pos === 'WR' || pos === 'CB' || pos === 'RB'
        ? 91
        : pos === 'S' || pos === 'LB' || pos === 'QB'
          ? 84
          : pos === 'TE'
            ? 83
            : pos === 'DL'
              ? 79
              : 69;
    const spd = Math.min(98, Math.max(62, spdBase + Math.floor(Math.random() * 9) - 4));
    const str = Math.min(
      97,
      Math.max(58, (pos === 'OL' || pos === 'DL' ? 87 : pos === 'LB' || pos === 'TE' ? 79 : 68) + Math.floor(Math.random() * 10) - 4)
    );
    const awr = Math.min(90, Math.max(65, trueOvr - 2 + Math.floor(Math.random() * 6)));

    // Combine measurables tied cleanly to physical ratings
    const fortyYard = Number((4.24 + (99 - spd) * 0.025 + Math.random() * 0.06).toFixed(2));
    const benchReps = Math.max(10, Math.round((str - 45) * 0.72 + Math.random() * 5));
    const verticalJump = Number((27 + (spd - 62) * 0.36 + Math.random() * 3).toFixed(1));
    const broadJump = Math.round(104 + (spd - 62) * 0.65 + Math.random() * 6);
    const threeCone = Number((6.58 + (99 - spd) * 0.022 + Math.random() * 0.08).toFixed(2));
    const combineGrade = Number((5.65 + (trueOvr - 66) * 0.068 + (Math.random() * 0.16 - 0.08)).toFixed(2));

    const lowRange = Math.max(63, trueOvr - (2 + Math.floor(Math.random() * 3)));
    const highRange = Math.min(90, trueOvr + (2 + Math.floor(Math.random() * 4)));

    prospects.push({
      id: `prosp_${draftYear}_${i + 1}`,
      name: `${fn} ${ln}`,
      position: pos,
      college,
      age: 21 + (i % 3),
      jersey: ((i * 7) % 90) + 1,
      projectedRound: round,
      trueOvr,
      scoutedRange: [lowRange, highRange],
      potential,
      spd,
      str,
      awr,
      thp: pos === 'QB' ? Math.min(97, 82 + Math.floor(Math.random() * 14)) : undefined,
      tha: pos === 'QB' ? Math.min(93, trueOvr + 2) : undefined,
      cth: ['WR', 'TE', 'RB'].includes(pos) ? Math.min(94, trueOvr + 3) : undefined,
      tkl: ['DL', 'LB', 'CB', 'S'].includes(pos) ? Math.min(93, trueOvr + 3) : undefined,
      fortyYard,
      benchReps,
      verticalJump,
      broadJump,
      threeCone,
      combineGrade,
      combineTested: false,
      scouted: false,
      watchlisted: false,
      draftedByTeamId: null,
    });
  }

  return prospects.sort((a, b) => b.combineGrade - a.combineGrade);
}

export function computeDraftOrder(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => {
    const ga = a.wins + a.losses + a.ties;
    const gb = b.wins + b.losses + b.ties;
    const wa = ga === 0 ? 0.5 : (a.wins + a.ties * 0.5) / ga;
    const wb = gb === 0 ? 0.5 : (b.wins + b.ties * 0.5) / gb;
    if (Math.abs(wa - wb) > 0.0001) return wa - wb; // worst team picks first
    return a.pf - a.pa - (b.pf - b.pa);
  });
}

export function buildRookieFromProspect(
  prospect: DraftProspect,
  teamId: string,
  round: number,
  draftYear?: number
): Player {
  const rookieSalaryByRound: Record<number, number> = {
    1: 7.4,
    2: 3.1,
    3: 1.7,
    4: 1.15,
    5: 0.95,
    6: 0.85,
    7: 0.8,
  };
  const sal = rookieSalaryByRound[round] ?? 0.8;
  return {
    id: `rookie_${prospect.id}`,
    name: prospect.name,
    position: prospect.position,
    teamId,
    age: prospect.age,
    jersey: prospect.jersey,
    ovr: prospect.trueOvr,
    spd: prospect.spd,
    str: prospect.str,
    awr: prospect.awr,
    thp: prospect.thp,
    tha: prospect.tha,
    cth: prospect.cth,
    tkl: prospect.tkl,
    salary: sal,
    yearsLeft: 4,
    askingPrice: Number((sal * 1.4).toFixed(1)),
    discipline: 90,
    suspensionWeeks: 0,
    totalSuspensions: 0,
    rookieSeasonYear: draftYear,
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
  };
}

export function buildTeamPosMaxMap(teamId: string, allPlayers: Player[]): Partial<Record<Position, number>> {
  const posMax: Partial<Record<Position, number>> = {};
  for (let i = 0; i < allPlayers.length; i++) {
    const p = allPlayers[i];
    if (p.teamId !== teamId || isPlayerUnavailable(p)) continue;
    const prev = posMax[p.position] ?? 0;
    if (p.ovr > prev) posMax[p.position] = p.ovr;
  }
  return posMax;
}

export function pickBestProspectFromPosMap(
  posMax: Partial<Record<Position, number>>,
  available: DraftProspect[]
): DraftProspect {
  let best = available[0];
  let bestScore = -1;
  for (let i = 0; i < available.length; i++) {
    const pr = available[i];
    const posBest = posMax[pr.position] ?? 65;
    const needBonus = posBest < 76 ? 5 : posBest < 81 ? 2 : 0;
    const score = pr.trueOvr + needBonus + (pr.position === 'QB' && posBest < 79 ? 4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = pr;
    }
  }
  return best;
}

export function pickBestProspectForCpu(
  team: Team,
  available: DraftProspect[],
  allPlayers: Player[]
): DraftProspect {
  return pickBestProspectFromPosMap(buildTeamPosMaxMap(team.id, allPlayers), available);
}

export const MAX_FRANCHISE_SEASONS = 100;

export const NFL_DRAFT_HOST_CITIES: DraftHostCity[] = [
  { city: 'Pittsburgh, PA', state: 'PA', venue: 'Point State Park & Acrisure Plaza', tagline: 'Steel City Three Rivers Stage' },
  { city: 'Green Bay, WI', state: 'WI', venue: 'Lambeau Field Titletown Theater', tagline: 'Historic Frozen Tundra Showcase' },
  { city: 'Detroit, MI', state: 'MI', venue: 'Campus Martius & Hart Plaza', tagline: 'Motor City Waterfront Stage' },
  { city: 'Nashville, TN', state: 'TN', venue: 'Lower Broadway & Nissan Riverfront', tagline: 'Music City Primetime Stage' },
  { city: 'Las Vegas, NV', state: 'NV', venue: 'Allegiant Plaza & Bellagio Stage', tagline: 'Desert Lights Draft Showcase' },
  { city: 'Kansas City, MO', state: 'MO', venue: 'Union Station & Liberty Memorial', tagline: 'Heartland Draft Theater' },
  { city: 'Cleveland, OH', state: 'OH', venue: 'Rock & Roll Hall of Fame Lakefront', tagline: 'North Coast Lakefront Stage' },
  { city: 'Chicago, IL', state: 'IL', venue: 'Grant Park Draft Town', tagline: 'Lake Michigan Skyline Stage' },
  { city: 'Philadelphia, PA', state: 'PA', venue: 'Ben Franklin Parkway Art Steps', tagline: 'City of Brotherly Love Stage' },
  { city: 'New Orleans, LA', state: 'LA', venue: 'Caesars Superdome & French Quarter', tagline: 'Crescent City Draft Festival' },
  { city: 'Dallas / Arlington, TX', state: 'TX', venue: 'AT&T Stadium Miller LiteHouse', tagline: 'Lone Star Showcase' },
  { city: 'Los Angeles, CA', state: 'CA', venue: 'SoFi Stadium Hollywood Park', tagline: 'West Coast Pavilion Stage' },
  { city: 'Atlanta, GA', state: 'GA', venue: 'Centennial Olympic Park', tagline: 'Peachtree Downtown Showcase' },
  { city: 'Miami, FL', state: 'FL', venue: 'Bayfront Park Biscayne Waterfront', tagline: 'South Beach Night Stage' },
  { city: 'Denver, CO', state: 'CO', venue: 'Civic Center Park Mile High', tagline: 'Rocky Mountain Draft Plaza' },
  { city: 'Seattle, WA', state: 'WA', venue: 'Lumen Field Elliott Bay Plaza', tagline: 'Emerald City Harbor Stage' },
];

export function pickNextDraftHost(prevCity: string | undefined, draftYear: number): DraftHostCity {
  const candidates = NFL_DRAFT_HOST_CITIES.filter((c) => c.city !== prevCity);
  const idx = (draftYear * 7 + Math.floor(Math.random() * candidates.length)) % candidates.length;
  return candidates[idx] ?? NFL_DRAFT_HOST_CITIES[0];
}

export const LEAGUE_PHASE_META: Record<
  LeaguePhase,
  { label: string; calendarWindow: string; summary: string }
> = {
  REGULAR_SEASON: {
    label: 'Regular Season',
    calendarWindow: 'September – Early January',
    summary: '18-week NFL regular season schedule, weekly practices, trades, and playoff race.',
  },
  PLAYOFFS: {
    label: 'NFL Playoffs & Super Bowl',
    calendarWindow: 'Mid January – Early February',
    summary: 'Wild Card, Divisional, Conference Championships, and the Super Bowl (Pro Bowl game retired; Pro Bowl honors awarded).',
  },
  OFFSEASON_POST_SB: {
    label: 'Free Agency Opens (Post-Super Bowl)',
    calendarWindow: 'Mid February',
    summary: 'Super Bowl complete — Free Agency begins immediately! Retirements, Pro Bowl selections, and 5-year Hall of Fame ballot open.',
  },
  COMBINE_MID_MARCH: {
    label: 'NFL Scouting Combine',
    calendarWindow: 'March (Indianapolis)',
    summary: 'Prospects run the 40-yard dash, bench press, and agility drills ahead of the Draft.',
  },
  DRAFT_LATE_APRIL: {
    label: 'NFL Draft',
    calendarWindow: 'Late April (Rotating Host City)',
    summary: '7-Round NFL Draft hosted in rotating NFL cities. Draft future franchise cornerstones.',
  },
  FISCAL_YEAR_JUNE_1: {
    label: 'League Fiscal Year Start',
    calendarWindow: 'June 1',
    summary: 'New NFL fiscal year begins June 1: cap space resets, dead money clears, and expansion clubs debut.',
  },
  TRAINING_CAMP_JULY: {
    label: 'NFL Training Camp',
    calendarWindow: 'July',
    summary: 'June 1 Fiscal Year active. Rookies and veterans report to July Training Camp for padded practices and depth chart battles.',
  },
  PRESEASON: {
    label: 'Exhibition Preseason (4 Weeks)',
    calendarWindow: 'August (3 Games + Week 4 Bye)',
    summary: '4-week exhibition slate: 3 live preseason games followed by a league-wide Week 4 Bye before Regular Season Kickoff.',
  },
  SPRING_PRACTICE: {
    label: 'NCAA Spring Practice & Spring Game',
    calendarWindow: 'March – April (Spring Camp)',
    summary: 'Incoming recruiting commits are held off the active roster until Spring Practice and the Annual Spring Game are completed.',
  },
};

export function createEmptyCareerStats(): CareerStatTotals {
  return {
    seasonsPlayed: 0,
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
    rings: 0,
    proBowls: 0,
  };
}

export function resetPlayerSeasonStats(players: Player[]): Player[] {
  return players.map((p) => ({
    ...p,
    injuryWeeks: 0,
    injuryType: undefined,
    injurySeverity: undefined,
    onInjuredReserve: false,
    irMinimumReturnWeeks: 0,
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
  }));
}

export function selectProBowlClass(
  teams: Team[],
  players: Player[],
  _seasonYear: number
): ProBowlSelection[] {
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));

  const formatStatLine = (p: Player): string => {
    if (p.position === 'QB') {
      return `${p.stats.passYards} YDS · ${p.stats.passTD} TD`;
    }
    if (p.position === 'RB') {
      return `${p.stats.rushYards} RUSH · ${p.stats.rushTD} TD`;
    }
    if (p.position === 'WR' || p.position === 'TE') {
      return `${p.stats.receptions} REC · ${p.stats.recYards} YDS`;
    }
    if (p.position === 'K') {
      return `${p.stats.fgMade}/${p.stats.fgAtt} FG`;
    }
    if (p.position === 'DL' || p.position === 'LB') {
      return `${p.stats.tackles} TKL · ${p.stats.sacks} SCK`;
    }
    if (p.position === 'CB' || p.position === 'S') {
      return `${p.stats.tackles} TKL · ${p.stats.defInt} INT`;
    }
    return `${p.ovr} OVR Anchor`;
  };

  const scorePlayerForProBowl = (p: Player): number => {
    const s = p.stats;
    if (p.position === 'QB') return p.ovr * 2 + s.passYards * 0.02 + s.passTD * 2.4 - s.interceptions * 1.5;
    if (p.position === 'RB') return p.ovr * 2 + s.rushYards * 0.04 + s.rushTD * 3.5;
    if (p.position === 'WR' || p.position === 'TE') return p.ovr * 2 + s.recYards * 0.04 + s.recTD * 3.5;
    if (p.position === 'DL' || p.position === 'LB') return p.ovr * 2 + s.tackles * 0.45 + s.sacks * 4.5;
    if (p.position === 'CB' || p.position === 'S') return p.ovr * 2 + s.tackles * 0.35 + s.defInt * 8;
    if (p.position === 'K') return p.ovr * 2 + s.fgMade * 1.5;
    return p.ovr * 2;
  };

  const slots: { pos: Position; count: number }[] = [
    { pos: 'QB', count: 2 },
    { pos: 'RB', count: 2 },
    { pos: 'WR', count: 3 },
    { pos: 'TE', count: 1 },
    { pos: 'OL', count: 2 },
    { pos: 'DL', count: 2 },
    { pos: 'LB', count: 2 },
    { pos: 'CB', count: 2 },
    { pos: 'S', count: 1 },
    { pos: 'K', count: 1 },
  ];

  const selections: ProBowlSelection[] = [];
  (['AFC', 'NFC'] as Conference[]).forEach((conf) => {
    const confPlayers = players.filter((p) => {
      if (!p.teamId) return false;
      const t = teamMap.get(p.teamId);
      return t?.conference === conf;
    });

    slots.forEach(({ pos, count }) => {
      const top = confPlayers
        .filter((p) => p.position === pos)
        .sort((a, b) => scorePlayerForProBowl(b) - scorePlayerForProBowl(a))
        .slice(0, count);

      top.forEach((p) => {
        const tm = teamMap.get(p.teamId!)!;
        selections.push({
          playerId: p.id,
          playerName: p.name,
          position: p.position,
          teamId: tm.id,
          teamAbbr: tm.abbr,
          conference: conf,
          ovr: p.ovr,
          statSummary: formatStatLine(p),
        });
      });
    });
  });

  return selections;
}

export function generatePreseasonSchedule(teams: Team[]): ScheduledGame[] {
  const ids = teams.map((t) => t.id);
  const schedule: ScheduledGame[] = [];

  // 3 Exhibition weeks (Week 1, Week 2, Week 3). Week 4 is a league-wide Bye Week for all teams!
  for (let w = 1; w <= 3; w++) {
    const rotated = [...ids];
    for (let s = 0; s < w * 3 + 1; s++) {
      const first = rotated.shift();
      if (first) rotated.push(first);
    }
    const used = new Set<string>();
    let gNum = 1;
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i];
      if (used.has(a)) continue;
      let opp = rotated.find((b) => b !== a && !used.has(b));
      if (!opp) {
        opp = ids.find((b) => b !== a) ?? ids[0];
      }
      used.add(a);
      used.add(opp);
      const homeId = (i + w) % 2 === 0 ? a : opp;
      const awayId = homeId === a ? opp : a;
      schedule.push({
        id: `pre_w${w}_g${gNum++}_${homeId}_${awayId}`,
        week: w,
        homeTeamId: homeId,
        awayTeamId: awayId,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPreseason: true,
        roundName: `Exhibition Week ${w}`,
      });
    }
  }

  return schedule;
}

export function computeHofScore(player: Player, career: CareerStatTotals): number {
  const peak = player.peakOvr ?? player.ovr;
  let statScore = 0;
  if (player.position === 'QB') {
    statScore = career.passYards / 750 + career.passTD * 0.45 - career.interceptions * 0.2;
  } else if (player.position === 'RB') {
    statScore = career.rushYards / 220 + career.rushTD * 0.9 + career.recYards / 450;
  } else if (player.position === 'WR' || player.position === 'TE') {
    statScore = career.recYards / 240 + career.recTD * 0.9 + career.receptions / 28;
  } else if (player.position === 'K' || player.position === 'P') {
    statScore = career.fgMade * 0.35;
  } else {
    statScore = career.tackles / 18 + career.sacks * 1.4 + career.defInt * 2.5;
  }
  const peakBonus = Math.max(0, peak - 78) * 3.1;
  const longevity = career.seasonsPlayed * 2.1;
  const ringBonus = career.rings * 14;
  const proBowlBonus = (career.proBowls ?? 0) * 7;
  const awardBonus =
    (career.mvps ?? 0) * 18 +
    ((career.opoy ?? 0) + (career.dpoy ?? 0)) * 12 +
    (career.roys ?? 0) * 7 +
    (career.cpoy ?? 0) * 9;
  return Math.round(statScore + peakBonus + longevity + ringBonus + proBowlBonus + awardBonus);
}

export function foldSeasonAndProcessRetirements(params: {
  players: Player[];
  teams: Team[];
  retiredPlayers: RetiredPlayer[];
  seasonYear: number;
  championTeamId?: string;
  proBowlPlayerIds?: string[];
  releaseExpiringContracts?: boolean;
  keepSeasonStats?: boolean;
}): {
  players: Player[];
  retiredPlayers: RetiredPlayer[];
  newlyRetired: RetiredPlayer[];
  newlyInducted: RetiredPlayer[];
  freeAgentsReleasedCount: number;
  news: NewsItem[];
} {
  const {
    players,
    teams,
    retiredPlayers,
    seasonYear,
    championTeamId,
    proBowlPlayerIds = [],
    releaseExpiringContracts = true,
    keepSeasonStats = false,
  } = params;
  const teamAbbrMap = new Map<string, string>();
  teams.forEach((t) => teamAbbrMap.set(t.id, t.abbr));
  const proBowlSet = new Set(proBowlPlayerIds);

  const keptPlayers: Player[] = [];
  const newlyRetired: RetiredPlayer[] = [];
  let freeAgentsReleasedCount = 0;

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const prevCareer = p.careerStats ?? createEmptyCareerStats();
    const wonRing = Boolean(championTeamId && p.teamId === championTeamId);
    const madeProBowl = proBowlSet.has(p.id);
    const updatedCareer: CareerStatTotals = {
      seasonsPlayed: prevCareer.seasonsPlayed + (p.stats.gamesPlayed > 0 || p.teamId ? 1 : 0),
      gamesPlayed: prevCareer.gamesPlayed + p.stats.gamesPlayed,
      passYards: prevCareer.passYards + p.stats.passYards,
      passTD: prevCareer.passTD + p.stats.passTD,
      completions: (prevCareer.completions ?? 0) + p.stats.completions,
      attempts: (prevCareer.attempts ?? 0) + p.stats.attempts,
      interceptions: prevCareer.interceptions + p.stats.interceptions,
      rushYards: prevCareer.rushYards + p.stats.rushYards,
      rushTD: prevCareer.rushTD + p.stats.rushTD,
      recYards: prevCareer.recYards + p.stats.recYards,
      recTD: prevCareer.recTD + p.stats.recTD,
      receptions: prevCareer.receptions + p.stats.receptions,
      tackles: prevCareer.tackles + p.stats.tackles,
      sacks: prevCareer.sacks + p.stats.sacks,
      defInt: prevCareer.defInt + p.stats.defInt,
      fgMade: prevCareer.fgMade + p.stats.fgMade,
      fgAtt: prevCareer.fgAtt + p.stats.fgAtt,
      fumbles: prevCareer.fumbles + p.stats.fumbles,
      rings: prevCareer.rings + (wonRing ? 1 : 0),
      proBowls: (prevCareer.proBowls ?? 0) + (madeProBowl ? 1 : 0),
    };

    const nextAge = p.age + 1;
    const peakOvr = Math.max(p.peakOvr ?? p.ovr, p.ovr);

    // Determine retirement threshold by position
    let retireThreshold = 34;
    if (p.position === 'QB' || p.position === 'K' || p.position === 'P') retireThreshold = 38;
    else if (p.position === 'RB') retireThreshold = 31;
    else if (p.position === 'WR' || p.position === 'CB') retireThreshold = 33;

    let retireChance = 0;
    if (nextAge >= retireThreshold + 4) retireChance = 1;
    else if (nextAge >= retireThreshold) {
      retireChance = 0.28 + (nextAge - retireThreshold) * 0.22 - (p.ovr >= 88 ? 0.14 : 0);
    } else if (!p.teamId && nextAge >= 31 && p.ovr < 74) {
      retireChance = 0.65;
    }

    if (Math.random() < retireChance) {
      const hofScore = computeHofScore({ ...p, peakOvr }, updatedCareer);
      if (peakOvr >= 76 || updatedCareer.seasonsPlayed >= 3) {
        newlyRetired.push({
          id: p.id,
          name: p.name,
          position: p.position,
          lastTeamId: p.teamId,
          lastTeamAbbr: p.teamId ? teamAbbrMap.get(p.teamId) ?? 'NFL' : 'FA',
          retiredAge: p.age,
          retiredSeasonYear: seasonYear,
          eligibleSeasonYear: seasonYear + 5, // Mandatory 5-year retirement wait for Hall of Fame
          peakOvr,
          hofScore,
          careerStats: updatedCareer,
          isHallOfFamer: false,
        });
      }
      continue;
    }

    // Age progression / regression
    let ovrDelta = 0;
    if (nextAge <= 25) ovrDelta = Math.random() < 0.62 ? 1 : 0;
    else if (nextAge >= 31) ovrDelta = Math.random() < 0.68 ? -1 - (nextAge >= 34 ? 1 : 0) : 0;

    const nextOvr = Math.max(64, Math.min(99, p.ovr + ovrDelta));

    // Contract expiration -> Free Agency begins immediately after Super Bowl!
    let nextTeamId = p.teamId;
    let nextYearsLeft = Math.max(1, p.yearsLeft - 1);
    let nextAsking = p.askingPrice;
    if (releaseExpiringContracts && p.teamId && p.yearsLeft <= 1) {
      // Keep top-tier 90+ franchise cornerstones on franchise tag / extension 65% of the time; others test Free Agency!
      const franchiseKeepChance = p.ovr >= 91 ? 0.72 : p.ovr >= 85 ? 0.45 : 0.25;
      if (Math.random() > franchiseKeepChance) {
        nextTeamId = null;
        nextYearsLeft = 1;
        nextAsking = Math.max(1.2, Number((p.salary * (nextOvr >= 84 ? 1.05 : 0.88)).toFixed(1)));
        freeAgentsReleasedCount++;
      } else {
        nextYearsLeft = 2;
      }
    }

    keptPlayers.push({
      ...p,
      teamId: nextTeamId,
      age: nextAge,
      ovr: nextOvr,
      peakOvr: Math.max(peakOvr, nextOvr),
      yearsLeft: nextYearsLeft,
      askingPrice: nextAsking,
      suspensionWeeks: 0,
      suspensionReason: undefined,
      injuryWeeks: 0,
      injuryType: undefined,
      injurySeverity: undefined,
      onInjuredReserve: false,
      irMinimumReturnWeeks: 0,
      careerStats: updatedCareer,
      stats: keepSeasonStats
        ? p.stats
        : {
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
    });
  }

  // Ensure every team maintains minimum positional depth across 100 seasons (UDFA replacements)
  const requiredSlots: { pos: Position; minCount: number; baseOvr: number }[] = [
    { pos: 'QB', minCount: 2, baseOvr: 73 },
    { pos: 'RB', minCount: 2, baseOvr: 74 },
    { pos: 'WR', minCount: 3, baseOvr: 74 },
    { pos: 'TE', minCount: 1, baseOvr: 73 },
    { pos: 'OL', minCount: 4, baseOvr: 74 },
    { pos: 'DL', minCount: 3, baseOvr: 74 },
    { pos: 'LB', minCount: 2, baseOvr: 74 },
    { pos: 'CB', minCount: 2, baseOvr: 74 },
    { pos: 'S', minCount: 2, baseOvr: 73 },
    { pos: 'K', minCount: 1, baseOvr: 74 },
  ];

  const teamPosCounts = new Map<string, Partial<Record<Position, number>>>();
  for (let i = 0; i < keptPlayers.length; i++) {
    const p = keptPlayers[i];
    if (!p.teamId) continue;
    let counts = teamPosCounts.get(p.teamId);
    if (!counts) {
      counts = {};
      teamPosCounts.set(p.teamId, counts);
    }
    counts[p.position] = (counts[p.position] ?? 0) + 1;
  }

  let udfaCounter = 1;
  for (const t of teams) {
    const counts = teamPosCounts.get(t.id) ?? {};
    for (const req of requiredSlots) {
      let have = counts[req.pos] ?? 0;
      while (have < req.minCount) {
        const fn = EXPANSION_FIRST_NAMES[(udfaCounter * 7 + t.abbr.charCodeAt(0)) % EXPANSION_FIRST_NAMES.length];
        const ln = EXPANSION_LAST_NAMES[(udfaCounter * 11 + have) % EXPANSION_LAST_NAMES.length];
        const ovr = req.baseOvr + (udfaCounter % 4);
        keptPlayers.push({
          id: `udfa_${seasonYear}_${t.abbr}_${req.pos}_${udfaCounter++}`,
          name: `${fn} ${ln}`,
          position: req.pos,
          teamId: t.id,
          age: 22 + (udfaCounter % 3),
          jersey: ((udfaCounter * 13) % 89) + 10,
          ovr,
          peakOvr: ovr,
          spd: req.pos === 'OL' || req.pos === 'DL' ? 72 : 86,
          str: req.pos === 'OL' || req.pos === 'DL' ? 85 : 72,
          awr: ovr - 2,
          salary: 0.9,
          yearsLeft: 2,
          askingPrice: 1.0,
          discipline: 88,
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
          careerStats: createEmptyCareerStats(),
        });
        have++;
      }
    }
  }

  // Evaluate Hall of Fame eligibility (strictly requires 5+ years of retirement!)
  const inductionYear = seasonYear + 1;
  const allRetiredCombined = [...newlyRetired, ...retiredPlayers];
  const eligibleCandidates = allRetiredCombined
    .filter((r) => !r.isHallOfFamer && inductionYear >= r.eligibleSeasonYear && r.hofScore >= 115)
    .sort((a, b) => b.hofScore - a.hofScore)
    .slice(0, 4); // Up to 4 committee inductees per year

  const inductedIds = new Set(eligibleCandidates.map((c) => c.id));
  const newlyInducted: RetiredPlayer[] = [];

  const updatedRetired = allRetiredCombined
    .map((r) => {
      if (inductedIds.has(r.id)) {
        const inducted: RetiredPlayer = {
          ...r,
          isHallOfFamer: true,
          hofInductedYear: inductionYear,
        };
        newlyInducted.push(inducted);
        return inducted;
      }
      return r;
    })
    // Keep storage lean across 100 seasons: keep all HOFers + anyone within 6 years + top 150 retirees
    .filter(
      (r, idx) =>
        r.isHallOfFamer ||
        inductionYear - r.retiredSeasonYear <= 6 ||
        (r.hofScore >= 90 && idx < 180)
    );

  const news: NewsItem[] = [];
  if (freeAgentsReleasedCount > 0) {
    news.push({
      id: `news_fa_open_${seasonYear}`,
      week: 1,
      category: 'FREE_AGENCY',
      headline: `Free Agency Opens: ${freeAgentsReleasedCount} Expiring Veterans Hit the Market`,
      detail: 'Post-Super Bowl Free Agency is live! Sign unrestricted free agents before the March Combine and Draft.',
    });
  }

  if (newlyInducted.length > 0) {
    news.push({
      id: `news_hof_class_${inductionYear}`,
      week: 1,
      category: 'HALL_OF_FAME',
      headline: `${inductionYear} Pro Football Hall of Fame Class Elected!`,
      detail: `After completing the mandatory 5-year retirement wait: ${newlyInducted
        .map((c) => `${c.name} (${c.position})`)
        .join(', ')} enter Canton.`,
    });
  }

  const starRetirees = newlyRetired.filter((r) => r.peakOvr >= 86).slice(0, 4);
  if (starRetirees.length > 0) {
    news.push({
      id: `news_ret_${seasonYear}`,
      week: 1,
      category: 'HALL_OF_FAME',
      headline: `${seasonYear} Post-Super Bowl Retirements Announced`,
      detail: `${starRetirees
        .map((r) => `${r.name} (${r.position}, ${r.lastTeamAbbr})`)
        .join(', ')} retire. Hall of Fame eligible in ${seasonYear + 5}.`,
    });
  }

  return {
    players: keptPlayers,
    retiredPlayers: updatedRetired,
    newlyRetired,
    newlyInducted,
    freeAgentsReleasedCount,
    news,
  };
}

export interface HalftimeStarArtist {
  name: string;
  genre: string;
  popularity: number;
  signatureSong: string;
}

export const HALFTIME_STAR_POOL: HalftimeStarArtist[] = [
  { name: 'Kendrick Cole', genre: 'Hip-Hop', popularity: 98, signatureSong: 'Stadium Crown' },
  { name: 'Aurelia Vane', genre: 'Pop / Synth', popularity: 97, signatureSong: 'Neon Midnight' },
  { name: 'The Iron Silhouettes', genre: 'Arena Rock', popularity: 94, signatureSong: 'Thunder Over Canton' },
  { name: 'Dante Vega', genre: 'R&B / Soul', popularity: 95, signatureSong: 'Gold Lights' },
  { name: 'Sierra K.', genre: 'Pop / Dance', popularity: 96, signatureSong: 'Fourth Quarter Fire' },
  { name: 'Colton Mercer', genre: 'Modern Country', popularity: 92, signatureSong: 'Friday Dust & Glory' },
  { name: 'Zaylen Cross', genre: 'Trap / Hip-Hop', popularity: 95, signatureSong: 'Diamond Endzone' },
  { name: 'Nova Eclipse', genre: 'Electronic / Pop', popularity: 93, signatureSong: 'Laser Horizon' },
  { name: 'Jaxon Vance & Brass', genre: 'Funk / Brass', popularity: 91, signatureSong: 'Louisiana Heat' },
  { name: 'Elena Solis', genre: 'Latin Pop', popularity: 96, signatureSong: 'Ritmo Mundial' },
  { name: 'Kairo Sterling', genre: 'R&B / Pop', popularity: 94, signatureSong: 'Champagne Confetti' },
  { name: 'Velvet Riot', genre: 'Alternative Rock', popularity: 90, signatureSong: 'Echoes in the Dome' },
  { name: 'Maya Lin-Reyes', genre: 'Pop / Orchestral', popularity: 93, signatureSong: 'Skyline Anthem' },
  { name: 'Big Atlas', genre: 'Southern Hip-Hop', popularity: 94, signatureSong: '808 Touchdown' },
];

export const HALFTIME_STAGE_THEMES = [
  '360° Pyro & Synchronized Drone Dome',
  'Retro Gold Marching Band & Brass',
  'Floating Midfield LED Prism Stage',
  'Symphonic Strings & Hologram Horizon',
  'Midnight Neon Laser Extravaganza',
];

export function generateRandomHalftimeShow(seasonYear: number, locked = false): HalftimeShowConfig {
  const pool = [...HALFTIME_STAR_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const headliner = pool[0];
  const guest1 = pool[1];
  const guest2 = pool[2];
  const stageTheme = HALFTIME_STAGE_THEMES[Math.floor(Math.random() * HALFTIME_STAGE_THEMES.length)];
  const avgPop = (headliner.popularity + guest1.popularity + guest2.popularity) / 3;
  const ratingBoost = Math.round((avgPop - 85) * 0.9);
  const projectedViewersM = Number((112 + (avgPop - 88) * 2.4 + Math.random() * 6).toFixed(1));

  return {
    seasonYear,
    headliner: headliner.name,
    headlinerGenre: headliner.genre,
    guestStars: [guest1.name, guest2.name],
    stageTheme,
    ratingBoost,
    projectedViewersM,
    locked,
  };
}

export interface TeamSeasonRanking {
  team: Team;
  gp: number;
  winPct: number;
  ovrRating: number;
  offRating: number;
  defRating: number;
  offRank: number;
  defRank: number;
  ovrRank: number;
  pf: number;
  pa: number;
  diff: number;
  ppg: number;
  papg: number;
  passYds: number;
  rushYds: number;
  totalYds: number;
  offYpg: number;
  passYpg: number;
  rushYpg: number;
  passTD: number;
  rushTD: number;
  passYdsAllowed: number;
  rushYdsAllowed: number;
  totalYdsAllowed: number;
  defYpg: number;
  defPassYpg: number;
  defRushYpg: number;
  boxGamesDefended: number;
  sacks: number;
  takeaways: number;
}

export function computeLeagueTeamRankings(
  teams: Team[],
  players: Player[],
  schedule: ScheduledGame[]
): TeamSeasonRanking[] {
  const playerTeamMap = new Map<string, string>();
  const offTotals = new Map<
    string,
    {
      passYds: number;
      rushYds: number;
      passTD: number;
      rushTD: number;
      sacks: number;
      takeaways: number;
    }
  >();
  const defAllowed = new Map<
    string,
    {
      passYdsAllowed: number;
      rushYdsAllowed: number;
      boxGamesDefended: number;
    }
  >();

  for (let i = 0; i < teams.length; i++) {
    const id = teams[i].id;
    offTotals.set(id, {
      passYds: 0,
      rushYds: 0,
      passTD: 0,
      rushTD: 0,
      sacks: 0,
      takeaways: 0,
    });
    defAllowed.set(id, {
      passYdsAllowed: 0,
      rushYdsAllowed: 0,
      boxGamesDefended: 0,
    });
  }

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (!p.teamId) continue;
    playerTeamMap.set(p.id, p.teamId);
    const agg = offTotals.get(p.teamId);
    if (!agg) continue;
    agg.passYds += p.stats.passYards;
    agg.rushYds += p.stats.rushYards;
    agg.passTD += p.stats.passTD;
    agg.rushTD += p.stats.rushTD;
    agg.sacks += p.stats.sacks;
    agg.takeaways += p.stats.defInt;
  }

  for (let i = 0; i < schedule.length; i++) {
    const g = schedule[i];
    if (!g.played || g.isPreseason || !g.boxScore) continue;
    let awayPass = 0;
    let awayRush = 0;
    let homePass = 0;
    let homeRush = 0;

    const entries = Object.values(g.boxScore);
    for (let j = 0; j < entries.length; j++) {
      const e = entries[j];
      const tid = playerTeamMap.get(e.playerId);
      if (tid === g.awayTeamId) {
        awayPass += e.passYds;
        awayRush += e.rushYds;
      } else if (tid === g.homeTeamId) {
        homePass += e.passYds;
        homeRush += e.rushYds;
      }
    }

    const homeDef = defAllowed.get(g.homeTeamId);
    if (homeDef) {
      homeDef.passYdsAllowed += awayPass;
      homeDef.rushYdsAllowed += awayRush;
      homeDef.boxGamesDefended += 1;
    }
    const awayDef = defAllowed.get(g.awayTeamId);
    if (awayDef) {
      awayDef.passYdsAllowed += homePass;
      awayDef.rushYdsAllowed += homeRush;
      awayDef.boxGamesDefended += 1;
    }
  }

  const rows: TeamSeasonRanking[] = teams.map((team) => {
    const agg = offTotals.get(team.id)!;
    const defAgg = defAllowed.get(team.id)!;
    const gp = team.wins + team.losses + team.ties;
    const winPct = gp > 0 ? (team.wins + team.ties * 0.5) / gp : 0;
    const rat = getTeamRatings(team, players);
    const totalYds = agg.passYds + agg.rushYds;
    const totalYdsAllowed = defAgg.passYdsAllowed + defAgg.rushYdsAllowed;
    const bg = defAgg.boxGamesDefended;

    return {
      team,
      gp,
      winPct,
      ovrRating: rat.ovr,
      offRating: rat.off,
      defRating: rat.def,
      offRank: 1,
      defRank: 1,
      ovrRank: 1,
      pf: team.pf,
      pa: team.pa,
      diff: team.pf - team.pa,
      ppg: gp > 0 ? team.pf / gp : 0,
      papg: gp > 0 ? team.pa / gp : 0,
      passYds: agg.passYds,
      rushYds: agg.rushYds,
      totalYds,
      offYpg: gp > 0 ? totalYds / gp : 0,
      passYpg: gp > 0 ? agg.passYds / gp : 0,
      rushYpg: gp > 0 ? agg.rushYds / gp : 0,
      passTD: agg.passTD,
      rushTD: agg.rushTD,
      passYdsAllowed: defAgg.passYdsAllowed,
      rushYdsAllowed: defAgg.rushYdsAllowed,
      totalYdsAllowed,
      defYpg: bg > 0 ? totalYdsAllowed / bg : 0,
      defPassYpg: bg > 0 ? defAgg.passYdsAllowed / bg : 0,
      defRushYpg: bg > 0 ? defAgg.rushYdsAllowed / bg : 0,
      boxGamesDefended: bg,
      sacks: agg.sacks,
      takeaways: agg.takeaways,
    };
  });

  const anyPlayed = rows.some((r) => r.gp > 0);

  // Rank Offense (#1 = highest PPG / total YPG, or highest OFF OVR pre-kickoff)
  const offOrder = [...rows].sort((a, b) => {
    if (!anyPlayed) {
      return b.offRating - a.offRating || b.ovrRating - a.ovrRating;
    }
    if ((b.gp > 0 ? 1 : 0) !== (a.gp > 0 ? 1 : 0)) return (b.gp > 0 ? 1 : 0) - (a.gp > 0 ? 1 : 0);
    if (Math.abs(b.ppg - a.ppg) > 0.001) return b.ppg - a.ppg;
    if (Math.abs(b.offYpg - a.offYpg) > 0.01) return b.offYpg - a.offYpg;
    if (b.pf !== a.pf) return b.pf - a.pf;
    return b.offRating - a.offRating;
  });
  offOrder.forEach((r, idx) => {
    r.offRank = idx + 1;
  });

  // Rank Defense (#1 = lowest PAPG / lowest Yds Allowed, or highest DEF OVR pre-kickoff)
  const defOrder = [...rows].sort((a, b) => {
    if (!anyPlayed) {
      return b.defRating - a.defRating || b.ovrRating - a.ovrRating;
    }
    if ((b.gp > 0 ? 1 : 0) !== (a.gp > 0 ? 1 : 0)) return (b.gp > 0 ? 1 : 0) - (a.gp > 0 ? 1 : 0);
    if (Math.abs(a.papg - b.papg) > 0.001) return a.papg - b.papg;
    if (a.boxGamesDefended > 0 && b.boxGamesDefended > 0 && Math.abs(a.defYpg - b.defYpg) > 0.01) {
      return a.defYpg - b.defYpg;
    }
    const aDisrupt = a.takeaways * 2 + a.sacks;
    const bDisrupt = b.takeaways * 2 + b.sacks;
    if (bDisrupt !== aDisrupt) return bDisrupt - aDisrupt;
    return b.defRating - a.defRating;
  });
  defOrder.forEach((r, idx) => {
    r.defRank = idx + 1;
  });

  // Overall Team Power Rank
  const ovrOrder = [...rows].sort((a, b) => {
    if (!anyPlayed) {
      return b.ovrRating - a.ovrRating;
    }
    if (Math.abs(b.winPct - a.winPct) > 0.0001) return b.winPct - a.winPct;
    const aDiffPg = a.gp > 0 ? a.diff / a.gp : 0;
    const bDiffPg = b.gp > 0 ? b.diff / b.gp : 0;
    if (Math.abs(bDiffPg - aDiffPg) > 0.001) return bDiffPg - aDiffPg;
    const rankSumDiff = a.offRank + a.defRank - (b.offRank + b.defRank);
    if (rankSumDiff !== 0) return rankSumDiff;
    return b.ovrRating - a.ovrRating;
  });
  ovrOrder.forEach((r, idx) => {
    r.ovrRank = idx + 1;
  });

  return rows;
}

export function isPlayerRookieForSeason(p: Player, seasonYear: number): boolean {
  if (p.rookieSeasonYear !== undefined) return p.rookieSeasonYear === seasonYear;
  if (seasonYear === 2026 && CLASS_2026_ROOKIE_NAMES.has(p.name)) return true;
  const seasons = p.careerStats?.seasonsPlayed ?? 0;
  if (seasons === 0 && (p.id.startsWith('rookie_') || (seasonYear === 2026 && p.age <= 21))) {
    return true;
  }
  return false;
}

function formatAwardStatSummary(p: Player): string {
  const s = p.stats;
  if (p.position === 'QB') {
    return `${s.passYards.toLocaleString()} PASS YDS · ${s.passTD} TD · ${s.interceptions} INT${
      s.rushYards >= 150 ? ` · ${s.rushYards} RUSH` : ''
    }`;
  }
  if (p.position === 'RB') {
    const scrimmage = s.rushYards + s.recYards;
    const totalTd = s.rushTD + s.recTD;
    return `${s.rushYards.toLocaleString()} RUSH YDS · ${totalTd} TOT TD · ${scrimmage.toLocaleString()} SCRIMMAGE`;
  }
  if (p.position === 'WR' || p.position === 'TE') {
    return `${s.receptions} REC · ${s.recYards.toLocaleString()} REC YDS · ${s.recTD} TD`;
  }
  if (p.position === 'DL' || p.position === 'LB') {
    return `${s.tackles} TKL · ${s.sacks} SCK${s.defInt > 0 ? ` · ${s.defInt} INT` : ''}`;
  }
  if (p.position === 'CB' || p.position === 'S') {
    return `${s.tackles} TKL · ${s.defInt} INT${s.sacks > 0 ? ` · ${s.sacks} SCK` : ''}`;
  }
  if (p.position === 'K') {
    return `${s.fgMade}/${s.fgAtt} FG · ${p.ovr} OVR`;
  }
  return `${p.ovr} OVR Anchor · ${s.gamesPlayed} GP`;
}

export function selectSeasonAwards(
  teams: Team[],
  players: Player[],
  seasonYear: number,
  finalized = true
): SeasonAwardsRecord {
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));
  const activeRostered = players.filter((p) => Boolean(p.teamId && teamMap.has(p.teamId)));

  const getTeamMeta = (teamId: string) => {
    const t = teamMap.get(teamId)!;
    const gp = Math.max(1, t.wins + t.losses + t.ties);
    const winPct = (t.wins + t.ties * 0.5) / gp;
    const diff = t.pf - t.pa;
    return { t, gp, winPct, diff };
  };

  // 1. NFL Most Valuable Player (MVP)
  const scoreMvp = (p: Player): number => {
    const { t, winPct } = getTeamMeta(p.teamId!);
    const s = p.stats;
    if (p.position === 'QB') {
      return (
        p.ovr * 1.45 +
        s.passYards * 0.032 +
        s.passTD * 3.8 +
        s.rushYards * 0.035 +
        s.rushTD * 4.2 -
        s.interceptions * 2.8 +
        t.wins * 5.2 +
        winPct * 32
      );
    }
    if (p.position === 'RB') {
      return (
        p.ovr * 1.3 +
        s.rushYards * 0.08 +
        s.rushTD * 5.2 +
        s.recYards * 0.065 +
        s.recTD * 4.5 +
        t.wins * 4.4 +
        winPct * 26
      );
    }
    if (p.position === 'WR' || p.position === 'TE') {
      return (
        p.ovr * 1.3 +
        s.recYards * 0.076 +
        s.recTD * 5.2 +
        s.receptions * 0.65 +
        t.wins * 4.2 +
        winPct * 24
      );
    }
    if (p.position === 'DL' || p.position === 'LB') {
      return p.ovr * 1.2 + s.tackles * 0.65 + s.sacks * 7.8 + s.defInt * 9.5 + t.wins * 3.8 + winPct * 20;
    }
    if (p.position === 'CB' || p.position === 'S') {
      return p.ovr * 1.2 + s.tackles * 0.55 + s.defInt * 14.0 + s.sacks * 5.5 + t.wins * 3.8 + winPct * 20;
    }
    return p.ovr * 1.0 + s.fgMade * 2.0 + t.wins * 2.0;
  };

  const mvpSorted = [...activeRostered].sort((a, b) => scoreMvp(b) - scoreMvp(a));
  const mvpPlayer = mvpSorted[0];
  const mvpTeam = teamMap.get(mvpPlayer.teamId!)!;

  // 2. Coach of the Year (COTY)
  const scoreCoach = (t: Team): number => {
    const gp = Math.max(1, t.wins + t.losses + t.ties);
    const winPct = (t.wins + t.ties * 0.5) / gp;
    const diff = t.pf - t.pa;
    const teamOvr = getTeamRatings(t, activeRostered).ovr;
    const expectedWins = Math.max(3, Math.min(13, (teamOvr - 68) * 0.48));
    const overachieve = gp >= 4 ? (t.wins - expectedWins) * 3.2 : 0;
    const expansionBonus = t.isExpansion && t.wins >= 7 ? 12 : 0;
    return (
      t.coaches.hc.ovr * 1.1 +
      t.wins * 8.5 -
      t.losses * 1.5 +
      diff * 0.16 +
      overachieve +
      expansionBonus +
      winPct * 28
    );
  };

  const cotyTeam = [...teams].sort((a, b) => scoreCoach(b) - scoreCoach(a))[0];
  const cotyDiff = cotyTeam.pf - cotyTeam.pa;

  // 3. Offensive Player of the Year (OPOY)
  const scoreOpoy = (p: Player): number => {
    const { t } = getTeamMeta(p.teamId!);
    const s = p.stats;
    if (p.position === 'QB') {
      return (
        p.ovr * 1.3 +
        s.passYards * 0.032 +
        s.passTD * 3.8 +
        s.rushYards * 0.04 +
        s.rushTD * 4.2 -
        s.interceptions * 2.5 +
        t.wins * 3.0
      );
    }
    if (p.position === 'RB') {
      return (
        p.ovr * 1.45 +
        s.rushYards * 0.095 +
        s.rushTD * 5.8 +
        s.recYards * 0.075 +
        s.recTD * 4.8 +
        t.wins * 2.8
      );
    }
    if (p.position === 'WR' || p.position === 'TE') {
      return p.ovr * 1.45 + s.recYards * 0.092 + s.recTD * 5.8 + s.receptions * 0.8 + t.wins * 2.8;
    }
    return p.ovr;
  };

  const offSkillPool = activeRostered.filter(
    (p) => p.position === 'QB' || p.position === 'RB' || p.position === 'WR' || p.position === 'TE'
  );
  const opoyPoolExcludingMvp = offSkillPool.filter((p) => p.id !== mvpPlayer.id);
  const opoyPlayer =
    [...(opoyPoolExcludingMvp.length > 0 ? opoyPoolExcludingMvp : offSkillPool)].sort(
      (a, b) => scoreOpoy(b) - scoreOpoy(a)
    )[0] ?? mvpPlayer;
  const opoyTeam = teamMap.get(opoyPlayer.teamId!)!;

  // 4. Defensive Player of the Year (DPOY)
  const scoreDpoy = (p: Player): number => {
    const { t, gp } = getTeamMeta(p.teamId!);
    const s = p.stats;
    const avgPa = gp > 0 ? t.pa / gp : 21;
    const defPtsBonus = Math.max(0, 26 - avgPa) * 1.6;
    if (p.position === 'DL' || p.position === 'LB') {
      return p.ovr * 1.5 + s.tackles * 0.8 + s.sacks * 8.8 + s.defInt * 10 + t.wins * 2.4 + defPtsBonus;
    }
    return p.ovr * 1.5 + s.tackles * 0.7 + s.defInt * 15.5 + s.sacks * 5.5 + t.wins * 2.4 + defPtsBonus;
  };

  const defPool = activeRostered.filter(
    (p) => p.position === 'DL' || p.position === 'LB' || p.position === 'CB' || p.position === 'S'
  );
  const dpoyPlayer = [...defPool].sort((a, b) => scoreDpoy(b) - scoreDpoy(a))[0];
  const dpoyTeam = teamMap.get(dpoyPlayer.teamId!)!;

  // 5. Offensive Rookie of the Year (OROY)
  const offPositions = new Set<Position>(['QB', 'RB', 'WR', 'TE', 'OL']);
  const taggedOffRookies = activeRostered.filter(
    (p) => offPositions.has(p.position) && isPlayerRookieForSeason(p, seasonYear)
  );
  const oroyPool =
    taggedOffRookies.length > 0
      ? taggedOffRookies
      : activeRostered
          .filter((p) => offPositions.has(p.position) && p.age <= 23 && (p.careerStats?.seasonsPlayed ?? 0) === 0)
          .sort((a, b) => a.age - b.age || b.ovr - a.ovr);
  const oroyPlayer =
    [...oroyPool].sort((a, b) => scoreOpoy(b) - scoreOpoy(a))[0] ??
    [...offSkillPool].sort((a, b) => a.age - b.age || scoreOpoy(b) - scoreOpoy(a))[0];
  const oroyTeam = teamMap.get(oroyPlayer.teamId!)!;

  // 6. Defensive Rookie of the Year (DROY)
  const defPositions = new Set<Position>(['DL', 'LB', 'CB', 'S']);
  const taggedDefRookies = activeRostered.filter(
    (p) => defPositions.has(p.position) && isPlayerRookieForSeason(p, seasonYear)
  );
  const droyPool =
    taggedDefRookies.length > 0
      ? taggedDefRookies
      : activeRostered
          .filter((p) => defPositions.has(p.position) && p.age <= 23 && (p.careerStats?.seasonsPlayed ?? 0) === 0)
          .sort((a, b) => a.age - b.age || b.ovr - a.ovr);
  const droyPlayer =
    [...droyPool].sort((a, b) => scoreDpoy(b) - scoreDpoy(a))[0] ??
    [...defPool].sort((a, b) => a.age - b.age || scoreDpoy(b) - scoreDpoy(a))[0];
  const droyTeam = teamMap.get(droyPlayer.teamId!)!;

  // 7. Overall NFL Rookie of the Year (ROY)
  const oroyScore = scoreOpoy(oroyPlayer);
  const droyScore = scoreDpoy(droyPlayer);
  const royPlayer = oroyScore >= droyScore ? oroyPlayer : droyPlayer;
  const royTeam = teamMap.get(royPlayer.teamId!)!;
  const royScore = Math.max(oroyScore, droyScore);

  // 8. NFL Comeback Player of the Year (CPOY)
  const scoreCpoy = (p: Player): number => {
    const s = p.stats;
    const baseProd = offPositions.has(p.position) ? scoreOpoy(p) : scoreDpoy(p);
    const missedTimeBonus =
      (p.injuryWeeks ?? 0) > 0 || p.onInjuredReserve || (p.suspensionWeeks ?? 0) > 0
        ? 36
        : s.gamesPlayed > 0 && s.gamesPlayed < 16
          ? (17 - s.gamesPlayed) * 8.5
          : 0;
    const veteranBounceBonus = p.age >= 29 ? 28 : p.age >= 26 ? 16 : 0;
    const peakGapBonus = Math.max(0, (p.peakOvr ?? p.ovr) - p.ovr) * 5.5;
    return baseProd * 0.72 + missedTimeBonus + veteranBounceBonus + peakGapBonus;
  };
  const cpoyExcludedIds = new Set<string>([mvpPlayer.id, royPlayer.id, oroyPlayer.id, droyPlayer.id]);
  const cpoyCandidates = activeRostered.filter(
    (p) =>
      !isPlayerRookieForSeason(p, seasonYear) &&
      p.age >= 25 &&
      !cpoyExcludedIds.has(p.id)
  );
  const cpoyFallback = activeRostered.filter((p) => !isPlayerRookieForSeason(p, seasonYear));
  const cpoyPlayer =
    [...(cpoyCandidates.length > 0 ? cpoyCandidates : cpoyFallback)].sort(
      (a, b) => scoreCpoy(b) - scoreCpoy(a)
    )[0] ?? mvpPlayer;
  const cpoyTeam = teamMap.get(cpoyPlayer.teamId!)!;

  const awards: SeasonAwardRecipient[] = [
    {
      award: 'MVP',
      title: 'NFL Most Valuable Player',
      shortLabel: 'MVP',
      recipientId: mvpPlayer.id,
      recipientName: mvpPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: mvpPlayer.position,
      teamId: mvpTeam.id,
      teamAbbr: mvpTeam.abbr,
      teamName: `${mvpTeam.city} ${mvpTeam.name}`,
      statSummary: `${formatAwardStatSummary(mvpPlayer)} · ${mvpTeam.wins}-${mvpTeam.losses}`,
      rewardSummary: '+2 OVR · +3 AWR · +18 HOF Score',
      score: Math.round(scoreMvp(mvpPlayer)),
    },
    {
      award: 'COACH_OF_THE_YEAR',
      title: 'Coach of the Year',
      shortLabel: 'COTY',
      recipientId: cotyTeam.coaches.hc.id,
      recipientName: cotyTeam.coaches.hc.name,
      recipientType: 'COACH',
      roleOrPos: 'HC',
      teamId: cotyTeam.id,
      teamAbbr: cotyTeam.abbr,
      teamName: `${cotyTeam.city} ${cotyTeam.name}`,
      statSummary: `${cotyTeam.wins}-${cotyTeam.losses}${cotyTeam.ties ? `-${cotyTeam.ties}` : ''} · Diff ${
        cotyDiff >= 0 ? `+${cotyDiff}` : cotyDiff
      } · ${cotyTeam.coaches.hc.scheme}`,
      rewardSummary: '+2 Coach OVR · +8% Fan Interest · +$20M Owner Funds',
      score: Math.round(scoreCoach(cotyTeam)),
    },
    {
      award: 'OPOY',
      title: 'Offensive Player of the Year',
      shortLabel: 'OPOY',
      recipientId: opoyPlayer.id,
      recipientName: opoyPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: opoyPlayer.position,
      teamId: opoyTeam.id,
      teamAbbr: opoyTeam.abbr,
      teamName: `${opoyTeam.city} ${opoyTeam.name}`,
      statSummary: formatAwardStatSummary(opoyPlayer),
      rewardSummary: '+2 OVR · +2 AWR · +12 HOF Score',
      score: Math.round(scoreOpoy(opoyPlayer)),
    },
    {
      award: 'DPOY',
      title: 'Defensive Player of the Year',
      shortLabel: 'DPOY',
      recipientId: dpoyPlayer.id,
      recipientName: dpoyPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: dpoyPlayer.position,
      teamId: dpoyTeam.id,
      teamAbbr: dpoyTeam.abbr,
      teamName: `${dpoyTeam.city} ${dpoyTeam.name}`,
      statSummary: formatAwardStatSummary(dpoyPlayer),
      rewardSummary: '+2 OVR · +2 AWR · +12 HOF Score',
      score: Math.round(scoreDpoy(dpoyPlayer)),
    },
    {
      award: 'ROY',
      title: 'NFL Rookie of the Year',
      shortLabel: 'ROY',
      recipientId: royPlayer.id,
      recipientName: royPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: royPlayer.position,
      teamId: royTeam.id,
      teamAbbr: royTeam.abbr,
      teamName: `${royTeam.city} ${royTeam.name}`,
      statSummary: formatAwardStatSummary(royPlayer),
      rewardSummary: '+1 OVR · +2 AWR · +10 HOF Score',
      score: Math.round(royScore),
    },
    {
      award: 'OROY',
      title: 'Offensive Rookie of the Year',
      shortLabel: 'OROY',
      recipientId: oroyPlayer.id,
      recipientName: oroyPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: oroyPlayer.position,
      teamId: oroyTeam.id,
      teamAbbr: oroyTeam.abbr,
      teamName: `${oroyTeam.city} ${oroyTeam.name}`,
      statSummary: formatAwardStatSummary(oroyPlayer),
      rewardSummary: '+2 OVR · +3 AWR · +1 SPD Breakout · +7 HOF Score',
      score: Math.round(oroyScore),
    },
    {
      award: 'DROY',
      title: 'Defensive Rookie of the Year',
      shortLabel: 'DROY',
      recipientId: droyPlayer.id,
      recipientName: droyPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: droyPlayer.position,
      teamId: droyTeam.id,
      teamAbbr: droyTeam.abbr,
      teamName: `${droyTeam.city} ${droyTeam.name}`,
      statSummary: formatAwardStatSummary(droyPlayer),
      rewardSummary: '+2 OVR · +3 AWR · +1 SPD Breakout · +7 HOF Score',
      score: Math.round(droyScore),
    },
    {
      award: 'CPOY',
      title: 'Comeback Player of the Year',
      shortLabel: 'CPOY',
      recipientId: cpoyPlayer.id,
      recipientName: cpoyPlayer.name,
      recipientType: 'PLAYER',
      roleOrPos: cpoyPlayer.position,
      teamId: cpoyTeam.id,
      teamAbbr: cpoyTeam.abbr,
      teamName: `${cpoyTeam.city} ${cpoyTeam.name}`,
      statSummary: formatAwardStatSummary(cpoyPlayer),
      rewardSummary: '+2 OVR · +4 AWR · +9 HOF Score',
      score: Math.round(scoreCpoy(cpoyPlayer)),
    },
  ];

  return {
    seasonYear,
    awards,
    finalized,
  };
}

export function applySeasonAwardsRewards(params: {
  players: Player[];
  teams: Team[];
  awardsRecord: SeasonAwardsRecord;
}): { players: Player[]; teams: Team[] } {
  const { players, teams, awardsRecord } = params;
  const year = awardsRecord.seasonYear;

  const playerAwardsById = new Map<string, SeasonAwardCategory[]>();
  let cotyTeamId: string | null = null;

  for (const rec of awardsRecord.awards) {
    if (rec.recipientType === 'COACH' && rec.award === 'COACH_OF_THE_YEAR') {
      cotyTeamId = rec.teamId;
    } else if (rec.recipientType === 'PLAYER') {
      const list = playerAwardsById.get(rec.recipientId) ?? [];
      list.push(rec.award);
      playerAwardsById.set(rec.recipientId, list);
    }
  }

  const nextPlayers = players.map((p) => {
    const won = playerAwardsById.get(p.id);
    if (!won || won.length === 0) return p;

    const existingAwards = p.awardsWon ?? [];
    const newAwards = won.filter(
      (cat) => !existingAwards.some((ea) => ea.seasonYear === year && ea.award === cat)
    );
    if (newAwards.length === 0) return p;

    let ovrBoost = 0;
    let awrBoost = 0;
    let spdBoost = 0;
    const prevCareer = p.careerStats ?? createEmptyCareerStats();
    let mvps = prevCareer.mvps ?? 0;
    let opoy = prevCareer.opoy ?? 0;
    let dpoy = prevCareer.dpoy ?? 0;
    let roys = prevCareer.roys ?? 0;
    let cpoy = prevCareer.cpoy ?? 0;

    for (const cat of newAwards) {
      if (cat === 'MVP') {
        ovrBoost += 2;
        awrBoost += 3;
        mvps += 1;
      } else if (cat === 'OPOY') {
        ovrBoost += 2;
        awrBoost += 2;
        opoy += 1;
      } else if (cat === 'DPOY') {
        ovrBoost += 2;
        awrBoost += 2;
        dpoy += 1;
      } else if (cat === 'ROY') {
        ovrBoost += 1;
        awrBoost += 2;
        roys += 1;
      } else if (cat === 'OROY' || cat === 'DROY') {
        ovrBoost += 2;
        awrBoost += 3;
        spdBoost += 1;
        roys += 1;
      } else if (cat === 'CPOY') {
        ovrBoost += 2;
        awrBoost += 4;
        cpoy += 1;
      }
    }

    const nextOvr = Math.min(99, p.ovr + ovrBoost);
    return {
      ...p,
      ovr: nextOvr,
      peakOvr: Math.max(p.peakOvr ?? p.ovr, nextOvr),
      awr: Math.min(99, p.awr + awrBoost),
      spd: Math.min(99, p.spd + spdBoost),
      awardsWon: [
        ...existingAwards,
        ...newAwards.map((award) => ({ seasonYear: year, award })),
      ],
      careerStats: {
        ...prevCareer,
        mvps,
        opoy,
        dpoy,
        roys,
        cpoy,
      },
    };
  });

  const nextTeams = teams.map((t) => {
    if (t.id !== cotyTeamId) return t;
    const existingCoachAwards = t.coaches.hc.awardsWon ?? [];
    if (existingCoachAwards.some((a) => a.seasonYear === year && a.award === 'COACH_OF_THE_YEAR')) {
      return t;
    }
    return {
      ...t,
      fanInterest: Math.min(100, t.fanInterest + 8),
      ownerFunds: Number((t.ownerFunds + 20).toFixed(1)),
      coaches: {
        ...t.coaches,
        hc: {
          ...t.coaches.hc,
          ovr: Math.min(99, t.coaches.hc.ovr + 2),
          awardsWon: [
            ...existingCoachAwards,
            { seasonYear: year, award: 'COACH_OF_THE_YEAR' as SeasonAwardCategory },
          ],
        },
      },
    };
  });

  return { players: nextPlayers, teams: nextTeams };
}

export interface SuperBowlSiteOption {
  id: string;
  name: string;
  city: string;
  isClassic: boolean;
  historyNote: string;
  capacity: number;
  roof: string;
}

export const CLASSIC_SUPER_BOWL_STADIUMS: SuperBowlSiteOption[] = [
  {
    id: 'c_georgia_dome',
    name: 'Georgia Dome',
    city: 'Atlanta, GA',
    isClassic: true,
    historyNote: 'Hosted Super Bowls XXVIII, XXXIV & LI. Legendary downtown Atlanta domed arena.',
    capacity: 71228,
    roof: 'Fixed Dome',
  },
  {
    id: 'c_kingdome',
    name: 'The Kingdome',
    city: 'Seattle, WA',
    isClassic: true,
    historyNote: 'Iconic Pacific Northwest multi-purpose dome with roaring Seattle 12th-man acoustics.',
    capacity: 66400,
    roof: 'Fixed Dome',
  },
  {
    id: 'c_metrodome',
    name: 'Hubert H. Humphrey Metrodome',
    city: 'Minneapolis, MN',
    isClassic: true,
    historyNote: 'Hosted Super Bowl XXVI and famous for thunderous indoor noise and white inflatable roof.',
    capacity: 64103,
    roof: 'Fixed Dome',
  },
  {
    id: 'c_texas_stadium',
    name: 'Texas Stadium',
    city: 'Irving, TX',
    isClassic: true,
    historyNote: 'Hosted Super Bowl XII with its iconic circular hole in the roof over the field.',
    capacity: 65675,
    roof: 'Retractable',
  },
  {
    id: 'c_orange_bowl',
    name: 'Miami Orange Bowl',
    city: 'Miami, FL',
    isClassic: true,
    historyNote: 'Hosted 5 Super Bowls (II, III, V, X, XIII) including Namath’s historic Super Bowl III upset.',
    capacity: 75392,
    roof: 'Open-Air',
  },
  {
    id: 'c_rose_bowl',
    name: 'Rose Bowl Stadium',
    city: 'Pasadena, CA',
    isClassic: true,
    historyNote: 'Hosted 5 historic Super Bowls amidst the San Gabriel Mountains.',
    capacity: 92542,
    roof: 'Open-Air',
  },
  {
    id: 'c_jack_murphy',
    name: 'Qualcomm / Jack Murphy Stadium',
    city: 'San Diego, CA',
    isClassic: true,
    historyNote: 'Hosted Super Bowls XXII, XXXII & XXXVII in sunny Southern California.',
    capacity: 70561,
    roof: 'Open-Air',
  },
  {
    id: 'c_pontiac_silverdome',
    name: 'Pontiac Silverdome',
    city: 'Pontiac, MI',
    isClassic: true,
    historyNote: 'Hosted Super Bowl XVI (49ers vs Bengals) with a record 81,270 indoor crowd.',
    capacity: 80311,
    roof: 'Fixed Dome',
  },
  {
    id: 'c_tulane_stadium',
    name: 'Tulane Stadium',
    city: 'New Orleans, LA',
    isClassic: true,
    historyNote: 'Hosted Super Bowls IV, VI & IX on historic college turf.',
    capacity: 80965,
    roof: 'Open-Air',
  },
  {
    id: 'c_candlestick',
    name: 'Candlestick Park',
    city: 'San Francisco, CA',
    isClassic: true,
    historyNote: 'Historic windswept Bay Area home of 49ers championship dynasties.',
    capacity: 69732,
    roof: 'Open-Air',
  },
  {
    id: 'c_three_rivers',
    name: 'Three Rivers Stadium',
    city: 'Pittsburgh, PA',
    isClassic: true,
    historyNote: 'Fortified steel city home of Steelers 70s championship football.',
    capacity: 59000,
    roof: 'Open-Air',
  },
  {
    id: 'c_veterans',
    name: 'Veterans Stadium',
    city: 'Philadelphia, PA',
    isClassic: true,
    historyNote: 'Tough, gritty Philadelphia home of Eagles NFC championship battles.',
    capacity: 65352,
    roof: 'Open-Air',
  },
  {
    id: 'c_mile_high',
    name: 'Mile High Stadium',
    city: 'Denver, CO',
    isClassic: true,
    historyNote: 'High altitude thunder bowl with legendary homefield advantage.',
    capacity: 76273,
    roof: 'Open-Air',
  },
  {
    id: 'c_foxboro',
    name: 'Foxboro Stadium',
    city: 'Foxborough, MA',
    isClassic: true,
    historyNote: 'Historic aluminum-bleacher New England home of early Patriots playoff lore.',
    capacity: 60292,
    roof: 'Open-Air',
  },
  {
    id: 'c_giants_stadium',
    name: 'Giants Stadium',
    city: 'East Rutherford, NJ',
    isClassic: true,
    historyNote: 'Meadowlands wind-swept venue for NFC East heavyweight clashes.',
    capacity: 80242,
    roof: 'Open-Air',
  },
  {
    id: 'c_astrodome',
    name: 'The Astrodome',
    city: 'Houston, TX',
    isClassic: true,
    historyNote: 'The original Eighth Wonder of the World domed stadium.',
    capacity: 62439,
    roof: 'Fixed Dome',
  },
  {
    id: 'c_rfk',
    name: 'RFK Stadium',
    city: 'Washington, DC',
    isClassic: true,
    historyNote: 'Bouncing steel stands and legendary Washington burgundy and gold home field.',
    capacity: 56454,
    roof: 'Open-Air',
  },
  {
    id: 'c_memorial',
    name: 'Memorial Stadium',
    city: 'Baltimore, MD',
    isClassic: true,
    historyNote: 'Classic Baltimore horseshoe stadium of Unitas and Ravens lore.',
    capacity: 60238,
    roof: 'Open-Air',
  },
];

export const NFL_FRANCHISE_TAG_COSTS: Record<Position, number> = {
  QB: 38.5,
  WR: 23.8,
  DL: 22.4,
  LB: 21.6,
  OL: 21.2,
  CB: 19.8,
  S: 17.1,
  TE: 12.8,
  RB: 12.6,
  K: 6.1,
  P: 6.1,
};

export function getFranchiseTagCost(position: Position): number {
  return NFL_FRANCHISE_TAG_COSTS[position] ?? 18.0;
}

export function calculateExtensionChance(
  player: Player,
  extraYears: number,
  offerSalaryM: number,
  teamWins: number
): number {
  const baselineAsk = Math.max(1.2, player.askingPrice || player.salary);
  const ratio = offerSalaryM / baselineAsk;
  let chance = 52 + (ratio - 1) * 95;
  chance += Math.min(10, teamWins * 0.9);
  if (extraYears >= 3 && player.age >= 29) chance += 8;
  if (extraYears >= 4 && player.ovr >= 88 && ratio < 1.0) chance -= 10;
  return Math.max(10, Math.min(98, Math.round(chance)));
}

export function computeNflPowerRankings(
  teams: Team[],
  players: Player[],
  schedule: ScheduledGame[]
): NflPowerRankingEntry[] {
  const rankEntries = computeLeagueTeamRankings(teams, players, schedule);
  const rankMetaMap = new Map(rankEntries.map((r) => [r.team.id, r]));

  const scored = teams.map((team) => {
    const meta = rankMetaMap.get(team.id);
    const ratings = getTeamRatings(team, players);
    const gamesPlayed = team.wins + team.losses + team.ties;
    const winPct = gamesPlayed > 0 ? (team.wins + team.ties * 0.5) / gamesPlayed : 0.5;
    const pd = team.pf - team.pa;
    const avgPd = gamesPlayed > 0 ? pd / gamesPlayed : 0;
    const powerScore = Number(
      (ratings.ovr * 0.65 + winPct * 32 + Math.max(-14, Math.min(14, avgPd)) * 0.85).toFixed(1)
    );
    const tierLabel: NflPowerRankingEntry['tierLabel'] =
      powerScore >= 79
        ? 'Super Bowl Contender'
        : powerScore >= 71
          ? 'Playoff Mix'
          : powerScore >= 64
            ? 'In The Hunt'
            : 'Rebuilding';

    return {
      team,
      ovr: ratings.ovr,
      offRank: meta?.offRank ?? 16,
      defRank: meta?.defRank ?? 16,
      pointDiff: pd,
      powerScore,
      tierLabel,
    };
  });

  scored.sort((a, b) => b.powerScore - a.powerScore || b.pointDiff - a.pointDiff || b.ovr - a.ovr);
  return scored.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

export function computeNflPlayersOfWeek(
  teams: Team[],
  players: Player[]
): NflPlayerOfWeekEntry[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const result: NflPlayerOfWeekEntry[] = [];

  for (const conf of ['AFC', 'NFC'] as Conference[]) {
    const offCandidates = players
      .filter((p) => {
        const tm = p.teamId ? teamMap.get(p.teamId) : undefined;
        return tm && tm.conference === conf && ['QB', 'RB', 'WR', 'TE'].includes(p.position);
      })
      .map((p) => {
        const tm = teamMap.get(p.teamId!)!;
        const s = p.stats;
        const hasStats = s.gamesPlayed > 0;
        const score = hasStats
          ? s.passYards * 0.045 +
            s.passTD * 5 +
            s.rushYards * 0.12 +
            s.rushTD * 6 +
            s.recYards * 0.12 +
            s.recTD * 6 -
            s.interceptions * 2 +
            tm.wins * 1.5
          : p.ovr * 0.8;
        const statLine = hasStats
          ? p.position === 'QB'
            ? `${s.passYards} PYD · ${s.passTD} TD`
            : p.position === 'RB'
              ? `${s.rushYards} RYD · ${s.rushTD} TD`
              : `${s.receptions} REC · ${s.recYards} YD · ${s.recTD} TD`
          : `${p.ovr} OVR Star`;
        return { player: p, team: tm, score, statLine };
      })
      .sort((a, b) => b.score - a.score);

    const defCandidates = players
      .filter((p) => {
        const tm = p.teamId ? teamMap.get(p.teamId) : undefined;
        return tm && tm.conference === conf && ['DL', 'LB', 'CB', 'S'].includes(p.position);
      })
      .map((p) => {
        const tm = teamMap.get(p.teamId!)!;
        const s = p.stats;
        const hasStats = s.gamesPlayed > 0;
        const score = hasStats
          ? s.tackles * 1.4 + s.sacks * 6.5 + s.defInt * 8 + tm.wins * 1.2
          : p.ovr * 0.8;
        const statLine = hasStats
          ? `${s.tackles} TKL · ${s.sacks} SCK · ${s.defInt} INT`
          : `${p.ovr} OVR Anchor`;
        return { player: p, team: tm, score, statLine };
      })
      .sort((a, b) => b.score - a.score);

    if (offCandidates[0]) {
      result.push({
        conference: conf,
        side: 'OFFENSE',
        player: offCandidates[0].player,
        team: offCandidates[0].team,
        statLine: offCandidates[0].statLine,
        score: Math.round(offCandidates[0].score),
      });
    }
    if (defCandidates[0]) {
      result.push({
        conference: conf,
        side: 'DEFENSE',
        player: defCandidates[0].player,
        team: defCandidates[0].team,
        statLine: defCandidates[0].statLine,
        score: Math.round(defCandidates[0].score),
      });
    }
  }

  return result;
}

const COLD_STATES_RE = /\b(NY|NJ|MA|PA|OH|MI|WI|MN|IL|IN|CO|WA|OR|ID|UT|NE|IA|WY|KS|MO|MD)\b/i;

export function getMatchupWeather(
  homeTeam: Team,
  week: number,
  _leagueMode: LeagueMode = 'NFL'
): MatchupWeather {
  if (homeTeam.stadium.roof === 'Fixed Dome') {
    return {
      condition: 'Dome',
      tempF: 72,
      windMph: 0,
      passMod: 1.02,
      kickMod: 0,
      label: 'Dome · 72°F · Calm',
    };
  }

  // Deterministic seed per team + week so weather stays stable across renders
  let hash = week * 37;
  for (let i = 0; i < homeTeam.id.length; i++) {
    hash = (hash * 31 + homeTeam.id.charCodeAt(i)) % 9973;
  }

  const isColdClimate =
    COLD_STATES_RE.test(homeTeam.city) ||
    COLD_STATES_RE.test(homeTeam.state ?? '') ||
    ['buf', 'gb', 'chi', 'ne', 'cle', 'pit', 'kc', 'den', 'bal', 'cin', 'nyj', 'nyg', 'phi', 'was', 'sea'].includes(
      homeTeam.id
    );

  const lateSeason = week >= 11;
  const roll = hash % 100;

  if (homeTeam.stadium.roof === 'Retractable' && roll < 70) {
    return {
      condition: 'Dome',
      tempF: 70,
      windMph: 2,
      passMod: 1.01,
      kickMod: 0,
      label: 'Roof Closed · 70°F · 2 mph',
    };
  }

  if (isColdClimate && lateSeason && roll < 26) {
    const temp = 22 + (hash % 11);
    const wind = 10 + (hash % 9);
    return {
      condition: 'Snow',
      tempF: temp,
      windMph: wind,
      passMod: 0.93,
      kickMod: 3,
      label: `Snow Flurries · ${temp}°F · ${wind} mph`,
    };
  }

  if (roll >= 26 && roll < 44) {
    const temp = isColdClimate ? 41 + (hash % 12) : 58 + (hash % 14);
    const wind = 9 + (hash % 8);
    return {
      condition: 'Rain',
      tempF: temp,
      windMph: wind,
      passMod: 0.94,
      kickMod: 2,
      label: `Steady Rain · ${temp}°F · ${wind} mph`,
    };
  }

  if (roll >= 44 && roll < 62) {
    const temp = isColdClimate ? (lateSeason ? 34 : 52) : 68;
    const wind = 14 + (hash % 8);
    return {
      condition: 'Windy',
      tempF: temp,
      windMph: wind,
      passMod: 0.95,
      kickMod: 3,
      label: `Gusty Winds · ${temp}°F · ${wind} mph`,
    };
  }

  if (isColdClimate && lateSeason) {
    const temp = 29 + (hash % 14);
    const wind = 5 + (hash % 6);
    return {
      condition: 'Crisp',
      tempF: temp,
      windMph: wind,
      passMod: 1.0,
      kickMod: 1,
      label: `Crisp Cold · ${temp}°F · ${wind} mph`,
    };
  }

  const clearTemp = isColdClimate ? 58 + (hash % 12) : 71 + (hash % 13);
  const clearWind = 3 + (hash % 6);
  return {
    condition: 'Clear',
    tempF: clearTemp,
    windMph: clearWind,
    passMod: 1.02,
    kickMod: 0,
    label: `Clear Skies · ${clearTemp}°F · ${clearWind} mph`,
  };
}

export function generatePlayerShopOffers(params: {
  player: Player;
  userTeam: Team;
  teams: Team[];
  allPlayers: Player[];
  draftPicks: DraftPick[];
  upcomingDraftYear: number;
}): NflShopOffer[] {
  const { player, userTeam, teams, allPlayers, draftPicks, upcomingDraftYear } = params;
  const targetVal = getPlayerTradeValue(player);
  const userPay = calculateTeamPayroll(userTeam, allPlayers);
  const candidates = teams.filter((t) => t.id !== userTeam.id);

  // Rank CPU teams by need at this position + available cap space
  const scoredPartners = candidates
    .map((partner) => {
      const pPay = calculateTeamPayroll(partner, allPlayers);
      const capAfter = pPay.capSpace - player.salary;
      if (capAfter < 0) return null;
      const partnerPosPlayers = allPlayers
        .filter((p) => p.teamId === partner.id && p.position === player.position)
        .sort((a, b) => b.ovr - a.ovr);
      const topAtPos = partnerPosPlayers[0]?.ovr ?? 70;
      const needBonus = Math.max(0, 86 - topAtPos) * 2 + (partner.wins >= partner.losses ? 10 : 2);
      return { partner, needBonus };
    })
    .filter((x): x is { partner: Team; needBonus: number } => Boolean(x))
    .sort((a, b) => b.needBonus - a.needBonus);

  const offers: NflShopOffer[] = [];

  for (const { partner } of scoredPartners) {
    if (offers.length >= 3) break;
    const partnerPicks = draftPicks
      .filter((pk) => pk.ownerTeamId === partner.id)
      .sort((a, b) => a.year - b.year || a.round - b.round);

    if (partnerPicks.length === 0) continue;

    // Build best pick package close to targetVal
    const chosenPicks: DraftPick[] = [];
    let offerVal = 0;

    for (const pk of partnerPicks) {
      if (chosenPicks.length >= 2) break;
      const pv = getPickTradeValue(pk, teams, upcomingDraftYear);
      if (offerVal === 0 && pv <= targetVal * 1.25) {
        chosenPicks.push(pk);
        offerVal += pv;
      } else if (offerVal > 0 && offerVal < targetVal * 0.92 && offerVal + pv <= targetVal * 1.25) {
        chosenPicks.push(pk);
        offerVal += pv;
      }
    }

    // If picks alone aren't enough for a superstar, optionally attach a young starter-level player
    const chosenPlayers: Player[] = [];
    if (offerVal < targetVal * 0.85) {
      const sweet = allPlayers
        .filter((p) => p.teamId === partner.id && p.id !== player.id && p.ovr >= 74 && p.ovr <= 85 && userPay.capSpace + player.salary >= p.salary)
        .sort((a, b) => Math.abs(getPlayerTradeValue(a) - (targetVal - offerVal)) - Math.abs(getPlayerTradeValue(b) - (targetVal - offerVal)))[0];
      if (sweet) {
        chosenPlayers.push(sweet);
        offerVal += getPlayerTradeValue(sweet);
      }
    }

    if (chosenPicks.length === 0 && chosenPlayers.length === 0) {
      const fallbackPick = partnerPicks[0];
      chosenPicks.push(fallbackPick);
      offerVal = getPickTradeValue(fallbackPick, teams, upcomingDraftYear);
    }

    const fairnessPct = targetVal > 0 ? Math.min(135, Math.max(70, Math.round((offerVal / targetVal) * 100))) : 100;
    const parts: string[] = [
      ...chosenPlayers.map((p) => `${p.position} ${p.name} (${p.ovr} OVR)`),
      ...chosenPicks.map((pk) => `${pk.year} Rd ${pk.round}`),
    ];

    offers.push({
      id: `shop_${partner.id}_${player.id}_${offers.length}`,
      partnerTeam: partner,
      partnerPickIds: chosenPicks.map((p) => p.id),
      partnerPlayerIds: chosenPlayers.map((p) => p.id),
      summaryLabel: parts.join(' + '),
      pitch: `${partner.city} (${partner.wins}-${partner.losses}) wants to add ${player.position} ${player.name} (${player.ovr} OVR).`,
      fairnessPct,
    });
  }

  return offers;
}

export const DEFAULT_NFL_BLACKLIST: NflBlacklistEntry[] = [
  {
    id: 'bl_art_schlichter',
    name: 'Art Schlichter',
    position: 'QB',
    reason: 'Banned indefinitely for gambling.',
  },
  {
    id: 'bl_stanley_wilson',
    name: 'Stanley Wilson',
    position: 'RB',
    reason: 'Received a lifetime ban for substance abuse.',
  },
  {
    id: 'bl_earl_ferrell',
    name: 'Earl Ferrell',
    position: 'RB',
    reason: 'Received a lifetime ban for substance abuse before voluntarily retiring.',
  },
  {
    id: 'bl_merle_hapes',
    name: 'Merle Hapes',
    position: 'RB',
    reason: 'Indefinitely suspended in 1946 for taking a bribe to throw the NFL Championship Game.',
  },
  {
    id: 'bl_rae_carruth',
    name: 'Rae Carruth',
    position: 'WR',
    reason: "Indefinitely banned under the league's Violent Crime Policy following his 1999 murder charge and later prison sentence.",
  },
  {
    id: 'bl_colin_kapernick',
    name: 'Colin Kaepernick',
    position: 'QB',
    reason: 'Knelt during the national anthem and teams have refused to sign him.',
  },
];

export function normalizeBlacklistName(rawName: string): string {
  const cleaned = rawName.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
  if (cleaned === 'colin kapernick') return 'colin kaepernick';
  return cleaned;
}

export function findBlacklistEntry(
  playerName: string,
  blacklist?: NflBlacklistEntry[]
): NflBlacklistEntry | undefined {
  if (!blacklist || blacklist.length === 0) return undefined;
  const target = normalizeBlacklistName(playerName);
  return blacklist.find((entry) => normalizeBlacklistName(entry.name) === target);
}






