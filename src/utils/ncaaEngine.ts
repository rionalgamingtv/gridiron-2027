import {
  NCAA_BOWL_SLATE,
  NCAA_CONFERENCES,
  generateNcaaRecruitPool,
} from '../data/ncaa2026Teams';
import {
  CollegeClassYear,
  HeismanWatchCandidate,
  NcaaConferenceId,
  NcaaPollEntry,
  NcaaRecruitingClassRankEntry,
  NcaaRivalryDefinition,
  NcaaRivalryMatchStatus,
  NcaaTeamNeed,
  NewsItem,
  Player,
  PlayerSeasonStats,
  Position,
  ProBowlSelection,
  RetiredPlayer,
  ScheduledGame,
  SeasonAwardCategory,
  SeasonAwardRecipient,
  SeasonAwardsRecord,
  Team,
} from '../types/nfl';
import { getTeamRatings } from './franchiseEngine';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function emptyStats(): PlayerSeasonStats {
  return {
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
  };
}

/**
 * Generates a 13-week NCAA FBS Regular Season (12 games + 1 random bye week per team)
 * with LOCKED conference matchups and randomized non-conference (OOC) matchups.
 */
export function generateNcaaSeasonSchedule(
  teams: Team[],
  preserveLockedConfFrom?: ScheduledGame[]
): ScheduledGame[] {
  const n = teams.length;
  if (n < 2) return [];

  const teamById = new Map<string, Team>();
  teams.forEach((t) => teamById.set(t.id, t));

  interface RawMatchup {
    homeId: string;
    awayId: string;
    isConf: boolean;
    conf?: NcaaConferenceId;
  }

  const allMatchups: RawMatchup[] = [];
  const gameCount = new Map<string, number>();
  const pairedKeys = new Set<string>();
  teams.forEach((t) => gameCount.set(t.id, 0));

  const pairKey = (a: string, b: string) => (a < b ? `${a}__${b}` : `${b}__${a}`);

  const addMatchup = (a: string, b: string, isConf: boolean, conf?: NcaaConferenceId): boolean => {
    if (a === b) return false;
    const key = pairKey(a, b);
    if (pairedKeys.has(key)) return false;
    if ((gameCount.get(a) ?? 0) >= 12 || (gameCount.get(b) ?? 0) >= 12) return false;
    pairedKeys.add(key);
    gameCount.set(a, (gameCount.get(a) ?? 0) + 1);
    gameCount.set(b, (gameCount.get(b) ?? 0) + 1);
    const flip = Math.random() < 0.5;
    allMatchups.push({
      homeId: flip ? a : b,
      awayId: flip ? b : a,
      isConf,
      conf,
    });
    return true;
  };

  // 1. Locked Conference Games
  if (preserveLockedConfFrom && preserveLockedConfFrom.length > 0) {
    preserveLockedConfFrom
      .filter((g) => g.lockedConferenceGame && !g.isConferenceChampionship && !g.isBowlGame)
      .forEach((g) => {
        if (teamById.has(g.homeTeamId) && teamById.has(g.awayTeamId)) {
          addMatchup(g.homeTeamId, g.awayTeamId, true, g.ncaaConference);
        }
      });
  } else {
    const byConf = new Map<NcaaConferenceId, Team[]>();
    teams.forEach((t) => {
      const c = t.ncaaConference ?? 'IND';
      const list = byConf.get(c) ?? [];
      list.push(t);
      byConf.set(c, list);
    });

    byConf.forEach((confTeams, confId) => {
      const targetConfGames = NCAA_CONFERENCES[confId]?.lockedConfGames ?? 0;
      if (targetConfGames <= 0 || confTeams.length < 2) return;

      const cIds = shuffle(confTeams.map((t) => t.id));
      const cSize = cIds.length;
      const confCount = new Map<string, number>();
      cIds.forEach((id) => confCount.set(id, 0));

      // Deterministic circle rotation guarantees balanced locked conference pairings
      const maxRounds = Math.min(cSize - 1, targetConfGames);
      const half = Math.floor(cSize / 2);
      const circle = [...cIds];
      const hasGhost = cSize % 2 === 1;
      if (hasGhost) circle.push('__BYE__');
      const m = circle.length;

      for (let round = 0; round < maxRounds; round++) {
        for (let i = 0; i < m / 2; i++) {
          const t1 = circle[i];
          const t2 = circle[m - 1 - i];
          if (t1 === '__BYE__' || t2 === '__BYE__') continue;
          if ((confCount.get(t1) ?? 0) < targetConfGames && (confCount.get(t2) ?? 0) < targetConfGames) {
            if (addMatchup(t1, t2, true, confId)) {
              confCount.set(t1, (confCount.get(t1) ?? 0) + 1);
              confCount.set(t2, (confCount.get(t2) ?? 0) + 1);
            }
          }
        }
        // Rotate all except index 0
        const last = circle.pop()!;
        circle.splice(1, 0, last);
      }
      // If odd number of teams needed an extra conference game to hit target, top up
      for (const idA of cIds) {
        while ((confCount.get(idA) ?? 0) < Math.min(targetConfGames, cSize - 1)) {
          const cand = cIds.find(
            (idB) =>
              idB !== idA &&
              !pairedKeys.has(pairKey(idA, idB)) &&
              (confCount.get(idB) ?? 0) < targetConfGames
          );
          if (!cand) break;
          addMatchup(idA, cand, true, confId);
          confCount.set(idA, (confCount.get(idA) ?? 0) + 1);
          confCount.set(cand, (confCount.get(cand) ?? 0) + 1);
        }
      }
      void half;
    });
  }

  // 2. Randomized Non-Conference (OOC) Games up to 12 games per team
  const allIds = teams.map((t) => t.id);
  for (let pass = 0; pass < 20; pass++) {
    const needing = shuffle(allIds.filter((id) => (gameCount.get(id) ?? 0) < 12));
    if (needing.length < 2) break;
    needing.sort((a, b) => (gameCount.get(a) ?? 0) - (gameCount.get(b) ?? 0));
    let madeProgress = false;
    for (let i = 0; i < needing.length; i++) {
      const a = needing[i];
      if ((gameCount.get(a) ?? 0) >= 12) continue;
      const confA = teamById.get(a)?.ncaaConference;
      // Prefer non-conference opponents
      const cands = shuffle(
        allIds.filter(
          (b) =>
            b !== a &&
            (gameCount.get(b) ?? 0) < 12 &&
            !pairedKeys.has(pairKey(a, b)) &&
            teamById.get(b)?.ncaaConference !== confA
        )
      );
      const fallbackCands =
        cands.length > 0
          ? cands
          : shuffle(
              allIds.filter(
                (b) => b !== a && (gameCount.get(b) ?? 0) < 12 && !pairedKeys.has(pairKey(a, b))
              )
            );
      if (fallbackCands.length > 0) {
        addMatchup(a, fallbackCands[0], false);
        madeProgress = true;
      }
    }
    if (!madeProgress) break;
  }

  // 3. Place matchups across Weeks 1..13 cleanly (OOC skewed earlier Weeks 1..4, Conf Weeks 4..13)
  const sortedMatchups = [
    ...shuffle(allMatchups.filter((m) => !m.isConf)),
    ...shuffle(allMatchups.filter((m) => m.isConf)),
  ];

  // Assign each team a random bye week between 4 and 11
  const teamWeeksUsed = new Map<string, Set<number>>();
  teams.forEach((t, idx) => {
    const byeW = 4 + ((idx + Math.floor(Math.random() * 8)) % 8);
    teamWeeksUsed.set(t.id, new Set([byeW]));
  });

  const weekBuckets = new Map<number, RawMatchup[]>();
  for (let w = 1; w <= 13; w++) weekBuckets.set(w, []);

  const unplaced: RawMatchup[] = [];
  for (const m of sortedMatchups) {
    const usedA = teamWeeksUsed.get(m.homeId)!;
    const usedB = teamWeeksUsed.get(m.awayId)!;
    const weekOrder = m.isConf
      ? shuffle([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]).concat([1, 2, 3])
      : shuffle([1, 2, 3, 4]).concat(shuffle([5, 6, 7, 8, 9, 10, 11, 12, 13]));
    const pickedW = weekOrder.find((w) => !usedA.has(w) && !usedB.has(w));
    if (pickedW !== undefined) {
      usedA.add(pickedW);
      usedB.add(pickedW);
      weekBuckets.get(pickedW)!.push(m);
    } else {
      unplaced.push(m);
    }
  }

  // Greedy fallback placement for any unplaced matchup (if a team's bye blocked last slot, allow overriding bye only if needed)
  for (const m of unplaced) {
    const usedA = teamWeeksUsed.get(m.homeId)!;
    const usedB = teamWeeksUsed.get(m.awayId)!;
    let placed = false;
    for (let w = 1; w <= 13; w++) {
      if (!usedA.has(w) && !usedB.has(w)) {
        usedA.add(w);
        usedB.add(w);
        weekBuckets.get(w)!.push(m);
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Find week where teams have least conflicts (fallback)
      for (let w = 1; w <= 13; w++) {
        const weekGames = weekBuckets.get(w)!;
        const aBusy = weekGames.some((g) => g.homeId === m.homeId || g.awayId === m.homeId || g.homeId === m.awayId || g.awayId === m.awayId);
        if (!aBusy) {
          weekGames.push(m);
          placed = true;
          break;
        }
      }
    }
  }

  const out: ScheduledGame[] = [];
  for (let w = 1; w <= 13; w++) {
    const games = weekBuckets.get(w) ?? [];
    games.forEach((m, gIdx) => {
      out.push({
        id: `ncaa_w${w}_g${gIdx}_${m.homeId}_${m.awayId}`,
        week: w,
        homeTeamId: m.homeId,
        awayTeamId: m.awayId,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isConferenceGame: m.isConf,
        lockedConferenceGame: m.isConf,
        ncaaConference: m.conf,
      });
    });
  }

  return out;
}

export function appendNcaaSchoolToSchedule(
  schedule: ScheduledGame[],
  newTeam: Team,
  allTeams: Team[],
  currentWeek: number
): ScheduledGame[] {
  const anyPlayed = schedule.some((g) => g.played);
  if (!anyPlayed && currentWeek <= 1) {
    return generateNcaaSeasonSchedule(allTeams);
  }

  const others = allTeams.filter((t) => t.id !== newTeam.id);
  const confPeers = others.filter((t) => t.ncaaConference === newTeam.ncaaConference);
  const nonConfPeers = others.filter((t) => t.ncaaConference !== newTeam.ncaaConference);
  const pairedOppIds = new Set<string>();
  const additions: ScheduledGame[] = [];

  for (let w = Math.max(1, currentWeek); w <= 13; w++) {
    const weekGames = schedule.filter((g) => g.week === w);
    const busyIds = new Set<string>();
    weekGames.forEach((g) => {
      busyIds.add(g.homeTeamId);
      busyIds.add(g.awayTeamId);
    });

    const preferConf = w >= 4 && confPeers.length > 0;
    const pool = preferConf ? [...confPeers, ...nonConfPeers] : [...nonConfPeers, ...confPeers];
    const idleOpp = pool.find((t) => !busyIds.has(t.id) && !pairedOppIds.has(t.id));
    const fallbackOpp =
      idleOpp ??
      pool.find((t) => !pairedOppIds.has(t.id)) ??
      others[(w * 7) % others.length];

    if (!fallbackOpp) continue;
    pairedOppIds.add(fallbackOpp.id);
    const isConfGame = fallbackOpp.ncaaConference === newTeam.ncaaConference;
    const isHome = w % 2 === 1;
    additions.push({
      id: `ncaa_custom_w${w}_${newTeam.id}_${fallbackOpp.id}`,
      week: w,
      homeTeamId: isHome ? newTeam.id : fallbackOpp.id,
      awayTeamId: isHome ? fallbackOpp.id : newTeam.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
      isConferenceGame: isConfGame,
      lockedConferenceGame: isConfGame,
      ncaaConference: isConfGame ? newTeam.ncaaConference : undefined,
    });
  }

  return [...schedule, ...additions];
}

/**
 * Weekly AP Top 25 & CFP Poll Rankings Engine
 * Balances undefeated/record resume with Quality Wins (Top-10 / Top-25 / Road),
 * Quality Losses vs Bad Losses, Strength of Schedule (SOS), Margin, and Head-to-Head.
 */
export function computeNcaaPollRankings(
  teams: Team[],
  players: Player[],
  schedule: ScheduledGame[],
  prevRankMap?: Map<string, number>
): { rankings: NcaaPollEntry[]; rankByTeamId: Map<string, number> } {
  const teamMap = new Map<string, Team>();
  const teamWinPct = new Map<string, number>();
  const teamOvrMap = new Map<string, number>();
  teams.forEach((t) => {
    teamMap.set(t.id, t);
    const gp = t.wins + t.losses + t.ties;
    teamWinPct.set(t.id, gp > 0 ? (t.wins + t.ties * 0.5) / gp : 0.5);
    teamOvrMap.set(t.id, getTeamRatings(t, players).ovr);
  });

  // Collect played games per team & compute Strength of Schedule (opponent win%)
  const playedByTeam = new Map<string, ScheduledGame[]>();
  const oppWinSum = new Map<string, number>();
  const oppCount = new Map<string, number>();
  const h2hWins = new Map<string, Set<string>>();

  schedule.forEach((g) => {
    if (!g.played) return;
    if (!playedByTeam.has(g.homeTeamId)) playedByTeam.set(g.homeTeamId, []);
    if (!playedByTeam.has(g.awayTeamId)) playedByTeam.set(g.awayTeamId, []);
    playedByTeam.get(g.homeTeamId)!.push(g);
    playedByTeam.get(g.awayTeamId)!.push(g);

    oppWinSum.set(g.homeTeamId, (oppWinSum.get(g.homeTeamId) ?? 0) + (teamWinPct.get(g.awayTeamId) ?? 0.5));
    oppCount.set(g.homeTeamId, (oppCount.get(g.homeTeamId) ?? 0) + 1);
    oppWinSum.set(g.awayTeamId, (oppWinSum.get(g.awayTeamId) ?? 0) + (teamWinPct.get(g.homeTeamId) ?? 0.5));
    oppCount.set(g.awayTeamId, (oppCount.get(g.awayTeamId) ?? 0) + 1);

    if (g.homeScore > g.awayScore) {
      if (!h2hWins.has(g.homeTeamId)) h2hWins.set(g.homeTeamId, new Set());
      h2hWins.get(g.homeTeamId)!.add(g.awayTeamId);
    } else if (g.awayScore > g.homeScore) {
      if (!h2hWins.has(g.awayTeamId)) h2hWins.set(g.awayTeamId, new Set());
      h2hWins.get(g.awayTeamId)!.add(g.homeTeamId);
    }
  });

  // Pass 1: Preliminary seedings (1..134) so Quality Wins & Losses know opponent rank tier
  const prelim = teams.map((t) => {
    const gp = t.wins + t.losses + t.ties;
    const winPct = gp > 0 ? (t.wins + t.ties * 0.5) / gp : 0.5;
    const sos = (oppCount.get(t.id) ?? 0) > 0 ? oppWinSum.get(t.id)! / oppCount.get(t.id)! : 0.5;
    const ovr = teamOvrMap.get(t.id) ?? 75;
    const prestige = t.prestige ?? 75;
    const confMeta = NCAA_CONFERENCES[t.ncaaConference ?? 'IND'];
    const tierBonus = confMeta?.tier === 'Power 4' ? 36 : t.id === 'ncaa_nd' ? 34 : 10;
    const ptDiff = gp > 0 ? Math.max(-24, Math.min(28, (t.pf - t.pa) / gp)) : 0;
    const inertia = gp === 0 ? 1 : Math.max(0.32, 1 - gp * 0.08);
    const baseScore =
      gp === 0
        ? ovr * 9.5 + prestige * 7.2 + tierBonus * 2
        : winPct * 780 +
          t.wins * 34 -
          t.losses * 115 +
          sos * 210 +
          (ovr * 3.6 + prestige * 1.5) * inertia +
          ptDiff * 3.2 +
          tierBonus;
    return { id: t.id, baseScore, sos };
  });

  const prelimRankMap = new Map<string, number>();
  [...prelim]
    .sort((a, b) => b.baseScore - a.baseScore)
    .forEach((p, idx) => prelimRankMap.set(p.id, idx + 1));

  // Pass 2: Full Resume Evaluation with Quality Wins & Quality/Bad Losses
  const scored = teams.map((t) => {
    const gp = t.wins + t.losses + t.ties;
    const winPct = gp > 0 ? (t.wins + t.ties * 0.5) / gp : 0.5;
    const sos = (oppCount.get(t.id) ?? 0) > 0 ? oppWinSum.get(t.id)! / oppCount.get(t.id)! : 0.5;
    const ovr = teamOvrMap.get(t.id) ?? 75;
    const prestige = t.prestige ?? 75;
    const confMeta = NCAA_CONFERENCES[t.ncaaConference ?? 'IND'];
    const tierBonus = confMeta?.tier === 'Power 4' ? 34 : t.id === 'ncaa_nd' ? 32 : 8;
    const ptDiff = gp > 0 ? Math.max(-24, Math.min(28, (t.pf - t.pa) / gp)) : 0;

    let qualityWins = 0;
    let top10Wins = 0;
    let qualityLosses = 0;
    let badLosses = 0;
    let gameQualityDelta = 0;

    const myGames = playedByTeam.get(t.id) ?? [];
    for (const g of myGames) {
      const isHome = g.homeTeamId === t.id;
      const oppId = isHome ? g.awayTeamId : g.homeTeamId;
      const opp = teamMap.get(oppId);
      const myScore = isHome ? g.homeScore : g.awayScore;
      const oppScore = isHome ? g.awayScore : g.homeScore;
      const margin = myScore - oppScore;
      const oppRank = prelimRankMap.get(oppId) ?? 70;
      const oppWinPct = teamWinPct.get(oppId) ?? 0.5;
      const oppOvr = teamOvrMap.get(oppId) ?? 74;
      const oppConfTier = NCAA_CONFERENCES[opp?.ncaaConference ?? 'IND']?.tier;
      const isRoadOrNeutral = !isHome || Boolean(g.neutralSite);

      if (margin > 0) {
        // WIN EVALUATION
        let winVal = 24;
        if (oppRank <= 10 || (oppOvr >= 86 && oppWinPct >= 0.65)) {
          winVal += 58 + (isRoadOrNeutral ? 12 : 0);
          top10Wins += 1;
          qualityWins += 1;
        } else if (oppRank <= 25 || (oppWinPct >= 0.60 && oppOvr >= 79)) {
          winVal += 34 + (isRoadOrNeutral ? 8 : 0);
          qualityWins += 1;
        } else if (oppWinPct >= 0.50 || oppConfTier === 'Power 4') {
          winVal += 14 + (isRoadOrNeutral ? 4 : 0);
        } else if (oppWinPct < 0.35 && oppOvr < 74) {
          winVal += 3; // Minimal credit for defeating struggling lower-tier teams
        } else {
          winVal += 8;
        }
        // Controlled margin credit (prevents running up 70-pt blowouts from skewing poll)
        winVal += Math.min(14, Math.floor(margin / 7) * 3);
        if (margin <= 3 && oppWinPct < 0.40) winVal -= 5;
        if (g.isConferenceChampionship) winVal += 28;
        gameQualityDelta += winVal;
      } else if (margin < 0) {
        // LOSS EVALUATION (Quality Loss forgiveness vs Bad Loss penalty)
        const absMargin = Math.abs(margin);
        const isTop10Opp = oppRank <= 10;
        const isTop25Opp = oppRank <= 25;
        const isWeakOpp = oppWinPct < 0.45 || oppRank > 72 || oppOvr < 74;

        let lossDelta = -58;
        if ((isTop10Opp || (isTop25Opp && isRoadOrNeutral)) && absMargin <= 8) {
          // Quality Loss: close defeat to an elite / ranked opponent (road/neutral)
          lossDelta = -26;
          qualityLosses += 1;
        } else if (isTop10Opp) {
          lossDelta = absMargin >= 21 ? -54 : -40;
          if (absMargin <= 12) qualityLosses += 1;
        } else if (oppRank <= 35 && absMargin <= 8) {
          lossDelta = -46;
        } else if (isWeakOpp) {
          // Bad Loss: losing to sub-.500 or lower-tier opponent hurts sharply
          lossDelta = -98 - (isHome ? 14 : 0) - (absMargin >= 17 ? 16 : 0);
          badLosses += 1;
        } else if (absMargin >= 21) {
          lossDelta = -78;
          badLosses += 1;
        }
        gameQualityDelta += lossDelta;
      }
    }

    // Taper preseason talent/prestige weight as real game sample grows
    const inertia = gp === 0 ? 1 : Math.max(0.28, 1 - gp * 0.085);
    const resumeScore =
      gp === 0
        ? ovr * 9.5 + prestige * 7.5 + tierBonus * 2
        : winPct * 680 +
          gameQualityDelta +
          sos * 225 +
          (ovr * 3.2 + prestige * 1.4) * inertia +
          ptDiff * 2.8 +
          tierBonus;

    return {
      team: t,
      sos,
      score: resumeScore,
      qualityWins,
      top10Wins,
      qualityLosses,
      badLosses,
    };
  });

  // Assign SOS Ranks
  const sosOrdered = [...scored].sort((a, b) => b.sos - a.sos);
  const sosRankMap = new Map<string, number>();
  sosOrdered.forEach((item, idx) => sosRankMap.set(item.team.id, idx + 1));

  const pollOrdered = [...scored].sort((a, b) => b.score - a.score);

  // Light head-to-head tiebreak swap if adjacent teams are within 28 resume points
  for (let i = 0; i < pollOrdered.length - 1; i++) {
    const hi = pollOrdered[i];
    const lo = pollOrdered[i + 1];
    if (hi.score - lo.score <= 28 && h2hWins.get(lo.team.id)?.has(hi.team.id)) {
      pollOrdered[i] = lo;
      pollOrdered[i + 1] = hi;
    }
  }

  const rankByTeamId = new Map<string, number>();

  const rankings: NcaaPollEntry[] = pollOrdered.map((item, idx) => {
    const rank = idx + 1;
    rankByTeamId.set(item.team.id, rank);
    const t = item.team;
    const cw = t.confWins ?? 0;
    const cl = t.confLosses ?? 0;
    const prev = prevRankMap?.get(t.id) ?? null;
    const points = Math.max(0, Math.round(1600 - idx * 58));
    return {
      rank,
      prevRank: prev && prev <= 25 ? prev : null,
      teamId: t.id,
      points,
      recordLabel: `${t.wins}-${t.losses}`,
      confRecordLabel: `${cw}-${cl}`,
      sosRank: sosRankMap.get(t.id) ?? 65,
      firstPlaceVotes: idx === 0 ? 54 : idx === 1 ? 7 : idx === 2 ? 2 : 0,
      qualityWins: item.qualityWins,
      top10Wins: item.top10Wins,
      qualityLosses: item.qualityLosses,
      badLosses: item.badLosses,
      resumeScore: Math.round(item.score),
    };
  });

  return { rankings, rankByTeamId };
}

/**
 * Generates Week 14 Conference Championship Games for every conference with hasChampGame=true
 */
export function generateNcaaConferenceChampionships(
  teams: Team[],
  rankByTeamId: Map<string, number>
): ScheduledGame[] {
  const games: ScheduledGame[] = [];
  const confIds = Object.keys(NCAA_CONFERENCES) as NcaaConferenceId[];

  confIds.forEach((confId) => {
    const meta = NCAA_CONFERENCES[confId];
    if (!meta.hasChampGame) return;
    const members = teams.filter((t) => t.ncaaConference === confId);
    if (members.length < 2) return;

    const sorted = [...members].sort((a, b) => {
      const aCw = a.confWins ?? 0;
      const aCl = a.confLosses ?? 0;
      const bCw = b.confWins ?? 0;
      const bCl = b.confLosses ?? 0;
      const aCpct = aCw + aCl > 0 ? aCw / (aCw + aCl) : 0.5;
      const bCpct = bCw + bCl > 0 ? bCw / (bCw + bCl) : 0.5;
      if (bCpct !== aCpct) return bCpct - aCpct;
      if (b.wins !== a.wins) return b.wins - a.wins;
      const rA = rankByTeamId.get(a.id) ?? 999;
      const rB = rankByTeamId.get(b.id) ?? 999;
      return rA - rB;
    });

    const home = sorted[0];
    const away = sorted[1];
    const venue = meta.champVenue === 'Home of #1 Seed' ? home.stadium.name : meta.champVenue;
    const city = meta.champCity === 'Campus Site' ? `${home.city}, ${home.state ?? ''}` : meta.champCity;

    games.push({
      id: `ncaa_ccg_${confId}`,
      week: 14,
      homeTeamId: home.id,
      awayTeamId: away.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
      isPlayoff: true,
      isConferenceGame: true,
      isConferenceChampionship: true,
      ncaaConference: confId,
      roundName: meta.champGameName,
      bowlName: meta.champGameName,
      bowlVenue: `${venue} (${city})`,
      neutralSite: meta.champVenue !== 'Home of #1 Seed',
    });
  });

  return games;
}

/**
 * Computes 12-Team CFP Seeds + Generates Week 15..18 CFP & All 40+ NCAA Bowl Games
 */
export function generateNcaaBowlAndCfpGames(
  week: 15 | 16 | 17 | 18,
  teams: Team[],
  rankings: NcaaPollEntry[],
  existingSchedule: ScheduledGame[]
): ScheduledGame[] {
  const rankMap = new Map<string, number>();
  rankings.forEach((r) => rankMap.set(r.teamId, r.rank));
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));

  // Identify Conference Champions from Week 14 games
  const confChamps: Team[] = [];
  existingSchedule
    .filter((g) => g.week === 14 && g.isConferenceChampionship && g.played)
    .forEach((g) => {
      const winId = g.homeScore >= g.awayScore ? g.homeTeamId : g.awayTeamId;
      const t = teamMap.get(winId);
      if (t) confChamps.push(t);
    });

  // Fallback if Week 14 wasn't played yet: take highest-ranked per conference
  if (confChamps.length === 0) {
    (Object.keys(NCAA_CONFERENCES) as NcaaConferenceId[]).forEach((cId) => {
      if (!NCAA_CONFERENCES[cId].hasChampGame) return;
      const top = teams
        .filter((t) => t.ncaaConference === cId)
        .sort((a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999))[0];
      if (top) confChamps.push(top);
    });
  }

  // Top 5 conference champions earn CFP Auto-Bids; Top 4 get 1st-round byes
  const sortedChamps = [...confChamps].sort(
    (a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999)
  );
  const top4Byes = sortedChamps.slice(0, 4);
  const autoChamp5 = sortedChamps.slice(4, 5);
  const autoIds = new Set([...top4Byes, ...autoChamp5].map((t) => t.id));

  const atLarge = rankings
    .map((r) => teamMap.get(r.teamId)!)
    .filter((t) => t && !autoIds.has(t.id))
    .slice(0, 7);

  // Seeds 1..4 = Top 4 Conf Champs; Seeds 5..12 = Remaining 8 ordered by CFP/AP Rank
  const remaining8 = [...autoChamp5, ...atLarge].sort(
    (a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999)
  );
  const cfp12 = [...top4Byes, ...remaining8];
  const cfpIds = new Set(cfp12.map((t) => t.id));

  const out: ScheduledGame[] = [];

  if (week === 15) {
    // 1. CFP First Round (Seeds 5-8 host Seeds 9-12 on campus)
    const r1Pairs: [number, number, string][] = [
      [4, 11, 'CFP First Round (#5 vs #12)'],
      [5, 10, 'CFP First Round (#6 vs #11)'],
      [6, 9, 'CFP First Round (#7 vs #10)'],
      [7, 8, 'CFP First Round (#8 vs #9)'],
    ];
    r1Pairs.forEach(([hIdx, aIdx, label], idx) => {
      const h = cfp12[hIdx];
      const a = cfp12[aIdx];
      if (!h || !a) return;
      out.push({
        id: `cfp_r1_${idx}`,
        week: 15,
        homeTeamId: h.id,
        awayTeamId: a.id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPlayoff: true,
        isCfpPlayoff: true,
        isBowlGame: true,
        roundName: label,
        bowlName: label,
        bowlVenue: `${h.stadium.name} (${h.city})`,
        neutralSite: false,
      });
    });

    // 2. Week 15 Bowl Games (bowl-eligible teams outside CFP)
    const eligiblePool = rankings
      .map((r) => teamMap.get(r.teamId)!)
      .filter((t) => t && !cfpIds.has(t.id) && t.wins >= 6);
    // Reserve top 24 non-CFP bowl teams for Week 16 Major Bowls (12 games * 2 teams = 24), remainder in Week 15 Bowls
    const week15Pool = eligiblePool.slice(24);
    const week15Bowls = NCAA_BOWL_SLATE.filter((b) => b.week === 15);
    for (let i = 0; i < week15Bowls.length; i++) {
      const t1 = week15Pool[i * 2];
      const t2 = week15Pool[i * 2 + 1];
      if (!t1 || !t2) break;
      const spec = week15Bowls[i];
      out.push({
        id: `ncaa_${spec.id}`,
        week: 15,
        homeTeamId: t1.id,
        awayTeamId: t2.id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPlayoff: true,
        isBowlGame: true,
        roundName: spec.name,
        bowlName: spec.name,
        bowlVenue: `${spec.venue} (${spec.city})`,
        bowlSponsor: spec.sponsor,
        neutralSite: true,
      });
    }
    return out;
  }

  if (week === 16) {
    // 1. CFP Quarterfinals (New Year's Six Bowls)
    const r1Games = existingSchedule.filter((g) => g.week === 15 && g.isCfpPlayoff);
    const getWinner = (g: ScheduledGame | undefined, fallback: Team): Team => {
      if (!g || !g.played) return fallback;
      const wId = g.homeScore >= g.awayScore ? g.homeTeamId : g.awayTeamId;
      return teamMap.get(wId) ?? fallback;
    };

    const qfBowls = NCAA_BOWL_SLATE.filter((b) => b.tier === 'CFP_QF');
    const qfMatchups: [Team, Team, typeof qfBowls[0]][] = [
      [cfp12[0], getWinner(r1Games[3], cfp12[7]), qfBowls[0]], // #1 vs 8/9 (Rose Bowl)
      [cfp12[1], getWinner(r1Games[2], cfp12[6]), qfBowls[1]], // #2 vs 7/10 (Sugar Bowl)
      [cfp12[2], getWinner(r1Games[1], cfp12[5]), qfBowls[2]], // #3 vs 6/11 (Fiesta Bowl)
      [cfp12[3], getWinner(r1Games[0], cfp12[4]), qfBowls[3]], // #4 vs 5/12 (Peach Bowl)
    ];

    qfMatchups.forEach(([h, a, spec]) => {
      if (!h || !a || !spec) return;
      out.push({
        id: `ncaa_${spec.id}`,
        week: 16,
        homeTeamId: h.id,
        awayTeamId: a.id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPlayoff: true,
        isCfpPlayoff: true,
        isBowlGame: true,
        roundName: spec.name,
        bowlName: spec.name,
        bowlVenue: `${spec.venue} (${spec.city})`,
        bowlSponsor: spec.sponsor,
        neutralSite: true,
      });
    });

    // 2. Week 16 Major Bowls (Citrus, Alamo, Pop-Tarts, Gator, Holiday, etc.)
    const alreadyBowled = new Set<string>();
    existingSchedule
      .filter((g) => g.isBowlGame)
      .forEach((g) => {
        alreadyBowled.add(g.homeTeamId);
        alreadyBowled.add(g.awayTeamId);
      });
    const majorPool = rankings
      .map((r) => teamMap.get(r.teamId)!)
      .filter((t) => t && !cfpIds.has(t.id) && !alreadyBowled.has(t.id) && t.wins >= 6);
    const majorBowls = NCAA_BOWL_SLATE.filter((b) => b.tier === 'MAJOR_BOWL' && b.week === 16);
    for (let i = 0; i < majorBowls.length; i++) {
      const t1 = majorPool[i * 2];
      const t2 = majorPool[i * 2 + 1];
      if (!t1 || !t2) break;
      const spec = majorBowls[i];
      out.push({
        id: `ncaa_${spec.id}`,
        week: 16,
        homeTeamId: t1.id,
        awayTeamId: t2.id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPlayoff: true,
        isBowlGame: true,
        roundName: spec.name,
        bowlName: spec.name,
        bowlVenue: `${spec.venue} (${spec.city})`,
        bowlSponsor: spec.sponsor,
        neutralSite: true,
      });
    }
    return out;
  }

  if (week === 17) {
    // CFP Semifinals (Cotton Bowl & Orange Bowl)
    const qfGames = existingSchedule.filter((g) => g.week === 16 && g.isCfpPlayoff);
    const getWinner = (g: ScheduledGame | undefined, fb: Team): Team => {
      if (!g || !g.played) return fb;
      return teamMap.get(g.homeScore >= g.awayScore ? g.homeTeamId : g.awayTeamId) ?? fb;
    };
    const semiBowls = NCAA_BOWL_SLATE.filter((b) => b.tier === 'CFP_SEMIS');
    const semiPairs: [Team, Team, typeof semiBowls[0]][] = [
      [getWinner(qfGames[0], cfp12[0]), getWinner(qfGames[3], cfp12[3]), semiBowls[0]],
      [getWinner(qfGames[1], cfp12[1]), getWinner(qfGames[2], cfp12[2]), semiBowls[1]],
    ];
    semiPairs.forEach(([h, a, spec]) => {
      if (!h || !a || !spec) return;
      out.push({
        id: `ncaa_${spec.id}`,
        week: 17,
        homeTeamId: h.id,
        awayTeamId: a.id,
        played: false,
        homeScore: 0,
        awayScore: 0,
        isPlayoff: true,
        isCfpPlayoff: true,
        isBowlGame: true,
        roundName: spec.name,
        bowlName: spec.name,
        bowlVenue: `${spec.venue} (${spec.city})`,
        bowlSponsor: spec.sponsor,
        neutralSite: true,
      });
    });
    return out;
  }

  // Week 18: CFP National Championship
  const semiGames = existingSchedule.filter((g) => g.week === 17 && g.isCfpPlayoff);
  const w1 = semiGames[0]
    ? teamMap.get(semiGames[0].homeScore >= semiGames[0].awayScore ? semiGames[0].homeTeamId : semiGames[0].awayTeamId)
    : cfp12[0];
  const w2 = semiGames[1]
    ? teamMap.get(semiGames[1].homeScore >= semiGames[1].awayScore ? semiGames[1].homeTeamId : semiGames[1].awayTeamId)
    : cfp12[1];
  const natSpec = NCAA_BOWL_SLATE.find((b) => b.tier === 'CFP_NAT_CHAMP')!;
  if (w1 && w2) {
    out.push({
      id: `ncaa_${natSpec.id}`,
      week: 18,
      homeTeamId: w1.id,
      awayTeamId: w2.id,
      played: false,
      homeScore: 0,
      awayScore: 0,
      isPlayoff: true,
      isCfpPlayoff: true,
      isBowlGame: true,
      roundName: natSpec.name,
      bowlName: natSpec.name,
      bowlVenue: `${natSpec.venue} (${natSpec.city})`,
      bowlSponsor: natSpec.sponsor,
      neutralSite: true,
    });
  }
  return out;
}

/**
 * NCAA End-of-Season Awards (Heisman, Maxwell, COTY, Davey O'Brien, Doak Walker, Biletnikoff, Nagurski, Freshman OTY)
 */
export function selectNcaaSeasonAwards(
  teams: Team[],
  players: Player[],
  seasonYear: number,
  finalized = true
): SeasonAwardsRecord {
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));
  const active = players.filter((p) => Boolean(p.teamId && teamMap.has(p.teamId)));

  const statLine = (p: Player) => {
    const s = p.stats;
    if (p.position === 'QB') return `${s.passYards.toLocaleString()} YDS · ${s.passTD} TD · ${s.rushYards} RUSH YDS`;
    if (p.position === 'RB') return `${s.rushYards.toLocaleString()} RUSH YDS · ${s.rushTD} TD · ${s.recYards} REC`;
    if (p.position === 'WR' || p.position === 'TE') return `${s.receptions} REC · ${s.recYards.toLocaleString()} YDS · ${s.recTD} TD`;
    return `${s.tackles} TKL · ${s.sacks} SCK · ${s.defInt} INT`;
  };

  const heismanScore = (p: Player): number => {
    const t = teamMap.get(p.teamId!)!;
    const s = p.stats;
    const confMult = NCAA_CONFERENCES[t.ncaaConference ?? 'IND']?.tier === 'Power 4' ? 1.08 : 0.96;
    if (p.position === 'QB') {
      return (p.ovr * 1.4 + s.passYards * 0.036 + s.passTD * 4.2 + s.rushYards * 0.045 + s.rushTD * 4.5 - s.interceptions * 2.5 + t.wins * 7.5) * confMult;
    }
    if (p.position === 'RB') {
      return (p.ovr * 1.3 + s.rushYards * 0.095 + s.rushTD * 5.8 + s.recYards * 0.06 + t.wins * 6.5) * confMult;
    }
    if (p.position === 'WR' || p.position === 'TE') {
      return (p.ovr * 1.3 + s.recYards * 0.092 + s.recTD * 5.8 + s.receptions * 0.7 + t.wins * 6.0) * confMult;
    }
    return (p.ovr * 1.2 + s.tackles * 0.7 + s.sacks * 8.5 + s.defInt * 13 + t.wins * 5.5) * confMult;
  };

  const heismanWinner = [...active].sort((a, b) => heismanScore(b) - heismanScore(a))[0];
  const maxwellWinner =
    [...active].filter((p) => p.id !== heismanWinner.id).sort((a, b) => heismanScore(b) - heismanScore(a))[0] ??
    heismanWinner;
  const qbWinner = [...active.filter((p) => p.position === 'QB')].sort((a, b) => heismanScore(b) - heismanScore(a))[0] ?? heismanWinner;
  const rbWinner = [...active.filter((p) => p.position === 'RB')].sort((a, b) => heismanScore(b) - heismanScore(a))[0] ?? heismanWinner;
  const wrWinner = [...active.filter((p) => p.position === 'WR' || p.position === 'TE')].sort((a, b) => heismanScore(b) - heismanScore(a))[0] ?? heismanWinner;
  const defPool = active.filter((p) => ['DL', 'LB', 'CB', 'S'].includes(p.position));
  const defWinner = [...defPool].sort((a, b) => heismanScore(b) - heismanScore(a))[0] ?? heismanWinner;
  const froshPool = active.filter((p) => p.classYear === 'FR' || p.age <= 19);
  const froshWinner =
    [...(froshPool.length > 0 ? froshPool : active)].sort((a, b) => heismanScore(b) - heismanScore(a))[0] ?? heismanWinner;

  const cotyTeam = [...teams].sort((a, b) => {
    const sc = (t: Team) => t.wins * 12 - t.losses * 4 + (t.pf - t.pa) * 0.2 + Math.max(0, t.wins - ((t.prestige ?? 75) - 65) * 0.38) * 8;
    return sc(b) - sc(a);
  })[0];

  const makeEntry = (
    award: SeasonAwardCategory,
    title: string,
    shortLabel: string,
    p: Player,
    rewardSummary: string
  ): SeasonAwardRecipient => {
    const t = teamMap.get(p.teamId!)!;
    return {
      award,
      title,
      shortLabel,
      recipientId: p.id,
      recipientName: p.name,
      recipientType: 'PLAYER',
      roleOrPos: `${p.position} · ${p.classYear ?? 'JR'}`,
      teamId: t.id,
      teamAbbr: t.abbr,
      teamName: `${t.city} ${t.name}`,
      statSummary: `${statLine(p)} · ${t.wins}-${t.losses}`,
      rewardSummary,
      score: Math.round(heismanScore(p)),
    };
  };

  const awards: SeasonAwardRecipient[] = [
    makeEntry('HEISMAN', 'Heisman Memorial Trophy', 'HEISMAN', heismanWinner, '+3 OVR · +4 AWR · +$1.2M NIL Surge'),
    {
      award: 'COACH_OF_THE_YEAR',
      title: 'Paul “Bear” Bryant Coach of the Year',
      shortLabel: 'COTY',
      recipientId: cotyTeam.coaches.hc.id,
      recipientName: cotyTeam.coaches.hc.name,
      recipientType: 'COACH',
      roleOrPos: 'HC',
      teamId: cotyTeam.id,
      teamAbbr: cotyTeam.abbr,
      teamName: `${cotyTeam.city} ${cotyTeam.name}`,
      statSummary: `${cotyTeam.wins}-${cotyTeam.losses} · ${NCAA_CONFERENCES[cotyTeam.ncaaConference ?? 'IND']?.shortName ?? 'FBS'}`,
      rewardSummary: '+2 Coach OVR · +10% Fan Interest · +$4M NIL Collective Boost',
      score: cotyTeam.wins * 12,
    },
    makeEntry('MAXWELL', 'Maxwell Award (Best All-Around)', 'MAXWELL', maxwellWinner, '+2 OVR · +3 AWR · +$0.8M NIL Surge'),
    makeEntry('DAVEY_OBRIEN', 'Davey O’Brien Award (Top QB)', 'O’BRIEN', qbWinner, '+2 OVR · +3 THA · +$0.7M NIL Surge'),
    makeEntry('DOAK_WALKER', 'Doak Walker Award (Top RB)', 'DOAK', rbWinner, '+2 OVR · +2 SPD · +$0.6M NIL Surge'),
    makeEntry('BILETNIKOFF', 'Fred Biletnikoff Award (Top WR)', 'BILETNIKOFF', wrWinner, '+2 OVR · +3 CTH · +$0.6M NIL Surge'),
    makeEntry('BRONKO_NAGURSKI', 'Bronko Nagurski Trophy (Top DEF)', 'NAGURSKI', defWinner, '+2 OVR · +3 TKL · +$0.7M NIL Surge'),
    makeEntry('FRESHMAN_OF_YEAR', 'Shaun Alexander Freshman of the Year', 'FROSH', froshWinner, '+3 OVR · +4 AWR Breakout'),
  ];

  return { seasonYear, awards, finalized };
}

export function applyNcaaAwardsRewards(params: {
  players: Player[];
  teams: Team[];
  awardsRecord: SeasonAwardsRecord;
}): { players: Player[]; teams: Team[] } {
  const { players, teams, awardsRecord } = params;
  const year = awardsRecord.seasonYear;
  const playerAwards = new Map<string, SeasonAwardCategory[]>();
  let cotyTeamId: string | null = null;

  for (const r of awardsRecord.awards) {
    if (r.recipientType === 'COACH') cotyTeamId = r.teamId;
    else {
      const list = playerAwards.get(r.recipientId) ?? [];
      list.push(r.award);
      playerAwards.set(r.recipientId, list);
    }
  }

  const nextPlayers = players.map((p) => {
    const won = playerAwards.get(p.id);
    if (!won || won.length === 0) return p;
    const prev = p.awardsWon ?? [];
    const fresh = won.filter((cat) => !prev.some((x) => x.seasonYear === year && x.award === cat));
    if (fresh.length === 0) return p;
    const boostOvr = fresh.includes('HEISMAN') || fresh.includes('FRESHMAN_OF_YEAR') ? 3 : 2;
    const boostNil = fresh.includes('HEISMAN') ? 1.2 : 0.65;
    return {
      ...p,
      ovr: Math.min(99, p.ovr + boostOvr),
      awr: Math.min(99, p.awr + 3),
      nilValueM: Number(((p.nilValueM ?? 0.3) + boostNil).toFixed(2)),
      awardsWon: [...prev, ...fresh.map((award) => ({ seasonYear: year, award }))],
    };
  });

  const nextTeams = teams.map((t) => {
    if (t.id !== cotyTeamId) return t;
    return {
      ...t,
      fanInterest: Math.min(100, t.fanInterest + 10),
      nilCollectivesBudgetM: Number(((t.nilCollectivesBudgetM ?? 8) + 4.0).toFixed(1)),
      prestige: Math.min(99, (t.prestige ?? 75) + 2),
      coaches: {
        ...t.coaches,
        hc: { ...t.coaches.hc, ovr: Math.min(99, t.coaches.hc.ovr + 2) },
      },
    };
  });

  return { players: nextPlayers, teams: nextTeams };
}

/**
 * Consensus First-Team & Second-Team All-America Selections
 */
export function selectAllAmericaClass(
  teams: Team[],
  players: Player[],
  _seasonYear: number
): ProBowlSelection[] {
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));
  const quota: { pos: Position; count: number }[] = [
    { pos: 'QB', count: 3 },
    { pos: 'RB', count: 4 },
    { pos: 'WR', count: 5 },
    { pos: 'TE', count: 2 },
    { pos: 'OL', count: 6 },
    { pos: 'DL', count: 6 },
    { pos: 'LB', count: 5 },
    { pos: 'CB', count: 4 },
    { pos: 'S', count: 4 },
    { pos: 'K', count: 2 },
  ];

  const picked: ProBowlSelection[] = [];
  quota.forEach(({ pos, count }) => {
    const candidates = players
      .filter((p) => p.position === pos && p.teamId && teamMap.has(p.teamId))
      .sort((a, b) => {
        const sA = a.ovr + a.stats.passTD * 2 + a.stats.rushTD * 3 + a.stats.recTD * 3 + a.stats.sacks * 3 + a.stats.defInt * 5;
        const sB = b.ovr + b.stats.passTD * 2 + b.stats.rushTD * 3 + b.stats.recTD * 3 + b.stats.sacks * 3 + b.stats.defInt * 5;
        return sB - sA;
      })
      .slice(0, count);

    candidates.forEach((p, idx) => {
      const t = teamMap.get(p.teamId!)!;
      const tier = idx === 0 ? '1st Team All-American' : '2nd Team All-American';
      picked.push({
        playerId: p.id,
        playerName: p.name,
        position: p.position,
        teamId: t.id,
        teamAbbr: t.abbr,
        conference: t.conference,
        ovr: p.ovr,
        statSummary: `${tier} · ${p.classYear ?? 'JR'} · ${t.wins}-${t.losses}`,
      });
    });
  });

  return picked;
}

/**
 * Season Rollover: Advance FR->SO->JR->SR, graduate Seniors (SR) to Alumni/Draft, Transfer Portal & Freshmen
 */
export function rolloverNcaaSeason(params: {
  teams: Team[];
  players: Player[];
  retiredPlayers: RetiredPlayer[];
  seasonYear: number;
  championTeamId: string;
}): {
  teams: Team[];
  players: Player[];
  retiredPlayers: RetiredPlayer[];
  recruits: Player[];
  news: NewsItem[];
} {
  const { teams, players, retiredPlayers, seasonYear, championTeamId } = params;
  const teamMap = new Map<string, Team>();
  teams.forEach((t) => teamMap.set(t.id, t));

  const nextRetired = [...retiredPlayers];
  const survivingPlayers: Player[] = [];
  let graduatedCount = 0;
  let portalEntries = 0;

  const nextClassMap: Record<CollegeClassYear, CollegeClassYear> = {
    FR: 'SO',
    SO: 'JR',
    JR: 'SR',
    SR: 'SR',
  };

  for (const p of players) {
    if (p.recruitStatus === 'INCOMING_COMMIT') {
      // Newly signed recruits wait until Spring Practice & Spring Game to enroll actively as Freshmen
      survivingPlayers.push({
        ...p,
        classYear: 'FR',
        eligibilityRemaining: 4,
        recruitStatus: 'INCOMING_COMMIT',
        transferPortalStatus: 'COMMITTED',
        injuryWeeks: 0,
        onInjuredReserve: false,
        stats: emptyStats(),
      });
      continue;
    }

    const t = p.teamId ? teamMap.get(p.teamId) : undefined;
    const isGraduating = p.classYear === 'SR' || (p.eligibilityRemaining ?? 2) <= 1;

    if (isGraduating) {
      graduatedCount++;
      if (p.ovr >= 82 || p.teamId) {
        const s = p.stats;
        nextRetired.push({
          id: p.id,
          name: p.name,
          position: p.position,
          lastTeamId: p.teamId,
          lastTeamAbbr: t?.abbr ?? 'NCAA',
          retiredAge: p.age + 1,
          retiredSeasonYear: seasonYear,
          eligibleSeasonYear: seasonYear + 5,
          peakOvr: Math.max(p.peakOvr ?? p.ovr, p.ovr),
          hofScore: Math.round((p.ovr - 65) * 4 + (p.awardsWon?.length ?? 0) * 18 + (p.teamId === championTeamId ? 15 : 0)),
          careerStats: {
            seasonsPlayed: 4,
            gamesPlayed: s.gamesPlayed,
            passYards: s.passYards,
            passTD: s.passTD,
            completions: s.completions,
            attempts: s.attempts,
            interceptions: s.interceptions,
            rushYards: s.rushYards,
            rushTD: s.rushTD,
            recYards: s.recYards,
            recTD: s.recTD,
            receptions: s.receptions,
            tackles: s.tackles,
            sacks: s.sacks,
            defInt: s.defInt,
            fgMade: s.fgMade,
            fgAtt: s.fgAtt,
            fumbles: s.fumbles,
            rings: p.teamId === championTeamId ? 1 : 0,
          },
          isHallOfFamer: false,
        });
      }
      continue;
    }

    // Check Transfer Portal risk if not NIL-locked and team struggled or bench player
    const portalRoll = !p.nilRetentionLocked && p.teamId && p.ovr >= 78 && Math.random() < 0.08;
    if (portalRoll) portalEntries++;

    const nextClass = p.redshirted ? p.classYear ?? 'FR' : nextClassMap[p.classYear ?? 'SO'];
    const devBoost = nextClass === 'SO' ? 3 : nextClass === 'JR' ? 2 : 1;
    const newOvr = Math.min(99, p.ovr + devBoost);

    survivingPlayers.push({
      ...p,
      teamId: portalRoll ? null : p.teamId,
      transferPortalStatus: portalRoll ? 'IN_PORTAL' : 'ROSTERED',
      recruitStatus: 'ENROLLED',
      age: p.age + 1,
      classYear: nextClass,
      redshirted: false,
      eligibilityRemaining: p.redshirted
        ? p.eligibilityRemaining ?? 4
        : Math.max(1, (p.eligibilityRemaining ?? 3) - 1),
      ovr: newOvr,
      peakOvr: Math.max(p.peakOvr ?? p.ovr, newOvr),
      nilContractYears: Math.max(0, (p.nilContractYears ?? 1) - 1),
      nilRetentionLocked: (p.nilContractYears ?? 0) > 1 ? p.nilRetentionLocked : false,
      injuryWeeks: 0,
      onInjuredReserve: false,
      stats: emptyStats(),
    });
  }

  // Generate fresh incoming Freshman recruiting pool & replenish CPU programs
  const nextYear = seasonYear + 1;
  const recruits = generateNcaaRecruitPool(nextYear, 200);
  const perTeamCount = new Map<string, number>();
  survivingPlayers.forEach((p) => {
    if (p.teamId) perTeamCount.set(p.teamId, (perTeamCount.get(p.teamId) ?? 0) + 1);
  });

  // Auto-fill CPU programs back up to 22 core players from incoming recruits, leaving top unclaimed recruits for user Recruiting Board
  let recIdx = 120; // leave top 120 4-5* prospects open for user + National Signing Day
  teams.forEach((t) => {
    const have = perTeamCount.get(t.id) ?? 0;
    const needed = Math.max(0, 21 - have);
    for (let k = 0; k < needed && recIdx < recruits.length; k++) {
      const r = recruits[recIdx++];
      r.teamId = t.id;
      r.transferPortalStatus = 'COMMITTED';
      r.recruitStatus = 'INCOMING_COMMIT';
      survivingPlayers.push(r);
    }
  });

  const resetTeams = teams.map((t) => ({
    ...t,
    wins: 0,
    losses: 0,
    ties: 0,
    confWins: 0,
    confLosses: 0,
    pf: 0,
    pa: 0,
    apRank: null,
    cfpRank: null,
    ownerFunds: Number((t.ownerFunds + NCAA_CONFERENCES[t.ncaaConference ?? 'IND'].tvPayoutM * 0.25).toFixed(1)),
  }));

  const news: NewsItem[] = [
    {
      id: `ncaa_rollover_${nextYear}`,
      week: 1,
      category: 'DRAFT',
      headline: `${nextYear} College Football Offseason: ${graduatedCount} Seniors Depart · Transfer Portal Opens`,
      detail: `${portalEntries} players entered the NCAA Transfer Portal while 120+ elite 4★ & 5★ High School recruits hit National Signing Day boards.`,
    },
  ];

  return {
    teams: resetTeams,
    players: survivingPlayers,
    retiredPlayers: nextRetired,
    recruits: recruits.filter((r) => !r.teamId),
    news,
  };
}

export const NCAA_RIVALRY_GAMES: NcaaRivalryDefinition[] = [
  {
    id: 'riv_the_game',
    title: 'The Game',
    trophyName: 'Big Ten Supremacy',
    teamAId: 'ncaa_osu',
    teamBId: 'ncaa_mich',
    traditionNote: 'The fiercely contested Big Ten classic separating Columbus and Ann Arbor.',
  },
  {
    id: 'riv_iron_bowl',
    title: 'Iron Bowl',
    trophyName: 'Foy-ODK Sportsmanship Trophy',
    teamAId: 'ncaa_bama',
    teamBId: 'ncaa_aub',
    traditionNote: 'Alabama vs. Auburn — state bragging rights in the heart of the SEC.',
  },
  {
    id: 'riv_red_river',
    title: 'Red River Rivalry',
    trophyName: 'Golden Hat Trophy',
    teamAId: 'ncaa_tex',
    teamBId: 'ncaa_ou',
    traditionNote: 'Longhorns vs. Sooners — iconic State Fair clash for the Golden Hat.',
  },
  {
    id: 'riv_cocktail',
    title: 'Florida–Georgia Classic',
    trophyName: 'Okefenokee Oar',
    teamAId: 'ncaa_uga',
    teamBId: 'ncaa_fla',
    traditionNote: 'SEC East powerhouse showdown at neutral Jacksonville turf.',
  },
  {
    id: 'riv_shillelagh',
    title: 'USC–Notre Dame',
    trophyName: 'Jeweled Shillelagh',
    teamAId: 'ncaa_usc',
    teamBId: 'ncaa_nd',
    traditionNote: 'Coast-to-coast intersectional rivalry played for the Jeweled Shillelagh.',
  },
  {
    id: 'riv_army_navy',
    title: 'Army–Navy Game',
    trophyName: 'Commander-in-Chief’s Leg',
    teamAId: 'ncaa_army',
    teamBId: 'ncaa_navy',
    traditionNote: 'America’s storied service academy tradition with full-stadium pageantry.',
  },
  {
    id: 'riv_palmetto',
    title: 'Palmetto Bowl',
    trophyName: 'Palmetto Trophy',
    teamAId: 'ncaa_clem',
    teamBId: 'ncaa_scar',
    traditionNote: 'ACC vs. SEC intrastate battle for South Carolina supremacy.',
  },
  {
    id: 'riv_cascade',
    title: 'Cascade Clash',
    trophyName: 'Pacific Northwest Crown',
    teamAId: 'ncaa_ore',
    teamBId: 'ncaa_wash',
    traditionNote: 'Big Ten Pacific Northwest showdown between Ducks and Huskies.',
  },
  {
    id: 'riv_fsu_mia',
    title: 'FSU–Miami Showdown',
    trophyName: 'Seminole-Hurricane Cup',
    teamAId: 'ncaa_fsu',
    teamBId: 'ncaa_mia',
    traditionNote: 'ACC Sunshine State shootout loaded with NFL Draft talent.',
  },
  {
    id: 'riv_paul_bunyan',
    title: 'Michigan–Michigan State',
    trophyName: 'Paul Bunyan Trophy',
    teamAId: 'ncaa_mich',
    teamBId: 'ncaa_msu',
    traditionNote: 'Wolverines vs. Spartans battling for the four-foot wooden Paul Bunyan Trophy.',
  },
  {
    id: 'riv_magnolia',
    title: 'Magnolia Bowl',
    trophyName: 'Magnolia Trophy',
    teamAId: 'ncaa_lsu',
    teamBId: 'ncaa_ole',
    traditionNote: 'SEC West rivalry fueled by night games in Death Valley and Oxford.',
  },
  {
    id: 'riv_clean_old',
    title: 'Clean, Old-Fashioned Hate',
    trophyName: 'Governor’s Cup',
    teamAId: 'ncaa_uga',
    teamBId: 'ncaa_gt',
    traditionNote: 'Annual in-state Peach State clash between Georgia and Georgia Tech.',
  },
];

export function computeHeismanWatch(
  teams: Team[],
  players: Player[],
  rankings: NcaaPollEntry[],
  limit = 5
): HeismanWatchCandidate[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const rankMap = new Map(rankings.map((r) => [r.teamId, r.rank]));

  const scored = players
    .filter((p) => p.teamId && teamMap.has(p.teamId) && !p.redshirted && !p.onInjuredReserve)
    .map((p) => {
      const tm = teamMap.get(p.teamId!)!;
      const apRank = rankMap.get(tm.id) ?? null;
      const s = p.stats;
      const hasStats = s.gamesPlayed > 0;
      const rankBonus = apRank && apRank <= 25 ? (26 - apRank) * 1.4 : 0;
      const prestigeBonus = (tm.prestige ?? 75) * 0.2;

      const statScore = hasStats
        ? s.passYards * 0.036 +
          s.passTD * 4.5 +
          s.rushYards * 0.095 +
          s.rushTD * 5.2 +
          s.recYards * 0.095 +
          s.recTD * 5.2 +
          s.tackles * 0.95 +
          s.sacks * 4.2 +
          s.defInt * 6 -
          s.interceptions * 2.2
        : p.ovr * 1.15;

      const score = Math.round(statScore + rankBonus + prestigeBonus + tm.wins * 3.5);
      const statLine = hasStats
        ? p.position === 'QB'
          ? `${s.passYards} PYD · ${s.passTD} TD · ${s.rushYards} RYD`
          : p.position === 'RB'
            ? `${s.rushYards} RYD · ${s.rushTD} TD · ${s.recYards} REC`
            : ['WR', 'TE'].includes(p.position)
              ? `${s.receptions} REC · ${s.recYards} YD · ${s.recTD} TD`
              : `${s.tackles} TKL · ${s.sacks} SCK · ${s.defInt} INT`
        : `${p.ovr} OVR Preseason Favorite`;

      return { player: p, team: tm, apRank, score, statLine };
    })
    .sort((a, b) => b.score - a.score || b.player.ovr - a.player.ovr)
    .slice(0, limit);

  return scored.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

export function resolveRivalryGames(
  teams: Team[],
  schedule: ScheduledGame[]
): NcaaRivalryMatchStatus[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const results: NcaaRivalryMatchStatus[] = [];

  for (const riv of NCAA_RIVALRY_GAMES) {
    const teamA = teamMap.get(riv.teamAId);
    const teamB = teamMap.get(riv.teamBId);
    if (!teamA || !teamB) continue;
    const scheduledGame = schedule.find(
      (g) =>
        (g.homeTeamId === riv.teamAId && g.awayTeamId === riv.teamBId) ||
        (g.homeTeamId === riv.teamBId && g.awayTeamId === riv.teamAId)
    );
    const winnerTeamId =
      scheduledGame && scheduledGame.played
        ? scheduledGame.homeScore >= scheduledGame.awayScore
          ? scheduledGame.homeTeamId
          : scheduledGame.awayTeamId
        : undefined;

    results.push({
      rivalry: riv,
      teamA,
      teamB,
      scheduledGame,
      winnerTeamId,
    });
  }

  return results;
}

export function computeTeamPositionNeeds(roster: Player[]): NcaaTeamNeed[] {
  const counts = new Map<string, number>();
  roster.forEach((p) => {
    counts.set(p.position, (counts.get(p.position) ?? 0) + 1);
  });

  const groups: { group: string; label: string; positions: Position[]; target: number }[] = [
    { group: 'QB', label: 'Quarterbacks', positions: ['QB'], target: 3 },
    { group: 'RB', label: 'Running Backs', positions: ['RB'], target: 4 },
    { group: 'WR_TE', label: 'WR / Tight Ends', positions: ['WR', 'TE'], target: 6 },
    { group: 'OL', label: 'Offensive Line', positions: ['OL'], target: 6 },
    { group: 'FRONT7', label: 'DL & Linebackers', positions: ['DL', 'LB'], target: 8 },
    { group: 'DB', label: 'Corner & Safety', positions: ['CB', 'S'], target: 6 },
  ];

  return groups.map((g) => {
    const cur = g.positions.reduce((s, pos) => s + (counts.get(pos) ?? 0), 0);
    const needLevel: NcaaTeamNeed['needLevel'] =
      cur <= Math.max(1, g.target - 2)
        ? 'CRITICAL'
        : cur < g.target
          ? 'MODERATE'
          : 'FILLED';
    return {
      group: g.group,
      label: g.label,
      currentCount: cur,
      targetCount: g.target,
      needLevel,
    };
  });
}

export function computeNcaaRecruitingClassRankings(
  teams: Team[],
  players: Player[]
): NcaaRecruitingClassRankEntry[] {
  const frByTeam = new Map<string, Player[]>();
  players.forEach((p) => {
    if (p.teamId && p.classYear === 'FR') {
      const list = frByTeam.get(p.teamId) ?? [];
      list.push(p);
      frByTeam.set(p.teamId, list);
    }
  });

  const raw = teams.map((team) => {
    const frs = frByTeam.get(team.id) ?? [];
    let fiveStars = 0;
    let fourStars = 0;
    let threeStars = 0;
    let starPoints = 0;
    for (const r of frs) {
      if (r.ovr >= 81) {
        fiveStars++;
        starPoints += 28 + (r.ovr - 81) * 2;
      } else if (r.ovr >= 75) {
        fourStars++;
        starPoints += 17 + (r.ovr - 75);
      } else {
        threeStars++;
        starPoints += 9;
      }
    }
    const prestigeBaseline = Math.round(((team.prestige ?? 75) - 55) * 3.1);
    const classPoints = Math.max(25, prestigeBaseline + starPoints);
    return {
      team,
      commitsCount: frs.length,
      fiveStars,
      fourStars,
      threeStars,
      classPoints,
    };
  });

  raw.sort(
    (a, b) =>
      b.classPoints - a.classPoints ||
      b.fiveStars - a.fiveStars ||
      b.fourStars - a.fourStars ||
      (b.team.prestige ?? 75) - (a.team.prestige ?? 75)
  );

  return raw.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

export interface ProjectedCfpSeed {
  seed: number;
  team: Team;
  pollRank: number;
  isConfLeader: boolean;
  hasBye: boolean;
}

export function projectCfp12Seeds(
  teams: Team[],
  rankings: NcaaPollEntry[]
): { seeds: ProjectedCfpSeed[]; firstFourOut: { team: Team; pollRank: number }[] } {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const ordered = rankings
    .map((r) => ({ entry: r, team: teamMap.get(r.teamId) }))
    .filter((x): x is { entry: NcaaPollEntry; team: Team } => Boolean(x.team));

  // Highest ranked team per conference (except Independents) acts as projected conf champ
  const confTopTeamId = new Map<NcaaConferenceId, string>();
  for (const { team } of ordered) {
    const conf = team.ncaaConference ?? 'IND';
    if (conf !== 'IND' && !confTopTeamId.has(conf)) {
      confTopTeamId.set(conf, team.id);
    }
  }

  // Top 4 conference champions receive #1-#4 First-Round Byes
  const top4ConfChamps = ordered
    .filter(({ team }) => confTopTeamId.get(team.ncaaConference ?? 'IND') === team.id)
    .slice(0, 4);
  const byeIds = new Set(top4ConfChamps.map((x) => x.team.id));

  // Highest 5th conf champ auto-bid (or next at-large if <= 4 confs)
  const fifthConfChamp = ordered.find(
    ({ team }) => !byeIds.has(team.id) && confTopTeamId.get(team.ncaaConference ?? 'IND') === team.id
  );

  const atLargePool = ordered.filter(
    ({ team }) => !byeIds.has(team.id) && team.id !== fifthConfChamp?.team.id
  );

  const restOrdered = [
    ...(fifthConfChamp ? [fifthConfChamp] : []),
    ...atLargePool,
  ].sort((a, b) => a.entry.rank - b.entry.rank);

  const seeds: ProjectedCfpSeed[] = [
    ...top4ConfChamps.map((x, idx) => ({
      seed: idx + 1,
      team: x.team,
      pollRank: x.entry.rank,
      isConfLeader: true,
      hasBye: true,
    })),
    ...restOrdered.slice(0, 8).map((x, idx) => ({
      seed: idx + 5,
      team: x.team,
      pollRank: x.entry.rank,
      isConfLeader: confTopTeamId.get(x.team.ncaaConference ?? 'IND') === x.team.id,
      hasBye: false,
    })),
  ];

  const seededIds = new Set(seeds.map((s) => s.team.id));
  const firstFourOut = ordered
    .filter(({ team }) => !seededIds.has(team.id))
    .slice(0, 4)
    .map(({ team, entry }) => ({ team, pollRank: entry.rank }));

  return { seeds, firstFourOut };
}


