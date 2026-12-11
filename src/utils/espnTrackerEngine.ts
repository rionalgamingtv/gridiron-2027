import { LeagueMode, ScheduledGame, Team } from '../types/nfl';

export type EspnSport = 'NFL' | 'MLB' | 'NBA' | 'NCAA';

export interface EspnFakeNewsItem {
  id: string;
  sport: EspnSport;
  category: string;
  headline: string;
  summary: string;
  reporter: string;
  timestamp: string;
  urgency: 'BREAKING' | 'RUMOR' | 'SCOREBOARD' | 'OFFICIAL';
}

export interface EspnScoreGame {
  id: string;
  sport: EspnSport;
  status: string;
  awayTeam: string;
  awayRecord: string;
  awayScore: number;
  homeTeam: string;
  homeRecord: string;
  homeScore: number;
  note: string;
  isLeagueLive?: boolean;
}

export interface EspnWireSnapshot {
  generatedAt: number;
  seedNonce: number;
  headlines: EspnFakeNewsItem[];
  scores: EspnScoreGame[];
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const ESPN_REPORTERS: Record<EspnSport, string[]> = {
  NFL: ['Adam Schefter Wire', 'Jeff Darlington Desk', 'Dan Graziano Report', 'Field Yates Desk'],
  MLB: ['Jeff Passan Wire', 'Buster Olney Desk', 'Jesse Rogers Report', 'Kiley McDaniel Desk'],
  NBA: ['Shams Charania Wire', 'Brian Windhorst Desk', 'Ramona Shelburne Report', 'Tim Bontemps Desk'],
  NCAA: ['Pete Thamel Wire', 'Heather Dinich Desk', 'Chris Low Report', 'Rece Davis Desk'],
};

const TIMESTAMPS = [
  'Just In',
  '2m ago',
  '6m ago',
  '11m ago',
  '19m ago',
  '27m ago',
  '34m ago',
  '48m ago',
  '1h ago',
  '2h ago',
];

const MLB_TEAMS = [
  { abbr: 'ATL', name: 'Atlanta Braves' },
  { abbr: 'NYY', name: 'New York Yankees' },
  { abbr: 'LAD', name: 'Los Angeles Dodgers' },
  { abbr: 'PHI', name: 'Philadelphia Phillies' },
  { abbr: 'HOU', name: 'Houston Astros' },
  { abbr: 'BOS', name: 'Boston Red Sox' },
  { abbr: 'NYM', name: 'New York Mets' },
  { abbr: 'CHC', name: 'Chicago Cubs' },
  { abbr: 'TEX', name: 'Texas Rangers' },
  { abbr: 'SD', name: 'San Diego Padres' },
  { abbr: 'BAL', name: 'Baltimore Orioles' },
  { abbr: 'SEA', name: 'Seattle Mariners' },
  { abbr: 'SF', name: 'San Francisco Giants' },
  { abbr: 'STL', name: 'St. Louis Cardinals' },
];

const NBA_TEAMS = [
  { abbr: 'BOS', name: 'Boston Celtics' },
  { abbr: 'LAL', name: 'Los Angeles Lakers' },
  { abbr: 'NYK', name: 'New York Knicks' },
  { abbr: 'GSW', name: 'Golden State Warriors' },
  { abbr: 'DEN', name: 'Denver Nuggets' },
  { abbr: 'OKC', name: 'Oklahoma City Thunder' },
  { abbr: 'MIL', name: 'Milwaukee Bucks' },
  { abbr: 'DAL', name: 'Dallas Mavericks' },
  { abbr: 'PHX', name: 'Phoenix Suns' },
  { abbr: 'MIN', name: 'Minnesota Timberwolves' },
  { abbr: 'PHI', name: 'Philadelphia 76ers' },
  { abbr: 'MIA', name: 'Miami Heat' },
  { abbr: 'CLE', name: 'Cleveland Cavaliers' },
  { abbr: 'SAS', name: 'San Antonio Spurs' },
];

const NFL_MARKETS = [
  { abbr: 'KC', name: 'Kansas City Chiefs' },
  { abbr: 'BUF', name: 'Buffalo Bills' },
  { abbr: 'BAL', name: 'Baltimore Ravens' },
  { abbr: 'SF', name: 'San Francisco 49ers' },
  { abbr: 'DAL', name: 'Dallas Cowboys' },
  { abbr: 'PHI', name: 'Philadelphia Eagles' },
  { abbr: 'DET', name: 'Detroit Lions' },
  { abbr: 'CIN', name: 'Cincinnati Bengals' },
  { abbr: 'GB', name: 'Green Bay Packers' },
  { abbr: 'MIA', name: 'Miami Dolphins' },
  { abbr: 'HOU', name: 'Houston Texans' },
  { abbr: 'LAR', name: 'Los Angeles Rams' },
  { abbr: 'CHI', name: 'Chicago Bears' },
  { abbr: 'PIT', name: 'Pittsburgh Steelers' },
];

const NCAA_PROGRAMS = [
  { abbr: 'UGA', name: 'Georgia' },
  { abbr: 'OSU', name: 'Ohio State' },
  { abbr: 'TEX', name: 'Texas' },
  { abbr: 'BAMA', name: 'Alabama' },
  { abbr: 'ORE', name: 'Oregon' },
  { abbr: 'ND', name: 'Notre Dame' },
  { abbr: 'MICH', name: 'Michigan' },
  { abbr: 'PSU', name: 'Penn State' },
  { abbr: 'TENN', name: 'Tennessee' },
  { abbr: 'CLEM', name: 'Clemson' },
  { abbr: 'LSU', name: 'LSU' },
  { abbr: 'DUKE', name: 'Duke' },
  { abbr: 'UCONN', name: 'UConn' },
  { abbr: 'KU', name: 'Kansas' },
  { abbr: 'UNC', name: 'North Carolina' },
  { abbr: 'GONZ', name: 'Gonzaga' },
];

export function generateRandomEspnNews(params: {
  week: number;
  seasonYear: number;
  leagueMode: LeagueMode;
  nonce: number;
}): EspnFakeNewsItem[] {
  const { seasonYear, week, leagueMode, nonce } = params;
  const uid = (tag: string, idx: number) => `espn_news_${nonce}_${tag}_${idx}_${randInt(100, 999)}`;

  const bravesPrice = (4.1 + Math.random() * 1.4).toFixed(1);
  const bravesBuyer = pickRandom([
    'Meridian Peach Holdings',
    'Southern Piedmont Capital Group',
    'Vanguard Diamond Partners',
    'Delta Legacy Ownership Syndicate',
  ]);
  const bamaTeamName = pickRandom([
    'Birmingham Ironclads',
    'Alabama Vulcans',
    'Birmingham Steel',
    'Alabama Foundry',
  ]);
  const oregonTeamName = pickRandom([
    'Portland Cascades',
    'Oregon Timberkings',
    'Portland Pioneers',
    'Oregon Douglas Firs',
  ]);
  const nflExpandYear = seasonYear + pickRandom([1, 2]);
  const nflExpandFee = (5.4 + Math.random() * 1.5).toFixed(1);

  const nflPair = shuffleArray(NFL_MARKETS);
  const mlbPair = shuffleArray(MLB_TEAMS);
  const nbaPair = shuffleArray(NBA_TEAMS);
  const ncaaPair = shuffleArray(NCAA_PROGRAMS);

  const signaturePool: Omit<EspnFakeNewsItem, 'id' | 'timestamp'>[] = [
    {
      sport: 'MLB',
      category: 'OWNERSHIP SALE',
      urgency: 'BREAKING',
      headline: `Atlanta Braves Sold to ${bravesBuyer} in $${bravesPrice}B Blockbuster Deal`,
      summary: `MLB ownership sources confirm the Atlanta Braves have agreed to a record $${bravesPrice}B franchise transfer pending spring owner ratification, with immediate top-5 payroll pledges for Truist Park.`,
      reporter: pickRandom(ESPN_REPORTERS.MLB),
    },
    {
      sport: 'NFL',
      category: 'LEAGUE EXPANSION',
      urgency: 'BREAKING',
      headline: `NFL Approves Dual Expansion Franchises in Alabama (${bamaTeamName}) and Oregon (${oregonTeamName})`,
      summary: `League owners voted 30-2 to award 33rd and 34th expansion franchises to Birmingham, Alabama and Portland, Oregon for ${nflExpandYear} at a combined $${nflExpandFee}B expansion fee.`,
      reporter: pickRandom(ESPN_REPORTERS.NFL),
    },
  ];

  const randomizedPool: Omit<EspnFakeNewsItem, 'id' | 'timestamp'>[] = [
    // NFL randomized stories
    {
      sport: 'NFL',
      category: 'TRADE WIRE',
      urgency: 'BREAKING',
      headline: `${nflPair[0].name} Exploring Stunning Three-Team Deal With ${nflPair[1].name} & ${nflPair[2].name}`,
      summary: `Front-office insiders say multiple first-round picks and an All-Pro pass rusher are on the table ahead of Tuesday's league deadline.`,
      reporter: pickRandom(ESPN_REPORTERS.NFL),
    },
    {
      sport: 'NFL',
      category: 'COMPETITION COMMITTEE',
      urgency: 'OFFICIAL',
      headline: `NFL Owners Float 18-Game Regular Season & Double Bye Format Starting ${seasonYear + 2}`,
      summary: `Proposed CBA amendments would pair an extra Super Bowl weekend broadcast window with expanded 56-man active rosters.`,
      reporter: pickRandom(ESPN_REPORTERS.NFL),
    },
    {
      sport: 'NFL',
      category: 'STADIUM NEWS',
      urgency: 'RUMOR',
      headline: `${nflPair[3].name} Unveil $${(2.1 + Math.random() * 0.9).toFixed(1)}B Glass-Roof Dome Proposal`,
      summary: `City council hearings begin next month on a year-round entertainment district aimed at landing a future Super Bowl and NFL Draft.`,
      reporter: pickRandom(ESPN_REPORTERS.NFL),
    },
    {
      sport: 'NFL',
      category: 'CONTRACT ALERT',
      urgency: 'BREAKING',
      headline: `Market Reset: Franchise Quarterback Extension Talks Hit $${randInt(58, 69)}M Per Year`,
      summary: `Agents in ${nflPair[4].name} negotiations cited rising salary cap projections above $320M as talks accelerate before Week ${week + 1}.`,
      reporter: pickRandom(ESPN_REPORTERS.NFL),
    },

    // MLB randomized stories
    {
      sport: 'MLB',
      category: 'TRADE RUMORS',
      urgency: 'RUMOR',
      headline: `${mlbPair[0].name} and ${mlbPair[1].name} Lock Horns in Ace Pitcher Bidding War`,
      summary: `Scouts packed triple-A boxes last night as both contenders prepare top-100 prospect packages for a frontline starter.`,
      reporter: pickRandom(ESPN_REPORTERS.MLB),
    },
    {
      sport: 'MLB',
      category: 'NO-HITTER ALERT',
      urgency: 'SCOREBOARD',
      headline: `Historic Night: ${mlbPair[2].name} Right-Hander Carries No-Hitter Into 9th With ${randInt(11, 15)} Ks`,
      summary: `Dialing up 101 mph in the late frames, the mound masterpiece electrified a sellout crowd of ${randInt(38, 49)},${randInt(100, 999)}.`,
      reporter: pickRandom(ESPN_REPORTERS.MLB),
    },
    {
      sport: 'MLB',
      category: 'EXPANSION WATCH',
      urgency: 'RUMOR',
      headline: `MLB Expansion Sub-Committee Shortlists Nashville & Salt Lake City for 32-Team Realignment`,
      summary: `Commissioner's office officials toured financing sites this week as baseball eyes East-West division realignment by ${seasonYear + 3}.`,
      reporter: pickRandom(ESPN_REPORTERS.MLB),
    },
    {
      sport: 'MLB',
      category: 'WALK-OFF',
      urgency: 'SCOREBOARD',
      headline: `468-Foot Walk-Off Grand Slam Lifts ${mlbPair[3].name} Past ${mlbPair[4].name} in Wild 11th`,
      summary: `Statcast clocked the decisive blast at 116.4 mph off the bat to cap a five-run extra-inning rally.`,
      reporter: pickRandom(ESPN_REPORTERS.MLB),
    },

    // NBA randomized stories
    {
      sport: 'NBA',
      category: 'BLOCKBUSTER',
      urgency: 'BREAKING',
      headline: `${nbaPair[0].name} Weighing All-In Package for ${nbaPair[1].name} Franchise Cornerstone`,
      summary: `League executives report four unprotected first-round swaps and two rotation starters have been discussed in preliminary calls.`,
      reporter: pickRandom(ESPN_REPORTERS.NBA),
    },
    {
      sport: 'NBA',
      category: 'EXPANSION',
      urgency: 'OFFICIAL',
      headline: `NBA Board of Governors Schedules Vote on Las Vegas & Seattle Expansion Franchises`,
      summary: `Ownership sources peg expansion fees near $${(4.5 + Math.random() * 1.3).toFixed(1)}B per club with a return to KeyArena / Climate Pledge tops on the docket.`,
      reporter: pickRandom(ESPN_REPORTERS.NBA),
    },
    {
      sport: 'NBA',
      category: 'BOX SCORE',
      urgency: 'SCOREBOARD',
      headline: `${randInt(54, 65)}-Point Triple-Double Propels ${nbaPair[2].name} Over ${nbaPair[3].name} in Double OT`,
      summary: `Draining ${randInt(8, 12)} three-pointers and adding 14 assists, the MVP frontrunner delivered the highest-scoring game of the month.`,
      reporter: pickRandom(ESPN_REPORTERS.NBA),
    },
    {
      sport: 'NBA',
      category: 'COACHING CAROUSEL',
      urgency: 'BREAKING',
      headline: `${nbaPair[4].name} Part Ways With Head Coach Following Six-Game Road Slide`,
      summary: `Lead assistant takes over immediately while front-office leadership evaluates championship-pedigree replacements.`,
      reporter: pickRandom(ESPN_REPORTERS.NBA),
    },

    // NCAA randomized stories
    {
      sport: 'NCAA',
      category: 'NIL & PORTAL',
      urgency: 'BREAKING',
      headline: `No. 1 Transfer Quarterback Flips Commitment to ${ncaaPair[0].name} on $${(2.7 + Math.random() * 2.1).toFixed(1)}M NIL Package`,
      summary: `Collective boosters finalized multi-year media rights deals overnight, swinging one of college football's biggest portal dominoes.`,
      reporter: pickRandom(ESPN_REPORTERS.NCAA),
    },
    {
      sport: 'NCAA',
      category: 'REALIGNMENT',
      urgency: 'RUMOR',
      headline: `Super-Conference Talks Heat Up: Power Leagues Explore Locked Cross-Conference Marquee Series`,
      summary: `Athletic directors from ${ncaaPair[1].name} and ${ncaaPair[2].name} met in Chicago to blueprint guaranteed September television doubleheaders.`,
      reporter: pickRandom(ESPN_REPORTERS.NCAA),
    },
    {
      sport: 'NCAA',
      category: 'COLLEGE HOOPS',
      urgency: 'SCOREBOARD',
      headline: `Half-Court Buzzer Beater! ${ncaaPair[3].name} Stuns Top-Ranked ${ncaaPair[4].name} in Cameron-Style Thriller`,
      summary: `Students stormed the hardwood after a 42-foot heave banked home with 0.2 seconds showing on the game clock.`,
      reporter: pickRandom(ESPN_REPORTERS.NCAA),
    },
    {
      sport: 'NCAA',
      category: 'CFP SHAKEUP',
      urgency: 'OFFICIAL',
      headline: `12-Team CFP Committee Eyes Neutral-Site Quarterfinal Rotation Beyond ${seasonYear + 1}`,
      summary: `Conference commissioners are reviewing campus first-round attendance records before locking future New Year's Six bowl slots.`,
      reporter: pickRandom(ESPN_REPORTERS.NCAA),
    },
  ];

  // Prioritize the requested signature stories near the top (shuffled slightly) plus full mixed randomized wire
  const prioritizedHeadlines = shuffleArray(signaturePool);
  const restShuffled = shuffleArray(randomizedPool);

  // Boost sport relevance slightly depending on active mode while keeping all 4 sports strong
  const combined = [...prioritizedHeadlines, ...restShuffled].map((item, idx) => ({
    ...item,
    id: uid(item.sport, idx),
    timestamp: TIMESTAMPS[idx % TIMESTAMPS.length],
  }));

  if (leagueMode === 'NCAA') {
    // Keep MLB Braves + NFL Alabama/Oregon in top 3 while letting NCAA stories shine right behind
    const topTwo = combined.slice(0, 2);
    const tail = combined.slice(2);
    const ncaaFirst = [
      ...tail.filter((h) => h.sport === 'NCAA').slice(0, 2),
      ...tail.filter((h) => !(h.sport === 'NCAA' && tail.filter((x) => x.sport === 'NCAA').slice(0, 2).includes(h))),
    ];
    return [...topTwo, ...ncaaFirst];
  }

  return combined;
}

export function generateRandomEspnScores(params: {
  week: number;
  leagueMode: LeagueMode;
  teams: Team[];
  schedule: ScheduledGame[];
  nonce: number;
}): EspnScoreGame[] {
  const { week, leagueMode, teams, schedule, nonce } = params;
  const scores: EspnScoreGame[] = [];

  // 1) Optionally blend up to 2 real games from the active dynasty week
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const currentWeekGames = shuffleArray(
    schedule.filter((g) => g.week === week && g.played && g.homeScore != null && g.awayScore != null)
  ).slice(0, 2);

  currentWeekGames.forEach((g, idx) => {
    const away = teamMap.get(g.awayTeamId);
    const home = teamMap.get(g.homeTeamId);
    if (!away || !home) return;
    scores.push({
      id: `espn_live_${nonce}_${g.id}_${idx}`,
      sport: leagueMode === 'NCAA' ? 'NCAA' : 'NFL',
      status: g.overtime ? 'FINAL/OT' : 'FINAL',
      awayTeam: `${away.city} ${away.name}`,
      awayRecord: `${away.wins}-${away.losses}`,
      awayScore: g.awayScore ?? 0,
      homeTeam: `${home.city} ${home.name}`,
      homeRecord: `${home.wins}-${home.losses}`,
      homeScore: g.homeScore ?? 0,
      note: g.bowlName ? `${g.bowlName} · Your League` : `Week ${week} · Active Dynasty`,
      isLeagueLive: true,
    });
  });

  // 2) Randomized NFL Scores
  const nflTeams = shuffleArray(NFL_MARKETS);
  const nflStatuses = ['FINAL', 'FINAL/OT', 'Q4 1:42', 'Q4 4:08', 'HALF'];
  for (let i = 0; i < 4; i++) {
    const away = nflTeams[i * 2];
    const home = nflTeams[i * 2 + 1];
    const status = pickRandom(nflStatuses);
    const awayScore = randInt(10, 38);
    let homeScore = randInt(10, 38);
    if ((status === 'FINAL' || status === 'FINAL/OT') && awayScore === homeScore) {
      homeScore += 3;
    }
    const qbYds = randInt(235, 392);
    const tds = randInt(2, 4);
    scores.push({
      id: `espn_nfl_${nonce}_${i}`,
      sport: 'NFL',
      status,
      awayTeam: `${away.abbr} ${away.name.split(' ').slice(-1)[0]}`,
      awayRecord: `${randInt(3, 12)}-${randInt(1, 9)}`,
      awayScore,
      homeTeam: `${home.abbr} ${home.name.split(' ').slice(-1)[0]}`,
      homeRecord: `${randInt(3, 12)}-${randInt(1, 9)}`,
      homeScore,
      note: `${awayScore > homeScore ? away.abbr : home.abbr} QB: ${qbYds} YDS, ${tds} TD`,
    });
  }

  // 3) Randomized MLB (Baseball) Scores
  const mlbTeams = shuffleArray(MLB_TEAMS);
  const mlbStatuses = ['FINAL', 'FINAL (10)', 'TOP 8TH', 'BOT 7TH', 'FINAL'];
  for (let i = 0; i < 5; i++) {
    const away = mlbTeams[i * 2];
    const home = mlbTeams[i * 2 + 1];
    const status = pickRandom(mlbStatuses);
    const awayScore = randInt(0, 9);
    let homeScore = randInt(0, 9);
    if (status.startsWith('FINAL') && awayScore === homeScore) {
      homeScore += 1;
    }
    const hits = randInt(5, 13);
    const ks = randInt(6, 13);
    scores.push({
      id: `espn_mlb_${nonce}_${i}`,
      sport: 'MLB',
      status,
      awayTeam: away.name,
      awayRecord: `${randInt(48, 86)}-${randInt(36, 72)}`,
      awayScore,
      homeTeam: home.name,
      homeRecord: `${randInt(48, 86)}-${randInt(36, 72)}`,
      homeScore,
      note: `${awayScore > homeScore ? away.abbr : home.abbr} Pitching: ${ks} K · ${hits} H`,
    });
  }

  // 4) Randomized NBA (Basketball) Scores
  const nbaTeams = shuffleArray(NBA_TEAMS);
  const nbaStatuses = ['FINAL', 'FINAL/OT', 'Q4 1:18', 'Q4 3:05', 'FINAL'];
  for (let i = 0; i < 5; i++) {
    const away = nbaTeams[i * 2];
    const home = nbaTeams[i * 2 + 1];
    const status = pickRandom(nbaStatuses);
    const awayScore = status.startsWith('Q4') ? randInt(92, 114) : randInt(101, 134);
    let homeScore = status.startsWith('Q4') ? randInt(92, 114) : randInt(101, 134);
    if (status.startsWith('FINAL') && awayScore === homeScore) {
      homeScore += 4;
    }
    const starPts = randInt(29, 48);
    const starAst = randInt(6, 13);
    scores.push({
      id: `espn_nba_${nonce}_${i}`,
      sport: 'NBA',
      status,
      awayTeam: away.name,
      awayRecord: `${randInt(26, 52)}-${randInt(14, 38)}`,
      awayScore,
      homeTeam: home.name,
      homeRecord: `${randInt(26, 52)}-${randInt(14, 38)}`,
      homeScore,
      note: `${awayScore > homeScore ? away.abbr : home.abbr} Star: ${starPts} PTS, ${starAst} AST`,
    });
  }

  // 5) Randomized NCAA Football & Hoops Scores
  const ncaaTeams = shuffleArray(NCAA_PROGRAMS);
  const ncaaStatuses = ['FINAL', 'FINAL/2OT', 'Q4 2:24', '2ND HALF 3:12', 'FINAL'];
  for (let i = 0; i < 4; i++) {
    const away = ncaaTeams[i * 2];
    const home = ncaaTeams[i * 2 + 1];
    const status = pickRandom(ncaaStatuses);
    const isHoops = status.includes('HALF');
    const awayScore = isHoops ? randInt(61, 88) : randInt(14, 45);
    let homeScore = isHoops ? randInt(61, 88) : randInt(14, 45);
    if (status.startsWith('FINAL') && awayScore === homeScore) {
      homeScore += isHoops ? 3 : 7;
    }
    const awayRank = randInt(1, 22);
    const homeRank = randInt(1, 24);
    scores.push({
      id: `espn_ncaa_${nonce}_${i}`,
      sport: 'NCAA',
      status,
      awayTeam: `#${awayRank} ${away.name}`,
      awayRecord: isHoops ? `${randInt(18, 28)}-${randInt(2, 9)}` : `${randInt(6, 12)}-${randInt(0, 4)}`,
      awayScore,
      homeTeam: `#${homeRank} ${home.name}`,
      homeRecord: isHoops ? `${randInt(18, 28)}-${randInt(2, 9)}` : `${randInt(6, 12)}-${randInt(0, 4)}`,
      homeScore,
      note: isHoops ? 'College Hoops · Primetime' : `CFP Watch · ${randInt(320, 510)} Total YDS`,
    });
  }

  return scores;
}

export function generateRandomEspnWire(params: {
  week: number;
  seasonYear: number;
  leagueMode: LeagueMode;
  teams: Team[];
  schedule: ScheduledGame[];
  nonce: number;
}): EspnWireSnapshot {
  return {
    generatedAt: Date.now(),
    seedNonce: params.nonce,
    headlines: generateRandomEspnNews({
      week: params.week,
      seasonYear: params.seasonYear,
      leagueMode: params.leagueMode,
      nonce: params.nonce,
    }),
    scores: generateRandomEspnScores({
      week: params.week,
      leagueMode: params.leagueMode,
      teams: params.teams,
      schedule: params.schedule,
      nonce: params.nonce,
    }),
  };
}
