export type Difficulty = 'ROOKIE' | 'PRO' | 'ALL_PRO' | 'ALL_MADDEN';

export type QuarterLength = 2 | 3 | 5 | 15;

export type Position =
  | 'QB'
  | 'RB'
  | 'WR'
  | 'TE'
  | 'OL'
  | 'DL'
  | 'LB'
  | 'CB'
  | 'S'
  | 'K'
  | 'P';

export type LeagueMode = 'NFL' | 'NCAA';

export type Conference = 'AFC' | 'NFC';
export type Division = 'East' | 'North' | 'South' | 'West';

export type NcaaConferenceId =
  | 'SEC'
  | 'BIG_TEN'
  | 'ACC'
  | 'BIG_12'
  | 'AAC'
  | 'MWC'
  | 'SUN_BELT'
  | 'MAC'
  | 'CUSA'
  | 'PAC_12'
  | 'IND';

export type CollegeClassYear = 'FR' | 'SO' | 'JR' | 'SR';

export interface NilDealRecord {
  id: string;
  playerId: string;
  sponsorName: string;
  tier: 'LOCAL' | 'REGIONAL' | 'NATIONAL' | 'COLLECTIVE';
  annualValueM: number;
  yearsRemaining: number;
  moraleBoost: number;
  retentionLock: boolean;
  signedWeek: number;
}

export interface NcaaPollEntry {
  rank: number;
  prevRank: number | null;
  teamId: string;
  points: number;
  recordLabel: string;
  confRecordLabel: string;
  sosRank: number;
  firstPlaceVotes: number;
  isConfChampProj?: boolean;
  qualityWins?: number;
  top10Wins?: number;
  qualityLosses?: number;
  badLosses?: number;
  resumeScore?: number;
}

export type SuspensionReason =
  | 'PED / Drug Policy Violation'
  | 'Substance Abuse Policy'
  | 'Personal Conduct / Off-Field Incident'
  | 'League Integrity / Gambling Policy'
  | 'Team Conduct Violation';

export interface PlayerSeasonStats {
  gamesPlayed: number;
  passYards: number;
  passTD: number;
  completions: number;
  attempts: number;
  interceptions: number;
  rushYards: number;
  rushTD: number;
  recYards: number;
  recTD: number;
  receptions: number;
  tackles: number;
  sacks: number;
  defInt: number;
  fgMade: number;
  fgAtt: number;
  fumbles: number;
}

export interface CareerStatTotals {
  seasonsPlayed: number;
  gamesPlayed: number;
  passYards: number;
  passTD: number;
  completions: number;
  attempts: number;
  interceptions: number;
  rushYards: number;
  rushTD: number;
  recYards: number;
  recTD: number;
  receptions: number;
  tackles: number;
  sacks: number;
  defInt: number;
  fgMade: number;
  fgAtt: number;
  fumbles: number;
  rings: number;
  proBowls?: number;
  mvps?: number;
  opoy?: number;
  dpoy?: number;
  roys?: number;
  cpoy?: number;
}

export interface Player {
  id: string;
  name: string;
  position: Position;
  teamId: string | null; // null = Free Agent
  age: number;
  jersey: number;
  ovr: number;
  peakOvr?: number;
  spd: number;
  str: number;
  awr: number;
  thp?: number; // Throw power
  tha?: number; // Throw accuracy
  cth?: number; // Catching
  tkl?: number; // Tackling
  salary: number; // Annual cap hit in $M
  yearsLeft: number;
  askingPrice: number; // Free agency asking $M/yr
  discipline: number; // 0-100 (lower = higher suspension risk)
  suspensionWeeks: number; // 0 = active
  suspensionReason?: SuspensionReason;
  totalSuspensions: number;
  injuryType?: string;
  injurySeverity?: InjurySeverity;
  injuryWeeks?: number; // 0 or undefined = healthy
  onInjuredReserve?: boolean;
  irMinimumReturnWeeks?: number; // NFL 4-week IR minimum countdown
  totalInjuries?: number;
  rookieSeasonYear?: number;
  awardsWon?: { seasonYear: number; award: SeasonAwardCategory }[];
  // NCAA College Football extensions
  classYear?: CollegeClassYear;
  redshirted?: boolean;
  eligibilityRemaining?: number; // 1..4
  nilValueM?: number;
  nilBrandPartner?: string;
  nilContractYears?: number;
  nilRetentionLocked?: boolean;
  transferPortalStatus?: 'ROSTERED' | 'IN_PORTAL' | 'COMMITTED';
  recruitStatus?: 'INCOMING_COMMIT' | 'ENROLLED';
  officialVisitHosted?: boolean;
  pipelinePitched?: boolean;
  onTradeBlock?: boolean;
  franchiseTaggedSeasonYear?: number;
  stats: PlayerSeasonStats;
  careerStats?: CareerStatTotals;
}

export type OffGameplanEmphasis = 'BALANCED' | 'AIR_RAID' | 'SMASHMOUTH' | 'PLAY_ACTION';
export type DefGameplanEmphasis = 'BALANCED' | 'BLITZ_PRESSURE' | 'NO_FLY_ZONE' | 'RUN_WALL';

export interface WeeklyGameplan {
  offEmphasis: OffGameplanEmphasis;
  defEmphasis: DefGameplanEmphasis;
  installedWeek: number;
}

export interface NflPowerRankingEntry {
  rank: number;
  team: Team;
  ovr: number;
  offRank: number;
  defRank: number;
  pointDiff: number;
  powerScore: number;
  tierLabel: 'Super Bowl Contender' | 'Playoff Mix' | 'In The Hunt' | 'Rebuilding';
}

export interface NflPlayerOfWeekEntry {
  conference: Conference;
  side: 'OFFENSE' | 'DEFENSE';
  player: Player;
  team: Team;
  statLine: string;
  score: number;
}

export interface HeismanWatchCandidate {
  rank: number;
  player: Player;
  team: Team;
  apRank: number | null;
  score: number;
  statLine: string;
}

export interface NcaaRivalryDefinition {
  id: string;
  title: string;
  trophyName: string;
  teamAId: string;
  teamBId: string;
  traditionNote: string;
}

export interface NcaaRivalryMatchStatus {
  rivalry: NcaaRivalryDefinition;
  teamA: Team;
  teamB: Team;
  scheduledGame?: ScheduledGame;
  winnerTeamId?: string;
}

export type InjurySeverity = 'Minor' | 'Moderate' | 'Severe' | 'Season-Ending';

export type CoachRole = 'GM' | 'HC' | 'OC' | 'DC' | 'STC' | 'QBC';

export type CoachBackground =
  | 'NFL Veteran'
  | 'NFL Assistant'
  | 'College HC'
  | 'College Coordinator'
  | 'Front Office Exec'
  | 'Personnel Scout';

export interface Coach {
  id: string;
  name: string;
  role: CoachRole;
  ovr: number;
  age: number;
  scheme: string;
  salary: number; // $M per year
  yearsLeft: number;
  specialty: string;
  background?: CoachBackground;
  pedigree?: string;
  careerWins?: number;
  careerLosses?: number;
  awardsWon?: { seasonYear: number; award: SeasonAwardCategory }[];
}

export type StadiumStyle = 'CLASSIC_BOWL' | 'MODERN_DOME' | 'WATERFRONT';

export interface Stadium {
  name: string;
  city: string;
  style: StadiumStyle;
  roof: 'Open-Air' | 'Retractable' | 'Fixed Dome';
  turf: 'Natural Grass' | 'FieldTurf';
  capacity: number;
  condition: number; // 0-100
  luxurySuitesLevel: number; // 1-5
  scoreboardLevel: number; // 1-5
  concessionsLevel: number; // 1-5
  trainingFacilityLevel: number; // 1-5
  imageUrl: string;
}

export interface TeamUniformKit {
  helmetColor: string;
  helmetStripeColor: string;
  jerseyColor: string;
  numberColor: string;
  pantsColor: string;
}

export type NcaaSchoolTier =
  | 'POWDERPUFF'
  | 'UNDERDOG'
  | 'BOWL_CONTENDER'
  | 'CONFERENCE_ELITE'
  | 'POWERHOUSE';

export interface CustomNcaaSchoolSpec {
  id?: string;
  schoolName: string;
  state: string;
  mascot: string;
  abbr: string;
  ncaaConference: NcaaConferenceId;
  primaryColor: string;
  secondaryColor: string;
  homeUniform: TeamUniformKit;
  awayUniform: TeamUniformKit;
  stadiumName: string;
  stadiumStyle: StadiumStyle;
  stadiumCapacity: number;
  stadiumRoof: 'Open-Air' | 'Retractable' | 'Fixed Dome';
  stadiumTurf: 'Natural Grass' | 'FieldTurf';
  offenseTier: NcaaSchoolTier;
  defenseTier: NcaaSchoolTier;
  offenseScheme: string;
  defenseScheme: string;
}

export interface Team {
  id: string;
  city: string;
  state?: string;
  name: string;
  abbr: string;
  conference: Conference;
  division: Division;
  primaryColor: string;
  secondaryColor: string;
  uniforms?: {
    home: TeamUniformKit;
    away: TeamUniformKit;
  };
  stadium: Stadium;
  coaches: {
    gm?: Coach;
    hc: Coach;
    oc: Coach;
    dc: Coach;
    stc?: Coach;
    qbc?: Coach;
  };
  starterOverrideIds?: Partial<Record<Position, string>>;
  wins: number;
  losses: number;
  ties: number;
  pf: number;
  pa: number;
  ownerFunds: number; // $M cash on hand
  ownerName?: string;
  ownershipSharePct?: number;
  ticketPrice: number; // $ avg ticket
  concessionPrice: number; // $ avg bundle
  fanInterest: number; // 0-100
  deadMoney: number; // $M dead cap for current year
  relocatedFrom?: string;
  isExpansion?: boolean;
  joinedSeasonYear?: number;
  // NCAA College Football program metadata
  ncaaConference?: NcaaConferenceId;
  schoolMascot?: string;
  prestige?: number; // 1..99
  apRank?: number | null;
  cfpRank?: number | null;
  confWins?: number;
  confLosses?: number;
  nilCollectivesBudgetM?: number;
  nilSpentM?: number;
  captainIds?: string[];
  tradeBlockPlayerIds?: string[];
  ncaaGamedayHostedYear?: number;
  ncaaWhiteoutHostedYear?: number;
  psElevationsWeek?: number;
  psElevationsCount?: number;
}

export interface BillionaireBuyer {
  id: string;
  name: string;
  title: string;
  industry: string;
  netWorthB: number;
  bidMultiplier: number;
  headquarters: string;
  pitch: string;
  relocationCommitment: string;
}

export interface FranchiseSaleRecord {
  teamId: string;
  teamName: string;
  buyerName: string;
  salePriceB: number;
  seasonYear: number;
}

export interface OwnerCareerState {
  personalWealthB: number; // Personal billionaire wealth from franchise sales ($B)
  seasonsOwned: number;
  franchisesSold: FranchiseSaleRecord[];
  status: 'ACTIVE' | 'POST_SALE_CHOICE' | 'RETIRED';
  lastSoldTeamId?: string;
  lastSoldTeamName?: string;
  lastBuyerName?: string;
  lastSalePriceB?: number;
}

export interface PendingExpansion {
  id: string;
  city: string;
  region: string;
  teamName: string;
  abbr: string;
  primaryColor: string;
  secondaryColor: string;
  conference: Conference;
  division: Division;
  stadiumName: string;
  stadiumStyle: StadiumStyle;
  entrySeasonYear: number;
  fanDemand: number;
  marketSize: string;
}

export interface RelocationIdentity {
  name: string;
  abbr: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface RelocationCity {
  id: string;
  city: string;
  region: string;
  marketSize: 'Mega' | 'Large' | 'Mid-Major';
  population: string;
  fanDemand: number; // 0-100
  stadiumSubsidy: number; // $M municipal contribution
  relocationFee: number; // $M owner cost
  description: string;
  suggestedIdentities: RelocationIdentity[];
}

export interface ScheduledGame {
  id: string;
  week: number; // 1-18 reg season, 19 WC, 20 DIV, 21 CONF, 22 SB, or 1-3 preseason
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeScore: number;
  awayScore: number;
  quarterScores?: {
    home: number[];
    away: number[];
  };
  overtime?: boolean;
  isPlayoff?: boolean;
  isPreseason?: boolean;
  roundName?: string;
  // NCAA scheduling / bowls / championship metadata
  isConferenceGame?: boolean;
  lockedConferenceGame?: boolean;
  isConferenceChampionship?: boolean;
  ncaaConference?: NcaaConferenceId;
  isBowlGame?: boolean;
  isCfpPlayoff?: boolean;
  bowlName?: string;
  bowlVenue?: string;
  bowlSponsor?: string;
  neutralSite?: boolean;
  boxScore?: Record<string, LiveGameBoxEntry>;
  mvpName?: string;
  mvpLine?: string;
}

export interface PlayoffSeed {
  seed: number;
  teamId: string;
  isDivisionWinner: boolean;
  recordLabel: string;
}

export interface NewsItem {
  id: string;
  week: number;
  category:
    | 'SUSPENSION'
    | 'INJURY'
    | 'FREE_AGENCY'
    | 'OWNER'
    | 'GAME'
    | 'PLAYOFFS'
    | 'EXPANSION'
    | 'TRADE'
    | 'DRAFT'
    | 'HALL_OF_FAME'
    | 'OPERATIONS';
  headline: string;
  detail: string;
  teamId?: string;
}

export type LeaguePhase =
  | 'REGULAR_SEASON'
  | 'PLAYOFFS'
  | 'OFFSEASON_POST_SB'
  | 'COMBINE_MID_MARCH'
  | 'DRAFT_LATE_APRIL'
  | 'FISCAL_YEAR_JUNE_1'
  | 'TRAINING_CAMP_JULY'
  | 'PRESEASON'
  | 'SPRING_PRACTICE';

export interface ProBowlSelection {
  playerId: string;
  playerName: string;
  position: Position;
  teamId: string;
  teamAbbr: string;
  conference: Conference;
  ovr: number;
  statSummary: string;
  userSelected?: boolean;
}

export interface ProBowlSeasonRecord {
  seasonYear: number;
  selections: ProBowlSelection[];
}

export type SeasonAwardCategory =
  | 'MVP'
  | 'COACH_OF_THE_YEAR'
  | 'OPOY'
  | 'DPOY'
  | 'ROY'
  | 'OROY'
  | 'DROY'
  | 'CPOY'
  | 'HEISMAN'
  | 'MAXWELL'
  | 'DAVEY_OBRIEN'
  | 'DOAK_WALKER'
  | 'BILETNIKOFF'
  | 'BRONKO_NAGURSKI'
  | 'FRESHMAN_OF_YEAR';

export interface SeasonAwardRecipient {
  award: SeasonAwardCategory;
  title: string;
  shortLabel: string;
  recipientId: string;
  recipientName: string;
  recipientType: 'PLAYER' | 'COACH';
  roleOrPos: string;
  teamId: string;
  teamAbbr: string;
  teamName: string;
  statSummary: string;
  rewardSummary: string;
  score: number;
}

export interface SeasonAwardsRecord {
  seasonYear: number;
  awards: SeasonAwardRecipient[];
  finalized: boolean;
}

export interface DraftHostCity {
  city: string;
  state: string;
  venue: string;
  tagline: string;
}

export interface RetiredPlayer {
  id: string;
  name: string;
  position: Position;
  lastTeamId: string | null;
  lastTeamAbbr: string;
  retiredAge: number;
  retiredSeasonYear: number;
  eligibleSeasonYear: number; // retiredSeasonYear + 5 (5-year HOF waiting rule)
  peakOvr: number;
  hofScore: number;
  careerStats: CareerStatTotals;
  isHallOfFamer: boolean;
  hofInductedYear?: number;
}

export interface HalftimeShowConfig {
  seasonYear: number;
  headliner: string;
  headlinerGenre: string;
  guestStars: string[];
  stageTheme: string;
  ratingBoost: number;
  projectedViewersM: number;
  locked: boolean;
}

export interface ChampionRecord {
  seasonYear: number;
  winnerTeamId: string;
  loserTeamId: string;
  winnerScore: number;
  loserScore: number;
  mvpName: string;
  mvpStats: string;
}

export type PlayCategory = 'RUN' | 'SHORT_PASS' | 'MEDIUM_PASS' | 'DEEP_PASS' | 'SPECIAL_TEAMS';
export type DefensePlayType =
  | 'COVER_2'
  | 'TAMPA_2'
  | 'COVER_3'
  | 'COVER_1'
  | 'COVER_2_MAN'
  | 'COVER_0_MAN'
  | 'MAN_BLITZ'
  | 'ZONE_BLITZ'
  | 'ZERO_BLITZ'
  | 'DOUBLE_A_BLITZ'
  | 'NICKEL_BLITZ'
  | 'COVER_4'
  | 'COVER_6'
  | 'BEAR_46'
  | 'GOAL_LINE'
  | 'PREVENT'
  | 'FG_BLOCK';

export type DefenseCategory = 'ZONE' | 'MAN' | 'BLITZ' | 'GOAL_ST';

export interface OffensivePlay {
  id: string;
  name: string;
  category: PlayCategory;
  formation: string;
  description: string;
  qbKeeper?: boolean;
  flipped?: boolean;
  isMoviePlay?: boolean;
  movieTitle?: string;
  routes: {
    targetIndex: number; // 0=WR1, 1=WR2, 2=TE, 3=RB
    label: string;
    key: string; // '1', '2', '3', '4'
    waypoints: { dx: number; dy: number }[]; // relative yards from pre-snap pos
  }[];
  runLane?: { dx: number; dy: number };
}

export interface DefensivePlay {
  id: string;
  idType: DefensePlayType;
  category?: DefenseCategory;
  name: string;
  formation: string;
  description: string;
  flipped?: boolean;
  blitzCount: number;
  coverageBonus: number;
  runStopBonus: number;
}

export interface LiveGameBoxEntry {
  playerId: string;
  name: string;
  pos: Position;
  passYds: number;
  passTD: number;
  completions?: number;
  attempts?: number;
  intThrown: number;
  rushYds: number;
  rushTD: number;
  rec: number;
  recYds: number;
  recTD: number;
  tackles: number;
  sacks: number;
  defInt: number;
  fumbles: number;
}

export interface GameResultPayload {
  gameId: string;
  homeScore: number;
  awayScore: number;
  quarterScores: { home: number[]; away: number[] };
  overtime: boolean;
  boxScore: Record<string, LiveGameBoxEntry>;
  mvpName: string;
  mvpLine: string;
}

export interface SavedLiveGameState {
  gameId: string;
  quarterLength: QuarterLength;
  controlMode: 'PLAYER' | 'COACH';
  phase: 'PLAY_CALL' | 'PRE_SNAP' | 'PAT_CHOICE' | 'KICK_METER' | 'HALFTIME' | 'KICKOFF';
  quarter: number;
  clockSeconds: number;
  playClock: number;
  twoMinWarnedQ2: boolean;
  twoMinWarnedQ4: boolean;
  homeScore: number;
  awayScore: number;
  quarterScores: { home: number[]; away: number[] };
  possession: 'home' | 'away';
  ballOn: number;
  down: number;
  toGo: number;
  homeTimeouts: number;
  awayTimeouts: number;
  otFirstTeam: 'home' | 'away' | null;
  otPossessionsDone: number;
  selectedOffPlayId: string;
  selectedDefPlayId: string;
  kickType: 'FG' | 'PAT';
  isTwoPointTry?: boolean;
  playLog: string[];
  boxScore: Record<string, LiveGameBoxEntry>;
  savedAt: number;
}

export interface DraftPick {
  id: string;
  year: number;
  round: number; // 1..7
  originalTeamId: string;
  ownerTeamId: string;
}

export interface DraftProspect {
  id: string;
  name: string;
  position: Position;
  college: string;
  age: number;
  jersey: number;
  projectedRound: number; // 1..7
  trueOvr: number;
  scoutedRange: [number, number];
  potential: 'Superstar' | 'Star' | 'Starter' | 'Backup';
  spd: number;
  str: number;
  awr: number;
  thp?: number;
  tha?: number;
  cth?: number;
  tkl?: number;
  // NFL Scouting Combine measurables
  fortyYard: number;
  benchReps: number;
  verticalJump: number;
  broadJump: number;
  threeCone: number;
  combineGrade: number;
  combineTested: boolean;
  scouted: boolean;
  watchlisted?: boolean;
  draftedByTeamId?: string | null;
  draftedRound?: number;
  draftedPick?: number;
}

export interface CpuTradeOffer {
  id: string;
  partnerTeamId: string;
  userPlayerIds: string[];
  userPickIds: string[];
  partnerPlayerIds: string[];
  partnerPickIds: string[];
  pitch: string;
}

export type WeatherCondition = 'Dome' | 'Clear' | 'Crisp' | 'Windy' | 'Rain' | 'Snow';

export interface MatchupWeather {
  condition: WeatherCondition;
  tempF: number;
  windMph: number;
  passMod: number; // multiplier around 0.90..1.03
  kickMod: number; // accuracy zone penalty in percentage points (0..4)
  label: string;
}

export interface NcaaRecruitingClassRankEntry {
  rank: number;
  team: Team;
  commitsCount: number;
  fiveStars: number;
  fourStars: number;
  threeStars: number;
  classPoints: number;
}

export interface NcaaTeamNeed {
  group: string;
  label: string;
  currentCount: number;
  targetCount: number;
  needLevel: 'CRITICAL' | 'MODERATE' | 'FILLED';
}

export interface NflShopOffer {
  id: string;
  partnerTeam: Team;
  partnerPickIds: string[];
  partnerPlayerIds: string[];
  summaryLabel: string;
  pitch: string;
  fairnessPct: number;
}

export interface NflBlacklistEntry {
  id: string;
  name: string;
  position?: Position;
  reason: string;
  addedYear?: number;
}

