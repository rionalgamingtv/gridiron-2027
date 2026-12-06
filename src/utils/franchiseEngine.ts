import { SALARY_CAP_2026, STADIUM_IMAGES } from '../data/nfl2026Teams';
import {
  CpuTradeOffer,
  Difficulty,
  DraftPick,
  DraftProspect,
  LiveGameBoxEntry,
  NewsItem,
  PendingExpansion,
  Player,
  PlayoffSeed,
  Position,
  ScheduledGame,
  SuspensionReason,
  Team,
} from '../types/nfl';

export function getTeamRoster(teamId: string, players: Player[], includeSuspended = true): Player[] {
  return players
    .filter((p) => p.teamId === teamId && (includeSuspended || p.suspensionWeeks === 0))
    .sort((a, b) => b.ovr - a.ovr);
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
  const active = players.filter((p) => p.teamId === team.id && p.suspensionWeeks === 0);
  const offPos = new Set(['QB', 'RB', 'WR', 'TE', 'OL']);
  const defPos = new Set(['DL', 'LB', 'CB', 'S']);

  const offPlayers = active.filter((p) => offPos.has(p.position)).sort((a, b) => b.ovr - a.ovr).slice(0, 9);
  const defPlayers = active.filter((p) => defPos.has(p.position)).sort((a, b) => b.ovr - a.ovr).slice(0, 7);

  const avg = (arr: Player[]) => (arr.length ? arr.reduce((s, p) => s + p.ovr, 0) / arr.length : 72);
  const hcBonus = (team.coaches.hc.ovr - 82) * 0.12;
  const ocBonus = (team.coaches.oc.ovr - 82) * 0.15;
  const dcBonus = (team.coaches.dc.ovr - 82) * 0.15;

  const off = Math.round(Math.min(99, Math.max(65, avg(offPlayers) + hcBonus + ocBonus)));
  const def = Math.round(Math.min(99, Math.max(65, avg(defPlayers) + hcBonus + dcBonus)));
  const ovr = Math.round((off + def) / 2);

  return { ovr, off, def };
}

export function generateSeasonSchedule(teams: Team[]): ScheduledGame[] {
  // Generate 18-week NFL schedule supporting 32+ teams (even or odd counts)
  const ids = teams.map((t) => t.id);
  const isOdd = ids.length % 2 === 1;
  const slots = isOdd ? [...ids, '__BYE__'] : [...ids];
  const n = slots.length;
  const schedule: ScheduledGame[] = [];

  const rotated = [...slots];
  const roundCount = isOdd ? 18 : 17;
  const rounds: [string, string][][] = [];

  for (let r = 0; r < roundCount; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const t1 = rotated[i];
      const t2 = rotated[n - 1 - i];
      if (t1 !== '__BYE__' && t2 !== '__BYE__') {
        pairs.push(r % 2 === 0 ? [t1, t2] : [t2, t1]);
      }
    }
    rounds.push(pairs);
    const last = rotated.pop()!;
    rotated.splice(1, 0, last);
  }

  const cleanWeeks: [string, string][][] = Array.from({ length: 18 }, () => []);

  if (isOdd) {
    // 18 rounds with __BYE__ gives each team natural byes across 18 weeks
    for (let w = 0; w < 18; w++) {
      cleanWeeks[w] = rounds[w] ?? [];
    }
  } else {
    const usedInWeek18 = new Set<string>();
    const maxWeek18Games = Math.floor(ids.length / 2);
    for (let w = 0; w < 17; w++) {
      const pairs = [...rounds[w]];
      if (w >= 4 && w <= 12) {
        let movedThisWeek = 0;
        const kept: [string, string][] = [];
        for (const pair of pairs) {
          if (
            movedThisWeek < 2 &&
            cleanWeeks[17].length < maxWeek18Games &&
            !usedInWeek18.has(pair[0]) &&
            !usedInWeek18.has(pair[1])
          ) {
            usedInWeek18.add(pair[0]);
            usedInWeek18.add(pair[1]);
            cleanWeeks[17].push(pair);
            movedThisWeek++;
          } else {
            kept.push(pair);
          }
        }
        cleanWeeks[w] = kept;
      } else {
        cleanWeeks[w] = pairs;
      }
    }
  }

  cleanWeeks.forEach((pairs, wIdx) => {
    pairs.forEach(([homeTeamId, awayTeamId], gIdx) => {
      schedule.push({
        id: `w${wIdx + 1}_g${gIdx + 1}_${homeTeamId}_${awayTeamId}`,
        week: wIdx + 1,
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
    };
  });

  const team: Team = {
    id: teamId,
    city: spec.city,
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
      },
    },
    wins: 0,
    losses: 0,
    ties: 0,
    pf: 0,
    pa: 0,
    ownerFunds: 480,
    ticketPrice: 140,
    concessionPrice: 24,
    fanInterest: spec.fanDemand,
    deadMoney: 4.0,
    isExpansion: true,
    joinedSeasonYear: seasonYear,
  };

  return { team, roster };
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
} {
  const home = teams.find((t) => t.id === game.homeTeamId)!;
  const away = teams.find((t) => t.id === game.awayTeamId)!;
  const homeRat = getTeamRatings(home, players);
  const awayRat = getTeamRatings(away, players);

  const diffEdge = difficulty === 'ALL_MADDEN' ? 1.5 : difficulty === 'ALL_PRO' ? 1 : 0;
  const homePower = homeRat.ovr + 2.2 + (Math.random() * 14 - 7); // Home field advantage
  const awayPower = awayRat.ovr + diffEdge + (Math.random() * 14 - 7);

  const makeQtrPts = (power: number) => {
    const base = Math.max(0, Math.round((power - 68) * 0.25 + Math.random() * 9));
    // Snap to realistic NFL scores (0, 3, 6, 7, 10, 14)
    const buckets = [0, 0, 3, 3, 7, 7, 7, 10, 14];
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
    if (game.isPlayoff) {
      // Playoff OT guarantees a winner
      if (roll >= 0.5) {
        const otPts = Math.random() > 0.4 ? 6 : 3;
        hQ.push(otPts);
        aQ.push(0);
        homeScore += otPts;
      } else {
        const otPts = Math.random() > 0.4 ? 6 : 3;
        hQ.push(0);
        aQ.push(otPts);
        awayScore += otPts;
      }
    } else {
      // Regular season OT can end in tie
      if (roll > 0.55) {
        hQ.push(3);
        aQ.push(0);
        homeScore += 3;
      } else if (roll < 0.45) {
        hQ.push(0);
        aQ.push(3);
        awayScore += 3;
      } else {
        hQ.push(3);
        aQ.push(3);
        homeScore += 3;
        awayScore += 3;
      }
    }
  }

  // Distribute realistic stats to starters on both teams (precomputed O(N) lookup)
  const buildTeamRoleMap = (teamId: string) => {
    const teamPlayers = players.filter((pl) => pl.teamId === teamId && pl.suspensionWeeks === 0);
    let qb1Id: string | undefined;
    let qbBest = -1;
    let rb1Id: string | undefined;
    let rbBest = -1;
    const wrCandidates: Player[] = [];
    const defIds = new Set<string>();

    for (const pl of teamPlayers) {
      if (pl.position === 'QB' && pl.ovr > qbBest) {
        qbBest = pl.ovr;
        qb1Id = pl.id;
      } else if (pl.position === 'RB' && pl.ovr > rbBest) {
        rbBest = pl.ovr;
        rb1Id = pl.id;
      } else if (pl.position === 'WR' || pl.position === 'TE') {
        wrCandidates.push(pl);
      } else if (pl.position === 'DL' || pl.position === 'LB' || pl.position === 'CB' || pl.position === 'S') {
        defIds.add(pl.id);
      }
    }
    wrCandidates.sort((a, b) => b.ovr - a.ovr);
    const wrTopIds = wrCandidates.slice(0, 3).map((w) => w.id);
    return { qb1Id, rb1Id, wrTopIds, defIds };
  };

  const homeRoles = buildTeamRoleMap(home.id);
  const awayRoles = buildTeamRoleMap(away.id);
  const boxScore: Record<string, LiveGameBoxEntry> = {};
  let bestMvpScore = -1;
  let mvpName = homeScore >= awayScore ? `${home.abbr} Offense` : `${away.abbr} Offense`;
  let mvpLine = `${Math.max(homeScore, awayScore)}–${Math.min(homeScore, awayScore)}`;

  const updatedPlayers = players.map((p) => {
    if ((p.teamId !== home.id && p.teamId !== away.id) || p.suspensionWeeks > 0) return p;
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

    if (roles.qb1Id && p.id === roles.qb1Id) {
      gPassYds = Math.round(175 + Math.random() * 145 + (p.ovr - 80) * 3);
      gPassTD = Math.max(0, Math.round(totalTDs * 0.68));
      gIntThrown = Math.random() < 0.38 ? 1 : 0;
      stats.passYards += gPassYds;
      stats.passTD += gPassTD;
      stats.interceptions += gIntThrown;
    } else if (roles.rb1Id && p.id === roles.rb1Id) {
      gRushYds = Math.round(45 + Math.random() * 78 + (p.ovr - 80) * 1.5);
      gRushTD = Math.max(0, totalTDs - Math.round(totalTDs * 0.68));
      stats.rushYards += gRushYds;
      stats.rushTD += gRushTD;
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
        if (Math.random() < 0.35) gSacks = 1;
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
        intThrown: gIntThrown,
        rushYds: gRushYds,
        rushTD: gRushTD,
        rec: gRec,
        recYds: gRecYds,
        recTD: gRecTD,
        tackles: gTackles,
        sacks: gSacks,
        defInt: gDefInt,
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

  return {
    homeScore,
    awayScore,
    quarterScores: { home: hQ, away: aQ },
    overtime,
    updatedPlayers,
    boxScore,
    mvpName,
    mvpLine,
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
  round: number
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
  };
}

export function buildTeamPosMaxMap(teamId: string, allPlayers: Player[]): Partial<Record<Position, number>> {
  const posMax: Partial<Record<Position, number>> = {};
  for (let i = 0; i < allPlayers.length; i++) {
    const p = allPlayers[i];
    if (p.teamId !== teamId || p.suspensionWeeks > 0) continue;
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


