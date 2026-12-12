import { STADIUM_IMAGES } from './nfl2026Teams';
import {
  CollegeClassYear,
  Coach,
  Conference,
  CustomNcaaSchoolSpec,
  Division,
  NcaaConferenceId,
  NcaaSchoolTier,
  Player,
  PlayerSeasonStats,
  Position,
  StadiumStyle,
  Team,
} from '../types/nfl';

export const NCAA_SCHOLARSHIP_LIMIT = 85;

export interface NcaaConferenceMeta {
  id: NcaaConferenceId;
  name: string;
  shortName: string;
  tier: 'Power 4' | 'Group of 5' | 'Independent';
  lockedConfGames: number;
  hasChampGame: boolean;
  champGameName: string;
  champVenue: string;
  champCity: string;
  tvPayoutM: number;
  accentColor: string;
}

export const NCAA_CONFERENCES: Record<NcaaConferenceId, NcaaConferenceMeta> = {
  SEC: {
    id: 'SEC',
    name: 'Southeastern Conference',
    shortName: 'SEC',
    tier: 'Power 4',
    lockedConfGames: 8,
    hasChampGame: true,
    champGameName: 'SEC Championship Game',
    champVenue: 'Mercedes-Benz Stadium',
    champCity: 'Atlanta, GA',
    tvPayoutM: 54.0,
    accentColor: '#F59E0B',
  },
  BIG_TEN: {
    id: 'BIG_TEN',
    name: 'Big Ten Conference',
    shortName: 'Big Ten',
    tier: 'Power 4',
    lockedConfGames: 9,
    hasChampGame: true,
    champGameName: 'Big Ten Championship Game',
    champVenue: 'Lucas Oil Stadium',
    champCity: 'Indianapolis, IN',
    tvPayoutM: 62.0,
    accentColor: '#38BDF8',
  },
  ACC: {
    id: 'ACC',
    name: 'Atlantic Coast Conference',
    shortName: 'ACC',
    tier: 'Power 4',
    lockedConfGames: 8,
    hasChampGame: true,
    champGameName: 'ACC Championship Game',
    champVenue: 'Bank of America Stadium',
    champCity: 'Charlotte, NC',
    tvPayoutM: 42.0,
    accentColor: '#60A5FA',
  },
  BIG_12: {
    id: 'BIG_12',
    name: 'Big 12 Conference',
    shortName: 'Big 12',
    tier: 'Power 4',
    lockedConfGames: 9,
    hasChampGame: true,
    champGameName: 'Big 12 Championship Game',
    champVenue: 'AT&T Stadium',
    champCity: 'Arlington, TX',
    tvPayoutM: 41.0,
    accentColor: '#EF4444',
  },
  AAC: {
    id: 'AAC',
    name: 'American Athletic Conference',
    shortName: 'American',
    tier: 'Group of 5',
    lockedConfGames: 8,
    hasChampGame: true,
    champGameName: 'AAC Championship Game',
    champVenue: 'Home of #1 Seed',
    champCity: 'Campus Site',
    tvPayoutM: 11.5,
    accentColor: '#10B981',
  },
  MWC: {
    id: 'MWC',
    name: 'Mountain West Conference',
    shortName: 'Mountain West',
    tier: 'Group of 5',
    lockedConfGames: 7,
    hasChampGame: true,
    champGameName: 'Mountain West Championship',
    champVenue: 'Home of #1 Seed',
    champCity: 'Campus Site',
    tvPayoutM: 8.5,
    accentColor: '#A855F7',
  },
  SUN_BELT: {
    id: 'SUN_BELT',
    name: 'Sun Belt Conference',
    shortName: 'Sun Belt',
    tier: 'Group of 5',
    lockedConfGames: 8,
    hasChampGame: true,
    champGameName: 'Sun Belt Championship Game',
    champVenue: 'Home of #1 Seed',
    champCity: 'Campus Site',
    tvPayoutM: 7.2,
    accentColor: '#FBBF24',
  },
  MAC: {
    id: 'MAC',
    name: 'Mid-American Conference',
    shortName: 'MAC',
    tier: 'Group of 5',
    lockedConfGames: 8,
    hasChampGame: true,
    champGameName: 'MAC Championship Game',
    champVenue: 'Ford Field',
    champCity: 'Detroit, MI',
    tvPayoutM: 6.4,
    accentColor: '#22C55E',
  },
  CUSA: {
    id: 'CUSA',
    name: 'Conference USA',
    shortName: 'C-USA',
    tier: 'Group of 5',
    lockedConfGames: 8,
    hasChampGame: true,
    champGameName: 'CUSA Championship Game',
    champVenue: 'Home of #1 Seed',
    champCity: 'Campus Site',
    tvPayoutM: 5.8,
    accentColor: '#F97316',
  },
  PAC_12: {
    id: 'PAC_12',
    name: 'Pac-12 Conference',
    shortName: 'Pac-12',
    tier: 'Group of 5',
    lockedConfGames: 1,
    hasChampGame: false,
    champGameName: 'Pac-12 Showcase',
    champVenue: 'Allegiant Stadium',
    champCity: 'Las Vegas, NV',
    tvPayoutM: 14.0,
    accentColor: '#06B6D4',
  },
  IND: {
    id: 'IND',
    name: 'FBS Independents',
    shortName: 'Independent',
    tier: 'Independent',
    lockedConfGames: 0,
    hasChampGame: false,
    champGameName: 'Independent Finale',
    champVenue: 'Home Campus',
    champCity: 'Campus Site',
    tvPayoutM: 28.0,
    accentColor: '#CBD5E1',
  },
};

export interface BowlGameSpec {
  id: string;
  name: string;
  sponsor: string;
  venue: string;
  city: string;
  tier: 'CFP_NAT_CHAMP' | 'CFP_SEMIS' | 'CFP_QF' | 'CFP_R1' | 'MAJOR_BOWL' | 'BOWL';
  week: 15 | 16 | 17 | 18;
  payoutM: number;
}

export const NCAA_BOWL_SLATE: BowlGameSpec[] = [
  // CFP National Championship (Week 18)
  { id: 'cfp_natty', name: 'CFP National Championship', sponsor: 'AT&T', venue: 'Hard Rock Stadium', city: 'Miami Gardens, FL', tier: 'CFP_NAT_CHAMP', week: 18, payoutM: 25.0 },
  // CFP Semifinals (Week 17)
  { id: 'cfp_cotton', name: 'Goodyear Cotton Bowl Classic (CFP Semifinal)', sponsor: 'Goodyear', venue: 'AT&T Stadium', city: 'Arlington, TX', tier: 'CFP_SEMIS', week: 17, payoutM: 12.0 },
  { id: 'cfp_orange', name: 'Capital One Orange Bowl (CFP Semifinal)', sponsor: 'Capital One', venue: 'Hard Rock Stadium', city: 'Miami Gardens, FL', tier: 'CFP_SEMIS', week: 17, payoutM: 12.0 },
  // CFP Quarterfinals NY6 Bowls (Week 16)
  { id: 'cfp_rose', name: 'Rose Bowl Game (CFP Quarterfinal)', sponsor: 'Prudential', venue: 'Rose Bowl Stadium', city: 'Pasadena, CA', tier: 'CFP_QF', week: 16, payoutM: 8.5 },
  { id: 'cfp_sugar', name: 'Allstate Sugar Bowl (CFP Quarterfinal)', sponsor: 'Allstate', venue: 'Caesars Superdome', city: 'New Orleans, LA', tier: 'CFP_QF', week: 16, payoutM: 8.5 },
  { id: 'cfp_fiesta', name: 'Vrbo Fiesta Bowl (CFP Quarterfinal)', sponsor: 'Vrbo', venue: 'State Farm Stadium', city: 'Glendale, AZ', tier: 'CFP_QF', week: 16, payoutM: 8.5 },
  { id: 'cfp_peach', name: 'Chick-fil-A Peach Bowl (CFP Quarterfinal)', sponsor: 'Chick-fil-A', venue: 'Mercedes-Benz Stadium', city: 'Atlanta, GA', tier: 'CFP_QF', week: 16, payoutM: 8.5 },
  // Major New Year's Bowls (Week 16)
  { id: 'bowl_citrus', name: 'Cheez-It Citrus Bowl', sponsor: 'Cheez-It', venue: 'Camping World Stadium', city: 'Orlando, FL', tier: 'MAJOR_BOWL', week: 16, payoutM: 6.2 },
  { id: 'bowl_alamo', name: 'Valero Alamo Bowl', sponsor: 'Valero', venue: 'Alamodome', city: 'San Antonio, TX', tier: 'MAJOR_BOWL', week: 16, payoutM: 5.5 },
  { id: 'bowl_poptarts', name: 'Pop-Tarts Bowl', sponsor: 'Kellanova', venue: 'Camping World Stadium', city: 'Orlando, FL', tier: 'MAJOR_BOWL', week: 16, payoutM: 5.0 },
  { id: 'bowl_reliquest', name: 'ReliaQuest Bowl', sponsor: 'ReliaQuest', venue: 'Raymond James Stadium', city: 'Tampa, FL', tier: 'MAJOR_BOWL', week: 16, payoutM: 5.2 },
  { id: 'bowl_gator', name: 'TaxSlayer Gator Bowl', sponsor: 'TaxSlayer', venue: 'EverBank Stadium', city: 'Jacksonville, FL', tier: 'MAJOR_BOWL', week: 16, payoutM: 4.8 },
  { id: 'bowl_holiday', name: 'DIRECTV Holiday Bowl', sponsor: 'DIRECTV', venue: 'Snapdragon Stadium', city: 'San Diego, CA', tier: 'MAJOR_BOWL', week: 16, payoutM: 4.6 },
  { id: 'bowl_sun', name: 'Tony the Tiger Sun Bowl', sponsor: 'Kellogg’s', venue: 'Sun Bowl Stadium', city: 'El Paso, TX', tier: 'MAJOR_BOWL', week: 16, payoutM: 4.1 },
  { id: 'bowl_las_vegas', name: 'SRS Distribution Las Vegas Bowl', sponsor: 'SRS Distribution', venue: 'Allegiant Stadium', city: 'Las Vegas, NV', tier: 'MAJOR_BOWL', week: 16, payoutM: 4.4 },
  { id: 'bowl_music_city', name: 'TransPerfect Music City Bowl', sponsor: 'TransPerfect', venue: 'Nissan Stadium', city: 'Nashville, TN', tier: 'MAJOR_BOWL', week: 16, payoutM: 4.0 },
  { id: 'bowl_dukes_mayo', name: 'Duke’s Mayo Bowl', sponsor: 'Duke’s Mayonnaise', venue: 'Bank of America Stadium', city: 'Charlotte, NC', tier: 'MAJOR_BOWL', week: 16, payoutM: 3.8 },
  { id: 'bowl_texas', name: 'Kinder’s Texas Bowl', sponsor: 'Kinder’s', venue: 'NRG Stadium', city: 'Houston, TX', tier: 'MAJOR_BOWL', week: 16, payoutM: 4.3 },
  { id: 'bowl_liberty', name: 'AutoZone Liberty Bowl', sponsor: 'AutoZone', venue: 'Simmons Bank Liberty Stadium', city: 'Memphis, TN', tier: 'MAJOR_BOWL', week: 16, payoutM: 3.7 },
  // Opening Bowl Week (Week 15 alongside CFP First Round)
  { id: 'bowl_pinstripe', name: 'Bad Boy Mowers Pinstripe Bowl', sponsor: 'Bad Boy Mowers', venue: 'Yankee Stadium', city: 'Bronx, NY', tier: 'BOWL', week: 15, payoutM: 3.4 },
  { id: 'bowl_fenway', name: 'Wasabi Fenway Bowl', sponsor: 'Wasabi', venue: 'Fenway Park', city: 'Boston, MA', tier: 'BOWL', week: 15, payoutM: 3.2 },
  { id: 'bowl_military', name: 'Go Bowling Military Bowl', sponsor: 'Go Bowling', venue: 'Navy-Marine Corps Stadium', city: 'Annapolis, MD', tier: 'BOWL', week: 15, payoutM: 2.9 },
  { id: 'bowl_independence', name: 'Radiance Technologies Independence Bowl', sponsor: 'Radiance Tech', venue: 'Independence Stadium', city: 'Shreveport, LA', tier: 'BOWL', week: 15, payoutM: 2.6 },
  { id: 'bowl_armed_forces', name: 'Lockheed Martin Armed Forces Bowl', sponsor: 'Lockheed Martin', venue: 'Amon G. Carter Stadium', city: 'Fort Worth, TX', tier: 'BOWL', week: 15, payoutM: 2.7 },
  { id: 'bowl_first_responder', name: 'SERVPRO First Responder Bowl', sponsor: 'SERVPRO', venue: 'Gerald J. Ford Stadium', city: 'Dallas, TX', tier: 'BOWL', week: 15, payoutM: 2.5 },
  { id: 'bowl_gasparilla', name: 'Union Home Mortgage Gasparilla Bowl', sponsor: 'Union Home', venue: 'Raymond James Stadium', city: 'Tampa, FL', tier: 'BOWL', week: 15, payoutM: 2.8 },
  { id: 'bowl_boca', name: 'Boca Raton Bowl', sponsor: 'RoofClaim', venue: 'FAU Stadium', city: 'Boca Raton, FL', tier: 'BOWL', week: 15, payoutM: 2.3 },
  { id: 'bowl_new_orleans', name: 'R+L Carriers New Orleans Bowl', sponsor: 'R+L Carriers', venue: 'Caesars Superdome', city: 'New Orleans, LA', tier: 'BOWL', week: 15, payoutM: 2.4 },
  { id: 'bowl_hawaii', name: 'Hawaiʻi Bowl', sponsor: 'EasyPost', venue: 'Clarence T.C. Ching Complex', city: 'Honolulu, HI', tier: 'BOWL', week: 15, payoutM: 2.2 },
  { id: 'bowl_potato', name: 'Famous Idaho Potato Bowl', sponsor: 'Idaho Potato Comm.', venue: 'Albertsons Stadium', city: 'Boise, ID', tier: 'BOWL', week: 15, payoutM: 2.1 },
  { id: 'bowl_myrtle', name: 'Myrtle Beach Bowl', sponsor: 'Cricket', venue: 'Brooks Stadium', city: 'Conway, SC', tier: 'BOWL', week: 15, payoutM: 2.0 },
  { id: 'bowl_68_ventures', name: '68 Ventures Bowl', sponsor: '68 Ventures', venue: 'Hancock Whitney Stadium', city: 'Mobile, AL', tier: 'BOWL', week: 15, payoutM: 2.0 },
  { id: 'bowl_arizona', name: 'Snoop Dogg Arizona Bowl', sponsor: 'Gin & Juice', venue: 'Arizona Stadium', city: 'Tucson, AZ', tier: 'BOWL', week: 15, payoutM: 2.2 },
  { id: 'bowl_new_mexico', name: 'Isleta New Mexico Bowl', sponsor: 'Isleta Resort', venue: 'University Stadium', city: 'Albuquerque, NM', tier: 'BOWL', week: 15, payoutM: 2.0 },
  { id: 'bowl_camellia', name: 'Salute to Veterans Bowl', sponsor: 'Montgomery Bowls', venue: 'Cramton Bowl', city: 'Montgomery, AL', tier: 'BOWL', week: 15, payoutM: 1.9 },
  { id: 'bowl_birmingham', name: 'Birmingham Bowl', sponsor: 'TicketSmarter', venue: 'Protective Stadium', city: 'Birmingham, AL', tier: 'BOWL', week: 15, payoutM: 2.3 },
  { id: 'bowl_cure', name: 'StaffDNA Cure Bowl', sponsor: 'StaffDNA', venue: 'Camping World Stadium', city: 'Orlando, FL', tier: 'BOWL', week: 15, payoutM: 2.1 },
  { id: 'bowl_frisco', name: 'Scooter’s Coffee Frisco Bowl', sponsor: 'Scooter’s Coffee', venue: 'Toyota Stadium', city: 'Frisco, TX', tier: 'BOWL', week: 15, payoutM: 2.2 },
  { id: 'bowl_la', name: 'LA Bowl Hosted by Gronk', sponsor: 'Art of Sport', venue: 'SoFi Stadium', city: 'Inglewood, CA', tier: 'BOWL', week: 15, payoutM: 3.1 },
  { id: 'bowl_rate', name: 'Rate Bowl', sponsor: 'Rate.com', venue: 'Chase Field', city: 'Phoenix, AZ', tier: 'BOWL', week: 15, payoutM: 3.0 },
  { id: 'bowl_detroit', name: 'GameAbove Sports Bowl', sponsor: 'GameAbove', venue: 'Ford Field', city: 'Detroit, MI', tier: 'BOWL', week: 15, payoutM: 2.4 },
];

export const NIL_SPONSOR_POOL: { name: string; tier: 'LOCAL' | 'REGIONAL' | 'NATIONAL' | 'COLLECTIVE'; baseM: number }[] = [
  { name: 'Campus Legacy Collective', tier: 'COLLECTIVE', baseM: 0.45 },
  { name: 'Varsity Auto Group', tier: 'LOCAL', baseM: 0.25 },
  { name: 'Blue Ribbon Grill & Smokehouse', tier: 'LOCAL', baseM: 0.18 },
  { name: 'Apex Athletic Gear Regional', tier: 'REGIONAL', baseM: 0.65 },
  { name: 'Sunbelt Energy & Hydration', tier: 'REGIONAL', baseM: 0.85 },
  { name: 'Gridiron Nation Footwear', tier: 'NATIONAL', baseM: 1.45 },
  { name: 'PrimeTime Wireless Corp', tier: 'NATIONAL', baseM: 1.85 },
  { name: 'All-American Sports Network', tier: 'NATIONAL', baseM: 2.25 },
];

interface RawNcaaSchool {
  id: string;
  city: string; // School Name (e.g. "Ohio State", "Alabama")
  state: string;
  mascot: string; // Team Name (e.g. "Buckeyes", "Crimson Tide")
  abbr: string;
  conf: NcaaConferenceId;
  primary: string;
  secondary: string;
  stadium: string;
  cap: number;
  prestige: number; // 58..98
  hc: string;
  starQB: [string, number, number, CollegeClassYear]; // [name, jersey, ovr, class]
  starRB: [string, number, number, CollegeClassYear];
  starWR: [string, number, number, CollegeClassYear];
  starDef: [string, Position, number, number, CollegeClassYear];
}

// Complete 134 NCAA FBS Programs across all 10 Conferences + FBS Independents
const RAW_NCAA_SCHOOLS: RawNcaaSchool[] = [
  // ==================== SEC (16) ====================
  { id: 'ncaa_uga', city: 'Georgia', state: 'Georgia', mascot: 'Bulldogs', abbr: 'UGA', conf: 'SEC', primary: '#BA0C2F', secondary: '#000000', stadium: 'Sanford Stadium', cap: 93033, prestige: 97, hc: 'Kirby Smart', starQB: ['Gunner Stockton', 14, 90, 'JR'], starRB: ['Nate Frazier', 3, 88, 'SO'], starWR: ['Zachariah Branch', 1, 89, 'JR'], starDef: ['CJ Allen', 'LB', 3, 92, 'JR'] },
  { id: 'ncaa_tex', city: 'Texas', state: 'Texas', mascot: 'Longhorns', abbr: 'TEX', conf: 'SEC', primary: '#BF5700', secondary: '#FFFFFF', stadium: 'DKR-Texas Memorial Stadium', cap: 100119, prestige: 96, hc: 'Steve Sarkisian', starQB: ['Arch Manning', 16, 94, 'JR'], starRB: ['Quintrevion Wisner', 26, 89, 'JR'], starWR: ['Ryan Wingo', 5, 90, 'SO'], starDef: ['Anthony Hill Jr.', 'LB', 0, 93, 'JR'] },
  { id: 'ncaa_bama', city: 'Alabama', state: 'Alabama', mascot: 'Crimson Tide', abbr: 'ALA', conf: 'SEC', primary: '#9E1B32', secondary: '#FFFFFF', stadium: 'Bryant-Denny Stadium', cap: 100077, prestige: 96, hc: 'Kalen DeBoer', starQB: ['Keelon Russell', 12, 88, 'SO'], starRB: ['Jam Miller', 26, 88, 'SR'], starWR: ['Ryan Williams', 2, 94, 'SO'], starDef: ['Bray Hubbard', 'S', 18, 90, 'JR'] },
  { id: 'ncaa_lsu', city: 'LSU', state: 'Louisiana', mascot: 'Tigers', abbr: 'LSU', conf: 'SEC', primary: '#461D7C', secondary: '#FDD023', stadium: 'Tiger Stadium', cap: 102321, prestige: 92, hc: 'Brian Kelly', starQB: ['Garrett Nussmeier', 13, 91, 'SR'], starRB: ['Caden Durham', 29, 88, 'SO'], starWR: ['Aaron Anderson', 1, 88, 'JR'], starDef: ['Harold Perkins Jr.', 'LB', 7, 92, 'SR'] },
  { id: 'ncaa_tenn', city: 'Tennessee', state: 'Tennessee', mascot: 'Volunteers', abbr: 'TENN', conf: 'SEC', primary: '#FF8200', secondary: '#FFFFFF', stadium: 'Neyland Stadium', cap: 101915, prestige: 90, hc: 'Josh Heupel', starQB: ['Joey Aguilar', 4, 87, 'SR'], starRB: ['DeSean Bishop', 18, 86, 'SO'], starWR: ['Mike Matthews', 4, 88, 'SO'], starDef: ['Jermod McCoy', 'CB', 3, 91, 'JR'] },
  { id: 'ncaa_ole', city: 'Ole Miss', state: 'Mississippi', mascot: 'Rebels', abbr: 'MISS', conf: 'SEC', primary: '#CE1126', secondary: '#14213D', stadium: 'Vaught-Hemingway Stadium', cap: 64038, prestige: 88, hc: 'Lane Kiffin', starQB: ['Austin Simmons', 13, 87, 'SO'], starRB: ['Kewan Lacy', 2, 85, 'SO'], starWR: ['Cayden Lee', 19, 86, 'JR'], starDef: ['Suntarine Perkins', 'LB', 4, 89, 'JR'] },
  { id: 'ncaa_tamu', city: 'Texas A&M', state: 'Texas', mascot: 'Aggies', abbr: 'TAMU', conf: 'SEC', primary: '#500000', secondary: '#FFFFFF', stadium: 'Kyle Field', cap: 102733, prestige: 89, hc: 'Mike Elko', starQB: ['Marcel Reed', 10, 88, 'SO'], starRB: ['Le’Veon Moss', 8, 89, 'SR'], starWR: ['KC Concepcion', 7, 89, 'JR'], starDef: ['Taurean York', 'LB', 21, 88, 'JR'] },
  { id: 'ncaa_ou', city: 'Oklahoma', state: 'Oklahoma', mascot: 'Sooners', abbr: 'OU', conf: 'SEC', primary: '#841617', secondary: '#FDF9D8', stadium: 'Gaylord Family Memorial Stadium', cap: 80126, prestige: 90, hc: 'Brent Venables', starQB: ['John Mateer', 10, 89, 'JR'], starRB: ['Jaydn Ott', 1, 88, 'SR'], starWR: ['Deion Burks', 4, 87, 'SR'], starDef: ['R Mason Thomas', 'DL', 32, 90, 'SR'] },
  { id: 'ncaa_fla', city: 'Florida', state: 'Florida', mascot: 'Gators', abbr: 'FLA', conf: 'SEC', primary: '#0021A5', secondary: '#FA4616', stadium: 'Ben Hill Griffin Stadium', cap: 88548, prestige: 87, hc: 'Billy Napier', starQB: ['DJ Lagway', 2, 91, 'SO'], starRB: ['Jadan Baugh', 13, 87, 'SO'], starWR: ['Eugene Wilson III', 3, 88, 'JR'], starDef: ['Caleb Banks', 'DL', 88, 89, 'SR'] },
  { id: 'ncaa_aub', city: 'Auburn', state: 'Alabama', mascot: 'Tigers', abbr: 'AUB', conf: 'SEC', primary: '#0C2340', secondary: '#E87722', stadium: 'Jordan-Hare Stadium', cap: 88043, prestige: 85, hc: 'Hugh Freeze', starQB: ['Jackson Arnold', 11, 86, 'JR'], starRB: ['Damari Alston', 0, 85, 'SR'], starWR: ['Cam Coleman', 8, 91, 'SO'], starDef: ['Keldric Faulk', 'DL', 15, 90, 'JR'] },
  { id: 'ncaa_mizz', city: 'Missouri', state: 'Missouri', mascot: 'Tigers', abbr: 'MIZ', conf: 'SEC', primary: '#F1B82D', secondary: '#000000', stadium: 'Faurot Field', cap: 62621, prestige: 85, hc: 'Eli Drinkwitz', starQB: ['Beau Pribula', 9, 85, 'JR'], starRB: ['Ahmad Hardy', 7, 87, 'SO'], starWR: ['Kevin Coleman Jr.', 3, 86, 'SR'], starDef: ['Zion Young', 'DL', 9, 87, 'SR'] },
  { id: 'ncaa_scar', city: 'South Carolina', state: 'South Carolina', mascot: 'Gamecocks', abbr: 'SC', conf: 'SEC', primary: '#73000A', secondary: '#000000', stadium: 'Williams-Brice Stadium', cap: 77559, prestige: 85, hc: 'Shane Beamer', starQB: ['LaNorris Sellers', 16, 92, 'SO'], starRB: ['Rahsul Faison', 1, 85, 'SR'], starWR: ['Nyck Harbor', 8, 88, 'JR'], starDef: ['Dylan Stewart', 'DL', 6, 93, 'SO'] },
  { id: 'ncaa_uk', city: 'Kentucky', state: 'Kentucky', mascot: 'Wildcats', abbr: 'UK', conf: 'SEC', primary: '#0033A0', secondary: '#FFFFFF', stadium: 'Kroger Field', cap: 61000, prestige: 79, hc: 'Mark Stoops', starQB: ['Zach Calzada', 12, 82, 'SR'], starRB: ['Dante Dowdell', 23, 83, 'JR'], starWR: ['Ja’Mori Maclin', 11, 82, 'SR'], starDef: ['Alex Afari Jr.', 'LB', 3, 84, 'SR'] },
  { id: 'ncaa_ark', city: 'Arkansas', state: 'Arkansas', mascot: 'Razorbacks', abbr: 'ARK', conf: 'SEC', primary: '#9D2235', secondary: '#FFFFFF', stadium: 'Donald W. Reynolds Razorback Stadium', cap: 76212, prestige: 81, hc: 'Sam Pittman', starQB: ['Taylen Green', 10, 86, 'SR'], starRB: ['Braylen Russell', 0, 84, 'SO'], starWR: ['O’Mega Blake', 1, 84, 'SR'], starDef: ['Xavian Sorey Jr.', 'LB', 10, 85, 'SR'] },
  { id: 'ncaa_msst', city: 'Mississippi State', state: 'Mississippi', mascot: 'Bulldogs', abbr: 'MSST', conf: 'SEC', primary: '#660000', secondary: '#CCCCCC', stadium: 'Davis Wade Stadium', cap: 60311, prestige: 77, hc: 'Jeff Lebby', starQB: ['Blake Shapen', 2, 83, 'SR'], starRB: ['Davon Booth', 21, 82, 'SR'], starWR: ['Brenen Thompson', 15, 83, 'SR'], starDef: ['Isaac Smith', 'S', 2, 85, 'JR'] },
  { id: 'ncaa_van', city: 'Vanderbilt', state: 'Tennessee', mascot: 'Commodores', abbr: 'VAN', conf: 'SEC', primary: '#866D4B', secondary: '#000000', stadium: 'FirstBank Stadium', cap: 40350, prestige: 78, hc: 'Clark Lea', starQB: ['Diego Pavia', 2, 87, 'SR'], starRB: ['Sedrick Alexander', 28, 84, 'JR'], starWR: ['Eli Stowers', 9, 88, 'SR'], starDef: ['Randon Fontenette', 'LB', 29, 83, 'JR'] },

  // ==================== BIG TEN (18) ====================
  { id: 'ncaa_osu', city: 'Ohio State', state: 'Ohio', mascot: 'Buckeyes', abbr: 'OSU', conf: 'BIG_TEN', primary: '#BB0000', secondary: '#666666', stadium: 'Ohio Stadium', cap: 102780, prestige: 98, hc: 'Ryan Day', starQB: ['Julian Sayin', 10, 91, 'SO'], starRB: ['James Peoples', 20, 88, 'SO'], starWR: ['Jeremiah Smith', 4, 97, 'SO'], starDef: ['Caleb Downs', 'S', 2, 96, 'JR'] },
  { id: 'ncaa_ore', city: 'Oregon', state: 'Oregon', mascot: 'Ducks', abbr: 'ORE', conf: 'BIG_TEN', primary: '#154733', secondary: '#FEE123', stadium: 'Autzen Stadium', cap: 54000, prestige: 95, hc: 'Dan Lanning', starQB: ['Dante Moore', 5, 90, 'SO'], starRB: ['Makhi Hughes', 0, 89, 'JR'], starWR: ['Evan Stewart', 7, 90, 'SR'], starDef: ['Matayo Uiagalelei', 'DL', 10, 91, 'JR'] },
  { id: 'ncaa_psu', city: 'Penn State', state: 'Pennsylvania', mascot: 'Nittany Lions', abbr: 'PSU', conf: 'BIG_TEN', primary: '#041E42', secondary: '#FFFFFF', stadium: 'Beaver Stadium', cap: 106572, prestige: 94, hc: 'James Franklin', starQB: ['Drew Allar', 15, 92, 'SR'], starRB: ['Nicholas Singleton', 10, 92, 'SR'], starWR: ['Kyron Hudson', 8, 86, 'SR'], starDef: ['Dani Dennis-Sutton', 'DL', 33, 91, 'SR'] },
  { id: 'ncaa_mich', city: 'Michigan', state: 'Michigan', mascot: 'Wolverines', abbr: 'MICH', conf: 'BIG_TEN', primary: '#00274C', secondary: '#FFCB05', stadium: 'Michigan Stadium', cap: 107601, prestige: 93, hc: 'Sherrone Moore', starQB: ['Bryce Underwood', 19, 89, 'FR'], starRB: ['Justice Haynes', 22, 88, 'JR'], starWR: ['Donaven McCulley', 1, 86, 'SR'], starDef: ['Ernest Hausmann', 'LB', 15, 89, 'SR'] },
  { id: 'ncaa_ind', city: 'Indiana', state: 'Indiana', mascot: 'Hoosiers', abbr: 'IU', conf: 'BIG_TEN', primary: '#990000', secondary: '#EEEDEB', stadium: 'Memorial Stadium', cap: 52626, prestige: 87, hc: 'Curt Cignetti', starQB: ['Fernando Mendoza', 15, 91, 'JR'], starRB: ['Roman Hemby', 24, 86, 'SR'], starWR: ['Elijah Sarratt', 13, 89, 'SR'], starDef: ['Aiden Fisher', 'LB', 4, 89, 'SR'] },
  { id: 'ncaa_ill', city: 'Illinois', state: 'Illinois', mascot: 'Fighting Illini', abbr: 'ILL', conf: 'BIG_TEN', primary: '#E84A27', secondary: '#13294B', stadium: 'Memorial Stadium', cap: 60670, prestige: 84, hc: 'Bret Bielema', starQB: ['Luke Altmyer', 9, 87, 'SR'], starRB: ['Aidan Laughery', 21, 84, 'JR'], starWR: ['Justin Bowick', 11, 83, 'JR'], starDef: ['Gabe Jacas', 'LB', 17, 89, 'SR'] },
  { id: 'ncaa_iowa', city: 'Iowa', state: 'Iowa', mascot: 'Hawkeyes', abbr: 'IOWA', conf: 'BIG_TEN', primary: '#000000', secondary: '#FFCD00', stadium: 'Kinnick Stadium', cap: 69250, prestige: 85, hc: 'Kirk Ferentz', starQB: ['Mark Gronowski', 11, 85, 'SR'], starRB: ['Kamari Moulton', 28, 84, 'SO'], starWR: ['Seth Anderson', 6, 82, 'JR'], starDef: ['Aaron Graves', 'DL', 95, 87, 'SR'] },
  { id: 'ncaa_usc', city: 'USC', state: 'California', mascot: 'Trojans', abbr: 'USC', conf: 'BIG_TEN', primary: '#990000', secondary: '#FFC72C', stadium: 'Los Angeles Memorial Coliseum', cap: 77500, prestige: 89, hc: 'Lincoln Riley', starQB: ['Jayden Maiava', 14, 87, 'JR'], starRB: ['Waymond Jordan', 2, 85, 'JR'], starWR: ['Makai Lemon', 24, 91, 'JR'], starDef: ['Kamari Ramsey', 'S', 7, 89, 'JR'] },
  { id: 'ncaa_wash', city: 'Washington', state: 'Washington', mascot: 'Huskies', abbr: 'WASH', conf: 'BIG_TEN', primary: '#4B2E83', secondary: '#B7A57A', stadium: 'Husky Stadium', cap: 70083, prestige: 85, hc: 'Jedd Fisch', starQB: ['Demond Williams Jr.', 2, 87, 'SO'], starRB: ['Jonah Coleman', 1, 89, 'SR'], starWR: ['Denzel Boston', 12, 89, 'JR'], starDef: ['Tacario Davis', 'CB', 23, 88, 'SR'] },
  { id: 'ncaa_neb', city: 'Nebraska', state: 'Nebraska', mascot: 'Cornhuskers', abbr: 'NEB', conf: 'BIG_TEN', primary: '#E41C38', secondary: '#FDF2D9', stadium: 'Memorial Stadium', cap: 85458, prestige: 84, hc: 'Matt Rhule', starQB: ['Dylan Raiola', 15, 88, 'SO'], starRB: ['Emmett Johnson', 21, 85, 'JR'], starWR: ['Dane Key', 6, 86, 'SR'], starDef: ['Malcolm Hartzog Jr.', 'CB', 7, 85, 'SR'] },
  { id: 'ncaa_wisc', city: 'Wisconsin', state: 'Wisconsin', mascot: 'Badgers', abbr: 'WIS', conf: 'BIG_TEN', primary: '#C5050C', secondary: '#FFFFFF', stadium: 'Camp Randall Stadium', cap: 76057, prestige: 83, hc: 'Luke Fickell', starQB: ['Billy Edwards Jr.', 9, 83, 'SR'], starRB: ['Darrion Dupree', 13, 84, 'SO'], starWR: ['Vinny Anthony II', 8, 83, 'SR'], starDef: ['Ricardo Hallman', 'CB', 2, 86, 'SR'] },
  { id: 'ncaa_minn', city: 'Minnesota', state: 'Minnesota', mascot: 'Golden Gophers', abbr: 'MINN', conf: 'BIG_TEN', primary: '#7A0019', secondary: '#FFCC33', stadium: 'Huntington Bank Stadium', cap: 50805, prestige: 82, hc: 'P.J. Fleck', starQB: ['Drake Lindsey', 5, 82, 'FR'], starRB: ['Darius Taylor', 1, 89, 'JR'], starWR: ['Lemeke Brockington', 9, 82, 'SR'], starDef: ['Koi Perich', 'S', 3, 90, 'SO'] },
  { id: 'ncaa_msu', city: 'Michigan State', state: 'Michigan', mascot: 'Spartans', abbr: 'MSU', conf: 'BIG_TEN', primary: '#18453B', secondary: '#FFFFFF', stadium: 'Spartan Stadium', cap: 75005, prestige: 80, hc: 'Jonathan Smith', starQB: ['Aidan Chiles', 2, 85, 'JR'], starRB: ['Makhi Frazier', 25, 81, 'SO'], starWR: ['Nick Marsh', 6, 88, 'SO'], starDef: ['Jordan Hall', 'LB', 5, 85, 'JR'] },
  { id: 'ncaa_rut', city: 'Rutgers', state: 'New Jersey', mascot: 'Scarlet Knights', abbr: 'RUT', conf: 'BIG_TEN', primary: '#CC0033', secondary: '#5F6A72', stadium: 'SHI Stadium', cap: 52454, prestige: 79, hc: 'Greg Schiano', starQB: ['Athan Kaliakmanis', 16, 82, 'SR'], starRB: ['Antwan Raymond', 21, 83, 'SO'], starWR: ['Ian Strong', 9, 84, 'JR'], starDef: ['Dariel Djabome', 'LB', 28, 84, 'JR'] },
  { id: 'ncaa_ucla', city: 'UCLA', state: 'California', mascot: 'Bruins', abbr: 'UCLA', conf: 'BIG_TEN', primary: '#2D68C4', secondary: '#F2A900', stadium: 'Rose Bowl Stadium', cap: 89702, prestige: 82, hc: 'DeShaun Foster', starQB: ['Nico Iamaleava', 9, 89, 'JR'], starRB: ['Jaivian Thomas', 25, 83, 'JR'], starWR: ['Kwazi Gilmer', 80, 83, 'SO'], starDef: ['JonJon Vaughns', 'LB', 21, 83, 'SR'] },
  { id: 'ncaa_md', city: 'Maryland', state: 'Maryland', mascot: 'Terrapins', abbr: 'MD', conf: 'BIG_TEN', primary: '#E03A3E', secondary: '#FFD520', stadium: 'SECU Stadium', cap: 51802, prestige: 78, hc: 'Mike Locksley', starQB: ['Malik Washington', 7, 83, 'FR'], starRB: ['Nolan Ray', 24, 81, 'SO'], starWR: ['Shaleak Knotts', 82, 82, 'SR'], starDef: ['Jalen Huskey', 'S', 4, 83, 'SR'] },
  { id: 'ncaa_nw', city: 'Northwestern', state: 'Illinois', mascot: 'Wildcats', abbr: 'NU', conf: 'BIG_TEN', primary: '#4E2A84', secondary: '#FFFFFF', stadium: 'Ryan Field', cap: 35000, prestige: 76, hc: 'David Braun', starQB: ['Preston Stone', 2, 82, 'SR'], starRB: ['Cam Porter', 1, 82, 'SR'], starWR: ['Hayden Eligon II', 88, 80, 'SO'], starDef: ['Mac Uihlein', 'LB', 37, 83, 'SR'] },
  { id: 'ncaa_pur', city: 'Purdue', state: 'Indiana', mascot: 'Boilermakers', abbr: 'PUR', conf: 'BIG_TEN', primary: '#CEB888', secondary: '#000000', stadium: 'Ross-Ade Stadium', cap: 61441, prestige: 75, hc: 'Barry Odom', starQB: ['Ryan Browne', 15, 81, 'SO'], starRB: ['Devin Mockobee', 45, 84, 'SR'], starWR: ['Nitro Tuggle', 1, 82, 'SO'], starDef: ['Mani Powell', 'LB', 14, 82, 'JR'] },

  // ==================== ACC (17) ====================
  { id: 'ncaa_clem', city: 'Clemson', state: 'South Carolina', mascot: 'Tigers', abbr: 'CLEM', conf: 'ACC', primary: '#F56600', secondary: '#522D80', stadium: 'Memorial Stadium', cap: 81500, prestige: 93, hc: 'Dabo Swinney', starQB: ['Cade Klubnik', 2, 92, 'SR'], starRB: ['Adam Randall', 8, 84, 'SR'], starWR: ['Antonio Williams', 0, 90, 'JR'], starDef: ['Peter Woods', 'DL', 11, 93, 'JR'] },
  { id: 'ncaa_mia', city: 'Miami', state: 'Florida', mascot: 'Hurricanes', abbr: 'MIA', conf: 'ACC', primary: '#F47321', secondary: '#005030', stadium: 'Hard Rock Stadium', cap: 65326, prestige: 90, hc: 'Mario Cristobal', starQB: ['Carson Beck', 11, 91, 'SR'], starRB: ['Mark Fletcher Jr.', 4, 87, 'JR'], starWR: ['CJ Daniels', 7, 86, 'SR'], starDef: ['Rueben Bain Jr.', 'DL', 4, 92, 'JR'] },
  { id: 'ncaa_smu', city: 'SMU', state: 'Texas', mascot: 'Mustangs', abbr: 'SMU', conf: 'ACC', primary: '#CC0035', secondary: '#354CA1', stadium: 'Gerald J. Ford Stadium', cap: 32000, prestige: 86, hc: 'Rhett Lashlee', starQB: ['Kevin Jennings', 7, 88, 'JR'], starRB: ['T.J. Harden', 25, 84, 'SR'], starWR: ['Romello Brinson', 1, 84, 'SR'], starDef: ['Isaiah Nwokobia', 'S', 23, 86, 'SR'] },
  { id: 'ncaa_lou', city: 'Louisville', state: 'Kentucky', mascot: 'Cardinals', abbr: 'LOU', conf: 'ACC', primary: '#AD0000', secondary: '#000000', stadium: 'L&N Federal Credit Union Stadium', cap: 60800, prestige: 85, hc: 'Jeff Brohm', starQB: ['Miller Moss', 7, 86, 'SR'], starRB: ['Isaac Brown', 25, 89, 'SO'], starWR: ['Chris Bell', 9, 86, 'SR'], starDef: ['TJ Quinn', 'LB', 34, 85, 'SR'] },
  { id: 'ncaa_fsu', city: 'Florida State', state: 'Florida', mascot: 'Seminoles', abbr: 'FSU', conf: 'ACC', primary: '#782F40', secondary: '#CEB888', stadium: 'Doak Campbell Stadium', cap: 79560, prestige: 86, hc: 'Mike Norvell', starQB: ['Tommy Castellanos', 1, 85, 'SR'], starRB: ['Kam Davis', 3, 84, 'SO'], starWR: ['Duce Robinson', 10, 85, 'JR'], starDef: ['Darrell Jackson Jr.', 'DL', 90, 87, 'SR'] },
  { id: 'ncaa_gt', city: 'Georgia Tech', state: 'Georgia', mascot: 'Yellow Jackets', abbr: 'GT', conf: 'ACC', primary: '#B3A369', secondary: '#003057', stadium: 'Bobby Dodd Stadium', cap: 51913, prestige: 83, hc: 'Brent Key', starQB: ['Haynes King', 10, 87, 'SR'], starRB: ['Jamal Haynes', 11, 87, 'SR'], starWR: ['Eric Rivers', 1, 85, 'SR'], starDef: ['Kyle Efford', 'LB', 44, 85, 'JR'] },
  { id: 'ncaa_duke', city: 'Duke', state: 'North Carolina', mascot: 'Blue Devils', abbr: 'DUKE', conf: 'ACC', primary: '#003087', secondary: '#FFFFFF', stadium: 'Wallace Wade Stadium', cap: 35018, prestige: 81, hc: 'Manny Diaz', starQB: ['Darian Mensah', 10, 86, 'SO'], starRB: ['Peyton Jones', 20, 82, 'JR'], starWR: ['Cooper Barkate', 8, 84, 'SR'], starDef: ['Chandler Rivers', 'CB', 0, 88, 'SR'] },
  { id: 'ncaa_syr', city: 'Syracuse', state: 'New York', mascot: 'Orange', abbr: 'SYR', conf: 'ACC', primary: '#F76900', secondary: '#000E54', stadium: 'JMA Wireless Dome', cap: 49057, prestige: 81, hc: 'Fran Brown', starQB: ['Steve Angeli', 18, 84, 'JR'], starRB: ['Yasin Willis', 23, 83, 'SO'], starWR: ['Darrell Gill Jr.', 5, 84, 'JR'], starDef: ['Duce Chestnut', 'S', 3, 84, 'SR'] },
  { id: 'ncaa_pitt', city: 'Pittsburgh', state: 'Pennsylvania', mascot: 'Panthers', abbr: 'PITT', conf: 'ACC', primary: '#003594', secondary: '#FFB81C', stadium: 'Acrisure Stadium', cap: 68400, prestige: 82, hc: 'Pat Narduzzi', starQB: ['Eli Holstein', 10, 86, 'SO'], starRB: ['Desmond Reid', 0, 88, 'SR'], starWR: ['Kenny Johnson', 2, 84, 'JR'], starDef: ['Kyle Louis', 'LB', 9, 89, 'JR'] },
  { id: 'ncaa_vt', city: 'Virginia Tech', state: 'Virginia', mascot: 'Hokies', abbr: 'VT', conf: 'ACC', primary: '#630031', secondary: '#CF4420', stadium: 'Lane Stadium', cap: 65632, prestige: 81, hc: 'Brent Pry', starQB: ['Kyron Drones', 1, 84, 'SR'], starRB: ['Terion Stewart', 4, 83, 'SR'], starWR: ['Donavon Greene', 11, 83, 'SR'], starDef: ['Keli Lawson', 'LB', 20, 84, 'SR'] },
  { id: 'ncaa_ncst', city: 'NC State', state: 'North Carolina', mascot: 'Wolfpack', abbr: 'NCST', conf: 'ACC', primary: '#CC0000', secondary: '#000000', stadium: 'Carter-Finley Stadium', cap: 56919, prestige: 80, hc: 'Dave Doeren', starQB: ['CJ Bailey', 16, 85, 'SO'], starRB: ['Hollywood Smothers', 20, 84, 'SO'], starWR: ['Wesley Grimes', 8, 82, 'SR'], starDef: ['Sean Brown', 'LB', 0, 85, 'SR'] },
  { id: 'ncaa_unc', city: 'North Carolina', state: 'North Carolina', mascot: 'Tar Heels', abbr: 'UNC', conf: 'ACC', primary: '#7BAFD4', secondary: '#13294B', stadium: 'Kenan Memorial Stadium', cap: 50500, prestige: 82, hc: 'Bill Belichick', starQB: ['Gio Lopez', 7, 84, 'SO'], starRB: ['Davion Gause', 21, 82, 'SO'], starWR: ['Jordan Shipp', 4, 83, 'SO'], starDef: ['Thaddeus Dixon', 'CB', 2, 85, 'SR'] },
  { id: 'ncaa_cal', city: 'California', state: 'California', mascot: 'Golden Bears', abbr: 'CAL', conf: 'ACC', primary: '#003262', secondary: '#FDB515', stadium: 'California Memorial Stadium', cap: 63000, prestige: 78, hc: 'Justin Wilcox', starQB: ['Jaron-Keawe Sagapolutele', 3, 83, 'FR'], starRB: ['Kendrick Raphael', 1, 82, 'JR'], starWR: ['Trond Grizzell', 83, 82, 'SR'], starDef: ['Cade Uluave', 'LB', 0, 85, 'JR'] },
  { id: 'ncaa_stan', city: 'Stanford', state: 'California', mascot: 'Cardinal', abbr: 'STAN', conf: 'ACC', primary: '#8C1515', secondary: '#FFFFFF', stadium: 'Stanford Stadium', cap: 50424, prestige: 75, hc: 'Frank Reich', starQB: ['Ben Gulbranson', 17, 80, 'SR'], starRB: ['Micah Ford', 20, 81, 'SO'], starWR: ['Sam Roush', 86, 82, 'SR'], starDef: ['Collin Wright', 'CB', 6, 82, 'SR'] },
  { id: 'ncaa_bc', city: 'Boston College', state: 'Massachusetts', mascot: 'Eagles', abbr: 'BC', conf: 'ACC', primary: '#98002E', secondary: '#BC9B6A', stadium: 'Alumni Stadium', cap: 44500, prestige: 78, hc: 'Bill O’Brien', starQB: ['Dylan Lonergan', 12, 82, 'SO'], starRB: ['Turbo Richard', 27, 83, 'SO'], starWR: ['Lewis Bond', 11, 85, 'SR'], starDef: ['KP Price', 'S', 29, 83, 'JR'] },
  { id: 'ncaa_uva', city: 'Virginia', state: 'Virginia', mascot: 'Cavaliers', abbr: 'UVA', conf: 'ACC', primary: '#232D4B', secondary: '#F84C1E', stadium: 'Scott Stadium', cap: 61500, prestige: 76, hc: 'Tony Elliott', starQB: ['Chandler Morris', 4, 83, 'SR'], starRB: ['J’Mari Taylor', 3, 82, 'SR'], starWR: ['Trell Harris', 11, 82, 'SR'], starDef: ['Jonas Sanker', 'S', 20, 84, 'SR'] },
  { id: 'ncaa_wake', city: 'Wake Forest', state: 'North Carolina', mascot: 'Demon Deacons', abbr: 'WAKE', conf: 'ACC', primary: '#9E7E38', secondary: '#000000', stadium: 'Allegacy Stadium', cap: 31500, prestige: 74, hc: 'Jake Dickert', starQB: ['Robby Ashford', 6, 80, 'SR'], starRB: ['Demond Claiborne', 1, 86, 'SR'], starWR: ['Carlos Hernandez', 8, 81, 'JR'], starDef: ['Dylan Hazen', 'LB', 40, 82, 'SR'] },

  // ==================== BIG 12 (16) ====================
  { id: 'ncaa_asu', city: 'Arizona State', state: 'Arizona', mascot: 'Sun Devils', abbr: 'ASU', conf: 'BIG_12', primary: '#8C1D40', secondary: '#FFC627', stadium: 'Mountain America Stadium', cap: 53599, prestige: 88, hc: 'Kenny Dillingham', starQB: ['Sam Leavitt', 10, 91, 'SO'], starRB: ['Raleek Brown', 3, 85, 'JR'], starWR: ['Jordyn Tyson', 0, 92, 'JR'], starDef: ['Xavion Alford', 'S', 2, 87, 'SR'] },
  { id: 'ncaa_byu', city: 'BYU', state: 'Utah', mascot: 'Cougars', abbr: 'BYU', conf: 'BIG_12', primary: '#002E5D', secondary: '#FFFFFF', stadium: 'LaVell Edwards Stadium', cap: 62073, prestige: 86, hc: 'Kalani Sitake', starQB: ['Bear Bachmeier', 47, 84, 'FR'], starRB: ['LJ Martin', 4, 87, 'JR'], starWR: ['Chase Roberts', 2, 86, 'SR'], starDef: ['Isaiah Glasker', 'LB', 16, 87, 'JR'] },
  { id: 'ncaa_isu', city: 'Iowa State', state: 'Iowa', mascot: 'Cyclones', abbr: 'ISU', conf: 'BIG_12', primary: '#C8102E', secondary: '#F1BE48', stadium: 'Jack Trice Stadium', cap: 61500, prestige: 86, hc: 'Matt Campbell', starQB: ['Rocco Becht', 3, 88, 'JR'], starRB: ['Abu Sama III', 24, 85, 'JR'], starWR: ['Xavier Townsend', 4, 83, 'JR'], starDef: ['Jeremiah Cooper', 'CB', 4, 86, 'SR'] },
  { id: 'ncaa_col', city: 'Colorado', state: 'Colorado', mascot: 'Buffaloes', abbr: 'COLO', conf: 'BIG_12', primary: '#CFB87C', secondary: '#000000', stadium: 'Folsom Field', cap: 50183, prestige: 85, hc: 'Deion Sanders', starQB: ['Kaidon Salter', 3, 86, 'SR'], starRB: ['Dallan Hayden', 7, 84, 'JR'], starWR: ['Omarion Miller', 4, 85, 'JR'], starDef: ['DJ McKinney', 'CB', 8, 87, 'JR'] },
  { id: 'ncaa_ksu', city: 'Kansas State', state: 'Kansas', mascot: 'Wildcats', abbr: 'KSU', conf: 'BIG_12', primary: '#512888', secondary: '#FFFFFF', stadium: 'Bill Snyder Family Stadium', cap: 50000, prestige: 86, hc: 'Chris Klieman', starQB: ['Avery Johnson', 2, 89, 'JR'], starRB: ['Dylan Edwards', 3, 87, 'JR'], starWR: ['Jayce Brown', 1, 86, 'JR'], starDef: ['Austin Romaine', 'LB', 45, 86, 'JR'] },
  { id: 'ncaa_bay', city: 'Baylor', state: 'Texas', mascot: 'Bears', abbr: 'BAY', conf: 'BIG_12', primary: '#154734', secondary: '#FFB81C', stadium: 'McLane Stadium', cap: 45140, prestige: 83, hc: 'Dave Aranda', starQB: ['Sawyer Robertson', 13, 88, 'SR'], starRB: ['Bryson Washington', 30, 88, 'SO'], starWR: ['Josh Cameron', 34, 86, 'SR'], starDef: ['Jackie Marshall', 'DL', 9, 85, 'SR'] },
  { id: 'ncaa_tcu', city: 'TCU', state: 'Texas', mascot: 'Horned Frogs', abbr: 'TCU', conf: 'BIG_12', primary: '#4D1979', secondary: '#A3A9AC', stadium: 'Amon G. Carter Stadium', cap: 47000, prestige: 83, hc: 'Sonny Dykes', starQB: ['Josh Hoover', 10, 88, 'JR'], starRB: ['Kevorian Barnes', 24, 83, 'SR'], starWR: ['Eric McAlister', 1, 86, 'SR'], starDef: ['Bud Clark', 'S', 21, 87, 'SR'] },
  { id: 'ncaa_ttu', city: 'Texas Tech', state: 'Texas', mascot: 'Red Raiders', abbr: 'TTU', conf: 'BIG_12', primary: '#CC0000', secondary: '#000000', stadium: 'Jones AT&T Stadium', cap: 60229, prestige: 85, hc: 'Joey McGuire', starQB: ['Behren Morton', 2, 87, 'SR'], starRB: ['Quintyn Joyner', 0, 85, 'SO'], starWR: ['Coy Eakin', 8, 84, 'JR'], starDef: ['David Bailey', 'DL', 31, 90, 'SR'] },
  { id: 'ncaa_utah', city: 'Utah', state: 'Utah', mascot: 'Utes', abbr: 'UTAH', conf: 'BIG_12', primary: '#CC0000', secondary: '#FFFFFF', stadium: 'Rice-Eccles Stadium', cap: 51444, prestige: 84, hc: 'Kyle Whittingham', starQB: ['Devon Dampier', 4, 86, 'JR'], starRB: ['Wayshawn Parker', 21, 84, 'SO'], starWR: ['Ryan Davis', 8, 83, 'SR'], starDef: ['Lander Barton', 'LB', 8, 87, 'SR'] },
  { id: 'ncaa_ku', city: 'Kansas', state: 'Kansas', mascot: 'Jayhawks', abbr: 'KU', conf: 'BIG_12', primary: '#0051BA', secondary: '#E8000D', stadium: 'David Booth Kansas Memorial Stadium', cap: 41525, prestige: 80, hc: 'Lance Leipold', starQB: ['Jalon Daniels', 6, 86, 'SR'], starRB: ['Daniel Hishaw Jr.', 20, 84, 'SR'], starWR: ['Emmanuel Henderson Jr.', 3, 83, 'SR'], starDef: ['Dean Miller', 'DL', 45, 83, 'SR'] },
  { id: 'ncaa_wvu', city: 'West Virginia', state: 'West Virginia', mascot: 'Mountaineers', abbr: 'WVU', conf: 'BIG_12', primary: '#002855', secondary: '#EAAA00', stadium: 'Milan Puskar Stadium', cap: 60000, prestige: 79, hc: 'Rich Rodriguez', starQB: ['Nicco Marchiol', 8, 83, 'JR'], starRB: ['Jahiem White', 22, 87, 'JR'], starWR: ['Cam Vaughn', 4, 82, 'SO'], starDef: ['Reid Carrico', 'LB', 15, 82, 'SR'] },
  { id: 'ncaa_cin', city: 'Cincinnati', state: 'Ohio', mascot: 'Bearcats', abbr: 'CIN', conf: 'BIG_12', primary: '#E00122', secondary: '#000000', stadium: 'Nippert Stadium', cap: 38088, prestige: 78, hc: 'Scott Satterfield', starQB: ['Brendan Sorsby', 2, 85, 'JR'], starRB: ['Evan Pryor', 21, 83, 'SR'], starWR: ['Cyrus Allen', 11, 83, 'SR'], starDef: ['Dontay Corleone', 'DL', 2, 90, 'SR'] },
  { id: 'ncaa_ucf', city: 'UCF', state: 'Florida', mascot: 'Knights', abbr: 'UCF', conf: 'BIG_12', primary: '#BA9B37', secondary: '#000000', stadium: 'FBC Mortgage Stadium', cap: 44206, prestige: 79, hc: 'Scott Frost', starQB: ['Tayven Jackson', 10, 82, 'JR'], starRB: ['Myles Montgomery', 22, 83, 'SR'], starWR: ['Duane Thomas Jr.', 2, 82, 'JR'], starDef: ['Malachi Lawrence', 'DL', 51, 86, 'SR'] },
  { id: 'ncaa_hou', city: 'Houston', state: 'Texas', mascot: 'Cougars', abbr: 'HOU', conf: 'BIG_12', primary: '#C8102E', secondary: '#FFFFFF', stadium: 'TDECU Stadium', cap: 40000, prestige: 78, hc: 'Willie Fritz', starQB: ['Conner Weigman', 15, 85, 'JR'], starRB: ['Dean Connors', 21, 83, 'SR'], starWR: ['Stephon Johnson', 1, 82, 'SR'], starDef: ['A.J. Haulcy', 'S', 0, 86, 'SR'] },
  { id: 'ncaa_ari', city: 'Arizona', state: 'Arizona', mascot: 'Wildcats', abbr: 'ARIZ', conf: 'BIG_12', primary: '#CC0033', secondary: '#003366', stadium: 'Arizona Stadium', cap: 50782, prestige: 78, hc: 'Brent Brennan', starQB: ['Noah Fifita', 11, 86, 'JR'], starRB: ['Ismail Mahdi', 21, 85, 'SR'], starWR: ['Chris Hunter', 16, 82, 'JR'], starDef: ['Genesis Smith', 'S', 12, 85, 'JR'] },
  { id: 'ncaa_okst', city: 'Oklahoma State', state: 'Oklahoma', mascot: 'Cowboys', abbr: 'OKST', conf: 'BIG_12', primary: '#FF7300', secondary: '#000000', stadium: 'Boone Pickens Stadium', cap: 52202, prestige: 79, hc: 'Mike Gundy', starQB: ['Hauss Hejny', 1, 81, 'FR'], starRB: ['Trent Howland', 21, 81, 'SR'], starWR: ['Terrill Davis', 8, 82, 'SR'], starDef: ['Bryan McCoy', 'LB', 20, 82, 'SR'] },

  // ==================== AAC (14) ====================
  { id: 'ncaa_army', city: 'Army', state: 'New York', mascot: 'Black Knights', abbr: 'ARMY', conf: 'AAC', primary: '#D4BF91', secondary: '#000000', stadium: 'Michie Stadium', cap: 30000, prestige: 80, hc: 'Jeff Monken', starQB: ['Dewayne Coleman', 10, 81, 'SR'], starRB: ['Kanye Udoh', 6, 84, 'JR'], starWR: ['Casey Reynolds', 87, 79, 'SR'], starDef: ['Andon Thomas', 'LB', 51, 82, 'SR'] },
  { id: 'ncaa_navy', city: 'Navy', state: 'Maryland', mascot: 'Midshipmen', abbr: 'NAVY', conf: 'AAC', primary: '#00205B', secondary: '#C5B783', stadium: 'Navy-Marine Corps Memorial Stadium', cap: 34000, prestige: 80, hc: 'Brian Newberry', starQB: ['Blake Horvath', 11, 85, 'SR'], starRB: ['Eli Heidenreich', 22, 84, 'SR'], starWR: ['Nathan Kent', 82, 79, 'SR'], starDef: ['Landon Robinson', 'DL', 96, 83, 'SR'] },
  { id: 'ncaa_tul', city: 'Tulane', state: 'Louisiana', mascot: 'Green Wave', abbr: 'TULN', conf: 'AAC', primary: '#006747', secondary: '#418FDE', stadium: 'Yulman Stadium', cap: 30000, prestige: 82, hc: 'Jon Sumrall', starQB: ['Jake Retzlaff', 12, 84, 'SR'], starRB: ['Arnold Barnes III', 20, 82, 'JR'], starWR: ['Shazz Preston', 1, 82, 'JR'], starDef: ['Sam Howard', 'LB', 28, 83, 'SR'] },
  { id: 'ncaa_mem', city: 'Memphis', state: 'Tennessee', mascot: 'Tigers', abbr: 'MEM', conf: 'AAC', primary: '#003087', secondary: '#898D8D', stadium: 'Simmons Bank Liberty Stadium', cap: 58325, prestige: 81, hc: 'Ryan Silverfield', starQB: ['Brendon Lewis', 12, 83, 'SR'], starRB: ['Sutton Smith', 2, 82, 'JR'], starWR: ['Cortez Braham Jr.', 11, 82, 'SR'], starDef: ['Chandler Martin', 'LB', 11, 85, 'SR'] },
  { id: 'ncaa_ecu', city: 'East Carolina', state: 'North Carolina', mascot: 'Pirates', abbr: 'ECU', conf: 'AAC', primary: '#592A8A', secondary: '#FDC82F', stadium: 'Dowdy-Ficklen Stadium', cap: 50000, prestige: 75, hc: 'Blake Harrell', starQB: ['Katin Houser', 4, 82, 'JR'], starRB: ['Marlon Gunn Jr.', 21, 80, 'SR'], starWR: ['Anthony Smith', 17, 81, 'SR'], starDef: ['Zakye Barker', 'LB', 10, 81, 'JR'] },
  { id: 'ncaa_usf', city: 'South Florida', state: 'Florida', mascot: 'Bulls', abbr: 'USF', conf: 'AAC', primary: '#006747', secondary: '#CFC493', stadium: 'Raymond James Stadium', cap: 65857, prestige: 78, hc: 'Alex Golesh', starQB: ['Byrum Brown', 17, 86, 'JR'], starRB: ['Cartevious Norton', 5, 81, 'SR'], starWR: ['Chas Nimrod', 15, 81, 'JR'], starDef: ['Mac Harris', 'LB', 24, 83, 'SR'] },
  { id: 'ncaa_utsa', city: 'UTSA', state: 'Texas', mascot: 'Roadrunners', abbr: 'UTSA', conf: 'AAC', primary: '#F15A22', secondary: '#0C2340', stadium: 'Alamodome', cap: 36582, prestige: 77, hc: 'Jeff Traylor', starQB: ['Owen McCown', 16, 84, 'JR'], starRB: ['Robert Henry Jr.', 5, 83, 'SR'], starWR: ['Devin McCuin', 4, 82, 'JR'], starDef: ['Jimmori Robinson', 'LB', 8, 84, 'SR'] },
  { id: 'ncaa_unt', city: 'North Texas', state: 'Texas', mascot: 'Mean Green', abbr: 'UNT', conf: 'AAC', primary: '#00853E', secondary: '#FFFFFF', stadium: 'DATCU Stadium', cap: 30850, prestige: 75, hc: 'Eric Morris', starQB: ['Drew Mestemaker', 17, 82, 'FR'], starRB: ['Makenzie McGill II', 23, 81, 'SO'], starWR: ['Wyatt Young', 88, 82, 'SO'], starDef: ['Ethan Wesloski', 'LB', 32, 80, 'JR'] },
  { id: 'ncaa_rice', city: 'Rice', state: 'Texas', mascot: 'Owls', abbr: 'RICE', conf: 'AAC', primary: '#00205B', secondary: '#C1C6C8', stadium: 'Rice Stadium', cap: 47000, prestige: 70, hc: 'Scott Abell', starQB: ['Chase Jenkins', 10, 77, 'SO'], starRB: ['Quinton Jackson', 1, 79, 'JR'], starWR: ['Drayden Dickmann', 84, 78, 'SO'], starDef: ['Ty Morris', 'LB', 41, 79, 'JR'] },
  { id: 'ncaa_tem', city: 'Temple', state: 'Pennsylvania', mascot: 'Owls', abbr: 'TEM', conf: 'AAC', primary: '#9D2235', secondary: '#FFFFFF', stadium: 'Lincoln Financial Field', cap: 67594, prestige: 69, hc: 'K.C. Keeler', starQB: ['Evan Simon', 11, 78, 'SR'], starRB: ['Jay Ducker', 22, 79, 'SR'], starWR: ['Kajiya Hollawayne', 15, 78, 'SR'], starDef: ['Tyquan King', 'LB', 0, 80, 'SR'] },
  { id: 'ncaa_tuls', city: 'Tulsa', state: 'Oklahoma', mascot: 'Golden Hurricane', abbr: 'TLSA', conf: 'AAC', primary: '#002D72', secondary: '#C8102E', stadium: 'H.A. Chapman Stadium', cap: 30000, prestige: 70, hc: 'Tre Lamb', starQB: ['Kirk Francis', 11, 78, 'SO'], starRB: ['Dominic Richardson', 21, 79, 'SR'], starWR: ['Zion Steptoe', 7, 78, 'JR'], starDef: ['Gavin Potter', 'LB', 19, 79, 'SR'] },
  { id: 'ncaa_uab', city: 'UAB', state: 'Alabama', mascot: 'Blazers', abbr: 'UAB', conf: 'AAC', primary: '#1E6B52', secondary: '#F4C300', stadium: 'Protective Stadium', cap: 47100, prestige: 71, hc: 'Trent Dilfer', starQB: ['Jalen Kitna', 17, 78, 'JR'], starRB: ['Isaiah Jacobs', 24, 78, 'SR'], starWR: ['Iverson Hooks', 19, 79, 'JR'], starDef: ['Sirad Bryant', 'S', 1, 79, 'SR'] },
  { id: 'ncaa_char', city: 'Charlotte', state: 'North Carolina', mascot: '49ers', abbr: 'CLT', conf: 'AAC', primary: '#005035', secondary: '#B3A369', stadium: 'Jerry Richardson Stadium', cap: 15314, prestige: 69, hc: 'Tim Albin', starQB: ['Conner Harrell', 15, 78, 'JR'], starRB: ['Cartevious Norton', 2, 78, 'JR'], starWR: ['Javen Nicholas', 10, 78, 'JR'], starDef: ['Reid Williford', 'LB', 40, 79, 'SR'] },
  { id: 'ncaa_fau', city: 'Florida Atlantic', state: 'Florida', mascot: 'Owls', abbr: 'FAU', conf: 'AAC', primary: '#003366', secondary: '#CC0000', stadium: 'FAU Stadium', cap: 29571, prestige: 71, hc: 'Zach Kittley', starQB: ['Caden Veltkamp', 10, 81, 'JR'], starRB: ['Gemari Sands', 26, 78, 'JR'], starWR: ['Easton Messer', 83, 80, 'JR'], starDef: ['Jackson Ambush', 'LB', 43, 80, 'SR'] },

  // ==================== MOUNTAIN WEST (12) ====================
  { id: 'ncaa_bsu', city: 'Boise State', state: 'Idaho', mascot: 'Broncos', abbr: 'BOIS', conf: 'MWC', primary: '#0033A0', secondary: '#D64309', stadium: 'Albertsons Stadium', cap: 36387, prestige: 86, hc: 'Spencer Danielson', starQB: ['Maddux Madsen', 4, 85, 'JR'], starRB: ['Sire Gaines', 26, 85, 'FR'], starWR: ['Latrell Caples', 3, 83, 'SR'], starDef: ['A’Marion McCoy', 'CB', 6, 85, 'SR'] },
  { id: 'ncaa_unlv', city: 'UNLV', state: 'Nevada', mascot: 'Rebels', abbr: 'UNLV', conf: 'MWC', primary: '#CF0A2C', secondary: '#CAC8C8', stadium: 'Allegiant Stadium', cap: 65000, prestige: 82, hc: 'Dan Mullen', starQB: ['Anthony Colandrea', 10, 83, 'JR'], starRB: ['Jai’Den Thomas', 9, 85, 'JR'], starWR: ['Jaden Bradley', 2, 82, 'SR'], starDef: ['Marsel McDuffie', 'LB', 10, 83, 'SR'] },
  { id: 'ncaa_csu', city: 'Colorado State', state: 'Colorado', mascot: 'Rams', abbr: 'CSU', conf: 'MWC', primary: '#1E4D2B', secondary: '#C8C372', stadium: 'Canvas Stadium', cap: 41000, prestige: 76, hc: 'Jay Norvell', starQB: ['Brayden Fowler-Nicolosi', 16, 82, 'JR'], starRB: ['Justin Marshall', 25, 81, 'SO'], starWR: ['Armani Winfield', 4, 81, 'JR'], starDef: ['Buom Jock', 'LB', 30, 82, 'JR'] },
  { id: 'ncaa_fres', city: 'Fresno State', state: 'California', mascot: 'Bulldogs', abbr: 'FRES', conf: 'MWC', primary: '#DB0032', secondary: '#13284C', stadium: 'Valley Children’s Stadium', cap: 40727, prestige: 78, hc: 'Matt Entz', starQB: ['E.J. Warner', 13, 81, 'SR'], starRB: ['Bryson Donelson', 2, 80, 'SO'], starWR: ['Josiah Freeman', 11, 80, 'SR'], starDef: ['Tuasivi Nomura', 'LB', 9, 82, 'SR'] },
  { id: 'ncaa_sdsu', city: 'San Diego State', state: 'California', mascot: 'Aztecs', abbr: 'SDSU', conf: 'MWC', primary: '#A6192E', secondary: '#000000', stadium: 'Snapdragon Stadium', cap: 35000, prestige: 75, hc: 'Sean Lewis', starQB: ['Jayden Denegal', 5, 80, 'JR'], starRB: ['Lucky Sutton', 7, 81, 'JR'], starWR: ['Jordan Napier', 19, 81, 'SO'], starDef: ['Trey White', 'DL', 47, 86, 'JR'] },
  { id: 'ncaa_sjsu', city: 'San Jose State', state: 'California', mascot: 'Spartans', abbr: 'SJSU', conf: 'MWC', primary: '#0055A2', secondary: '#E5A823', stadium: 'CEFCU Stadium', cap: 21520, prestige: 75, hc: 'Ken Niumatalolo', starQB: ['Walker Eget', 5, 82, 'SR'], starRB: ['Floyd Chalk IV', 32, 80, 'SR'], starWR: ['Danny Scudero', 11, 82, 'SO'], starDef: ['Jordan Pollard', 'LB', 10, 83, 'SR'] },
  { id: 'ncaa_afa', city: 'Air Force', state: 'Colorado', mascot: 'Falcons', abbr: 'AFA', conf: 'MWC', primary: '#003087', secondary: '#8A8D8F', stadium: 'Falcon Stadium', cap: 46692, prestige: 75, hc: 'Troy Calhoun', starQB: ['Quentin Hayes', 12, 79, 'JR'], starRB: ['Dylan Carson', 28, 80, 'JR'], starWR: ['Cade Harris', 21, 79, 'SR'], starDef: ['Payton Zdroik', 'DL', 96, 81, 'SR'] },
  { id: 'ncaa_haw', city: 'Hawaii', state: 'Hawaii', mascot: 'Rainbow Warriors', abbr: 'HAW', conf: 'MWC', primary: '#024731', secondary: '#FFFFFF', stadium: 'Clarence T.C. Ching Complex', cap: 15194, prestige: 72, hc: 'Timmy Chang', starQB: ['Micah Alejado', 13, 81, 'FR'], starRB: ['Landon Sims', 30, 78, 'SR'], starWR: ['Pofele Ashlock', 5, 82, 'JR'], starDef: ['Jamih Otis', 'LB', 16, 80, 'JR'] },
  { id: 'ncaa_nev', city: 'Nevada', state: 'Nevada', mascot: 'Wolf Pack', abbr: 'NEV', conf: 'MWC', primary: '#003366', secondary: '#807F84', stadium: 'Mackay Stadium', cap: 27000, prestige: 69, hc: 'Jeff Choate', starQB: ['Chubba Purdy', 12, 78, 'SR'], starRB: ['Sean Dollars', 5, 78, 'SR'], starWR: ['Marcus Bellon', 18, 78, 'SR'], starDef: ['Tongiaki Mateialona', 'LB', 36, 79, 'SR'] },
  { id: 'ncaa_unm', city: 'New Mexico', state: 'New Mexico', mascot: 'Lobos', abbr: 'UNM', conf: 'MWC', primary: '#BA0C2F', secondary: '#63666A', stadium: 'University Stadium', cap: 39224, prestige: 71, hc: 'Jason Eck', starQB: ['Jack Layne', 14, 79, 'JR'], starRB: ['Scottre Humphrey', 22, 80, 'JR'], starWR: ['Keagan Johnson', 1, 79, 'SR'], starDef: ['Dimitri Johnson', 'LB', 30, 79, 'SR'] },
  { id: 'ncaa_usu', city: 'Utah State', state: 'Utah', mascot: 'Aggies', abbr: 'USU', conf: 'MWC', primary: '#0F2439', secondary: '#8A8D8F', stadium: 'Maverik Stadium', cap: 25513, prestige: 71, hc: 'Bronco Mendenhall', starQB: ['Bryson Barnes', 16, 80, 'SR'], starRB: ['Miles Davis', 26, 78, 'SR'], starWR: ['Braden Pegan', 82, 78, 'JR'], starDef: ['John Miller', 'LB', 45, 80, 'SR'] },
  { id: 'ncaa_wyo', city: 'Wyoming', state: 'Wyoming', mascot: 'Cowboys', abbr: 'WYO', conf: 'MWC', primary: '#492F24', secondary: '#FFC425', stadium: 'War Memorial Stadium', cap: 29181, prestige: 72, hc: 'Jay Sawvel', starQB: ['Kaden Anderson', 12, 79, 'SO'], starRB: ['Sam Scott', 22, 80, 'SR'], starWR: ['Chris Durr Jr.', 4, 80, 'SO'], starDef: ['Shae Suiaunoa', 'LB', 43, 81, 'SR'] },

  // ==================== SUN BELT (14) ====================
  { id: 'ncaa_jmu', city: 'James Madison', state: 'Virginia', mascot: 'Dukes', abbr: 'JMU', conf: 'SUN_BELT', primary: '#450084', secondary: '#CBB677', stadium: 'Bridgeforth Stadium', cap: 24877, prestige: 81, hc: 'Bob Chesney', starQB: ['Alonza Barnett III', 14, 84, 'JR'], starRB: ['George Pettaway', 6, 83, 'JR'], starWR: ['Landon Ellis', 1, 82, 'JR'], starDef: ['Jacob Dobbs', 'LB', 27, 83, 'SR'] },
  { id: 'ncaa_ul', city: 'Louisiana', state: 'Louisiana', mascot: 'Ragin’ Cajuns', abbr: 'UL', conf: 'SUN_BELT', primary: '#CE181E', secondary: '#FFFFFF', stadium: 'Cajun Field', cap: 41426, prestige: 78, hc: 'Michael Desormeaux', starQB: ['Walker Howard', 14, 81, 'JR'], starRB: ['Bill Davis', 20, 82, 'SO'], starWR: ['Robert Williams', 82, 80, 'SR'], starDef: ['K.C. Ossai', 'LB', 45, 82, 'SR'] },
  { id: 'ncaa_mar', city: 'Marshall', state: 'West Virginia', mascot: 'Thundering Herd', abbr: 'MRSH', conf: 'SUN_BELT', primary: '#00B140', secondary: '#FFFFFF', stadium: 'Joan C. Edwards Stadium', cap: 38227, prestige: 78, hc: 'Tony Gibson', starQB: ['Carlos Del Rio-Wilson', 14, 80, 'SR'], starRB: ['Jo’Shon Barbie', 5, 80, 'JR'], starWR: ['Demarcus Lacey', 2, 80, 'SR'], starDef: ['Jaden Yates', 'LB', 30, 82, 'JR'] },
  { id: 'ncaa_app', city: 'Appalachian State', state: 'North Carolina', mascot: 'Mountaineers', abbr: 'APP', conf: 'SUN_BELT', primary: '#000000', secondary: '#FFCC00', stadium: 'Kidd Brewer Stadium', cap: 30000, prestige: 77, hc: 'Dowell Loggains', starQB: ['AJ Swann', 5, 81, 'JR'], starRB: ['Rashod Dubinion', 14, 81, 'SR'], starWR: ['Dalton Stroman', 12, 80, 'SR'], starDef: ['Cahari Haynes', 'LB', 33, 81, 'SO'] },
  { id: 'ncaa_gaso', city: 'Georgia Southern', state: 'Georgia', mascot: 'Eagles', abbr: 'GASO', conf: 'SUN_BELT', primary: '#011E41', secondary: '#A3AAAE', stadium: 'Paulson Stadium', cap: 25000, prestige: 75, hc: 'Clay Helton', starQB: ['JC French', 12, 82, 'JR'], starRB: ['OJ Arnold', 22, 81, 'SR'], starWR: ['Dalen Cobb', 1, 82, 'SR'], starDef: ['Marques Watson-Trent', 'LB', 1, 84, 'SR'] },
  { id: 'ncaa_ccu', city: 'Coastal Carolina', state: 'South Carolina', mascot: 'Chanticleers', abbr: 'CCU', conf: 'SUN_BELT', primary: '#006F71', secondary: '#A27752', stadium: 'Brooks Stadium', cap: 21000, prestige: 74, hc: 'Tim Beck', starQB: ['MJ Morris', 7, 80, 'JR'], starRB: ['Braydon Bennett', 1, 81, 'SR'], starWR: ['Jameson Tucker', 8, 80, 'SR'], starDef: ['Shane Bruce', 'LB', 34, 81, 'SR'] },
  { id: 'ncaa_txst', city: 'Texas State', state: 'Texas', mascot: 'Bobcats', abbr: 'TXST', conf: 'SUN_BELT', primary: '#501214', secondary: '#8D734A', stadium: 'UFCU Stadium', cap: 30000, prestige: 76, hc: 'G.J. Kinne', starQB: ['Brad Jackson', 7, 81, 'FR'], starRB: ['Lincoln Pare', 22, 82, 'SR'], starWR: ['Beau Sparks', 10, 81, 'JR'], starDef: ['Treylin Payne', 'LB', 33, 81, 'SR'] },
  { id: 'ncaa_arst', city: 'Arkansas State', state: 'Arkansas', mascot: 'Red Wolves', abbr: 'ARST', conf: 'SUN_BELT', primary: '#CC092F', secondary: '#000000', stadium: 'Centennial Bank Stadium', cap: 30406, prestige: 73, hc: 'Butch Jones', starQB: ['Jaylen Raynor', 1, 82, 'JR'], starRB: ['Ja’Quez Cross', 2, 80, 'SR'], starWR: ['Corey Rucker', 7, 83, 'SR'], starDef: ['Justin Parks', 'S', 9, 80, 'SR'] },
  { id: 'ncaa_usa', city: 'South Alabama', state: 'Alabama', mascot: 'Jaguars', abbr: 'USA', conf: 'SUN_BELT', primary: '#00205B', secondary: '#BF0D3E', stadium: 'Hancock Whitney Stadium', cap: 25450, prestige: 74, hc: 'Major Applewhite', starQB: ['Bishop Davenport', 7, 80, 'JR'], starRB: ['Kentrel Bullock', 3, 82, 'SR'], starWR: ['Devin Voisin', 8, 81, 'SR'], starDef: ['Blayne Myrick', 'LB', 27, 81, 'JR'] },
  { id: 'ncaa_troy', city: 'Troy', state: 'Alabama', mascot: 'Trojans', abbr: 'TROY', conf: 'SUN_BELT', primary: '#8A2432', secondary: '#B3B5B8', stadium: 'Veterans Memorial Stadium', cap: 30402, prestige: 73, hc: 'Gerad Parker', starQB: ['Goose Crowder', 9, 79, 'SR'], starRB: ['Tae Meadows', 24, 80, 'JR'], starWR: ['Devonte Ross', 7, 82, 'SR'], starDef: ['Jordan Stringer', 'LB', 44, 81, 'SR'] },
  { id: 'ncaa_odu', city: 'Old Dominion', state: 'Virginia', mascot: 'Monarchs', abbr: 'ODU', conf: 'SUN_BELT', primary: '#003057', secondary: '#7C878E', stadium: 'S.B. Ballard Stadium', cap: 21944, prestige: 72, hc: 'Ricky Rahne', starQB: ['Colton Joseph', 6, 81, 'SO'], starRB: ['Devin Roche', 24, 79, 'SO'], starWR: ['Ja’Cory Thomas', 8, 79, 'SR'], starDef: ['Jason Henderson', 'LB', 42, 85, 'SR'] },
  { id: 'ncaa_gast', city: 'Georgia State', state: 'Georgia', mascot: 'Panthers', abbr: 'GAST', conf: 'SUN_BELT', primary: '#0039A6', secondary: '#FFFFFF', stadium: 'Center Parc Stadium', cap: 24333, prestige: 70, hc: 'Dell McGee', starQB: ['Christian Veilleux', 11, 78, 'SR'], starRB: ['Freddie Brock', 25, 80, 'SR'], starWR: ['Ted Hurst', 16, 82, 'SR'], starDef: ['Kevin Swint', 'LB', 33, 80, 'SR'] },
  { id: 'ncaa_usm', city: 'Southern Miss', state: 'Mississippi', mascot: 'Golden Eagles', abbr: 'USM', conf: 'SUN_BELT', primary: '#000000', secondary: '#FFAB00', stadium: 'M.M. Roberts Stadium', cap: 36000, prestige: 71, hc: 'Charles Huff', starQB: ['Braylon Braxton', 1, 82, 'SR'], starRB: ['Rodrigues Clark', 0, 79, 'SR'], starWR: ['Larry Simmons', 13, 80, 'JR'], starDef: ['Chris Jones', 'LB', 35, 80, 'SO'] },
  { id: 'ncaa_ulm', city: 'UL Monroe', state: 'Louisiana', mascot: 'Warhawks', abbr: 'ULM', conf: 'SUN_BELT', primary: '#840029', secondary: '#FDB913', stadium: 'Malone Stadium', cap: 30427, prestige: 68, hc: 'Bryant Vincent', starQB: ['Aidan Armenta', 10, 78, 'SO'], starRB: ['Ahmad Hardy', 22, 80, 'SO'], starWR: ['Jake Godfrey', 8, 77, 'JR'], starDef: ['Carl Glass Jr.', 'LB', 35, 79, 'SR'] },

  // ==================== MAC (13) ====================
  { id: 'ncaa_ohio', city: 'Ohio', state: 'Ohio', mascot: 'Bobcats', abbr: 'OHIO', conf: 'MAC', primary: '#00694E', secondary: '#CDA077', stadium: 'Peden Stadium', cap: 27000, prestige: 77, hc: 'Brian Smith', starQB: ['Parker Navarro', 13, 84, 'SR'], starRB: ['Sieh Bangura', 5, 82, 'SR'], starWR: ['Chase Hendricks', 7, 81, 'JR'], starDef: ['Shay Taylor', 'LB', 35, 82, 'SR'] },
  { id: 'ncaa_mioh', city: 'Miami (OH)', state: 'Ohio', mascot: 'RedHawks', abbr: 'M-OH', conf: 'MAC', primary: '#B61E2E', secondary: '#FFFFFF', stadium: 'Yager Stadium', cap: 24286, prestige: 76, hc: 'Chuck Martin', starQB: ['Dequan Finn', 1, 82, 'SR'], starRB: ['Jordan Brunson', 0, 79, 'SR'], starWR: ['Kam Perry', 83, 80, 'JR'], starDef: ['Matt Salopek', 'LB', 15, 84, 'SR'] },
  { id: 'ncaa_tol', city: 'Toledo', state: 'Ohio', mascot: 'Rockets', abbr: 'TOL', conf: 'MAC', primary: '#15397F', secondary: '#FFDA00', stadium: 'Glass Bowl', cap: 26038, prestige: 77, hc: 'Jason Candle', starQB: ['Tucker Gleason', 4, 83, 'SR'], starRB: ['Chip Trayanum', 24, 83, 'SR'], starWR: ['Junior Vandeross III', 2, 84, 'SR'], starDef: ['Emmanuel McNeil-Warren', 'S', 7, 85, 'SR'] },
  { id: 'ncaa_buf', city: 'Buffalo', state: 'New York', mascot: 'Bulls', abbr: 'BUFF', conf: 'MAC', primary: '#005BBB', secondary: '#FFFFFF', stadium: 'UB Stadium', cap: 29013, prestige: 74, hc: 'Pete Lembo', starQB: ['Ta’Quan Roberson', 6, 80, 'SR'], starRB: ['Al-Jay Henderson', 5, 82, 'SR'], starWR: ['Victor Snow', 8, 81, 'JR'], starDef: ['Red Murdock', 'LB', 52, 84, 'JR'] },
  { id: 'ncaa_bgsu', city: 'Bowling Green', state: 'Ohio', mascot: 'Falcons', abbr: 'BGSU', conf: 'MAC', primary: '#4F2C1D', secondary: '#FD5000', stadium: 'Doyt Perry Stadium', cap: 24000, prestige: 74, hc: 'Eddie George', starQB: ['Drew Pyne', 10, 80, 'SR'], starRB: ['Jaison Patterson', 28, 79, 'SR'], starWR: ['RJ Garcia II', 88, 79, 'SR'], starDef: ['Joseph Sipp Jr.', 'LB', 0, 81, 'SR'] },
  { id: 'ncaa_niu', city: 'Northern Illinois', state: 'Illinois', mascot: 'Huskies', abbr: 'NIU', conf: 'MAC', primary: '#BA0C2F', secondary: '#000000', stadium: 'Huskie Stadium', cap: 23595, prestige: 74, hc: 'Thomas Hammock', starQB: ['Josh Holst', 15, 79, 'SO'], starRB: ['Telly Johnson Jr.', 21, 80, 'SO'], starWR: ['Dane Pardridge', 19, 79, 'JR'], starDef: ['Roy Williams', 'DL', 8, 81, 'SR'] },
  { id: 'ncaa_wmu', city: 'Western Michigan', state: 'Michigan', mascot: 'Broncos', abbr: 'WMU', conf: 'MAC', primary: '#6C4023', secondary: '#B5A167', stadium: 'Waldo Stadium', cap: 30200, prestige: 72, hc: 'Lance Taylor', starQB: ['Broc Lowry', 12, 78, 'SO'], starRB: ['Jalen Buckley', 3, 82, 'JR'], starWR: ['Kenneth Womack', 80, 79, 'SR'], starDef: ['Donald Willis', 'LB', 18, 80, 'SR'] },
  { id: 'ncaa_emu', city: 'Eastern Michigan', state: 'Michigan', mascot: 'Eagles', abbr: 'EMU', conf: 'MAC', primary: '#006633', secondary: '#FFFFFF', stadium: 'Rynearson Stadium', cap: 30200, prestige: 71, hc: 'Chris Creighton', starQB: ['Noah Kim', 12, 79, 'SR'], starRB: ['Dontae McMillan', 22, 80, 'SR'], starWR: ['Terry Lockett Jr.', 2, 79, 'SR'], starDef: ['James Djonkam', 'LB', 44, 80, 'SR'] },
  { id: 'ncaa_cmu', city: 'Central Michigan', state: 'Michigan', mascot: 'Chippewas', abbr: 'CMU', conf: 'MAC', primary: '#6A0032', secondary: '#FFC82E', stadium: 'Kelly/Shorts Stadium', cap: 30255, prestige: 70, hc: 'Matt Drinkall', starQB: ['Joe Labas', 12, 78, 'SR'], starRB: ['Nahree Biggins', 26, 78, 'SR'], starWR: ['Jesse Prewitt III', 80, 78, 'SR'], starDef: ['Jordan Kwiatkowski', 'LB', 40, 81, 'SR'] },
  { id: 'ncaa_ball', city: 'Ball State', state: 'Indiana', mascot: 'Cardinals', abbr: 'BALL', conf: 'MAC', primary: '#BA0C2F', secondary: '#FFFFFF', stadium: 'Scheumann Stadium', cap: 22500, prestige: 68, hc: 'Mike Uremovich', starQB: ['Kiael Kelly', 4, 77, 'SR'], starRB: ['TJ Horton', 21, 77, 'SO'], starWR: ['Qian Magwood', 1, 78, 'SR'], starDef: ['Joey Stemler', 'LB', 45, 79, 'SR'] },
  { id: 'ncaa_akr', city: 'Akron', state: 'Ohio', mascot: 'Zips', abbr: 'AKR', conf: 'MAC', primary: '#041E42', secondary: '#A89968', stadium: 'InfoCision Stadium', cap: 30000, prestige: 67, hc: 'Joe Moorhead', starQB: ['Ben Finley', 10, 78, 'SR'], starRB: ['Jordan Gant', 21, 77, 'JR'], starWR: ['Marcel Williams', 14, 77, 'JR'], starDef: ['Bryan McCoy', 'LB', 40, 80, 'SR'] },
  { id: 'ncaa_kent', city: 'Kent State', state: 'Ohio', mascot: 'Golden Flashes', abbr: 'KENT', conf: 'MAC', primary: '#002664', secondary: '#EAAB00', stadium: 'Dix Stadium', cap: 25319, prestige: 64, hc: 'Mark Carney', starQB: ['Devin Kargman', 15, 75, 'JR'], starRB: ['Gavin Garcia', 22, 76, 'JR'], starWR: ['Cade Wolford', 18, 76, 'SO'], starDef: ['Oliver Billotte', 'DL', 91, 77, 'SR'] },
  { id: 'ncaa_umass', city: 'UMass', state: 'Massachusetts', mascot: 'Minutemen', abbr: 'UMASS', conf: 'MAC', primary: '#971B2F', secondary: '#FFFFFF', stadium: 'McGuirk Alumni Stadium', cap: 17000, prestige: 65, hc: 'Joe Harasymiak', starQB: ['Brandon Rose', 18, 76, 'JR'], starRB: ['Rocko Griffin', 23, 77, 'SR'], starWR: ['Jacquon Gibson', 0, 77, 'JR'], starDef: ['Derrieon Craig', 'LB', 10, 77, 'SR'] },

  // ==================== CUSA (10) ====================
  { id: 'ncaa_lib', city: 'Liberty', state: 'Virginia', mascot: 'Flames', abbr: 'LIB', conf: 'CUSA', primary: '#002D62', secondary: '#C41230', stadium: 'Williams Stadium', cap: 25000, prestige: 79, hc: 'Jamey Chadwell', starQB: ['Ethan Vasko', 15, 82, 'JR'], starRB: ['Vaughn Blue', 2, 81, 'SO'], starWR: ['Donte Lee Jr.', 8, 80, 'JR'], starDef: ['Brylan Green', 'S', 16, 83, 'SR'] },
  { id: 'ncaa_jsu', city: 'Jacksonville State', state: 'Alabama', mascot: 'Gamecocks', abbr: 'JVST', conf: 'CUSA', primary: '#CC0000', secondary: '#FFFFFF', stadium: 'AmFirst Stadium', cap: 24000, prestige: 76, hc: 'Charles Kelly', starQB: ['Gavin Wimsatt', 2, 79, 'SR'], starRB: ['Cam Cook', 4, 81, 'JR'], starWR: ['Brock Rechsteiner', 17, 79, 'SR'], starDef: ['Laloria Hodges', 'LB', 41, 80, 'SR'] },
  { id: 'ncaa_wku', city: 'Western Kentucky', state: 'Kentucky', mascot: 'Hilltoppers', abbr: 'WKU', conf: 'CUSA', primary: '#C60C30', secondary: '#FFFFFF', stadium: 'Houchens-Smith Stadium', cap: 22113, prestige: 76, hc: 'Tyson Helton', starQB: ['Maverick McIvor', 12, 82, 'SR'], starRB: ['La’Vell Wright', 23, 79, 'SR'], starWR: ['K.D. Hutchinson', 15, 81, 'JR'], starDef: ['Anthony Brackenridge', 'LB', 14, 80, 'SR'] },
  { id: 'ncaa_shsu', city: 'Sam Houston', state: 'Texas', mascot: 'Bearkats', abbr: 'SHSU', conf: 'CUSA', primary: '#F78F1E', secondary: '#FFFFFF', stadium: 'Bowers Stadium', cap: 14000, prestige: 74, hc: 'Phil Longo', starQB: ['Hunter Watson', 10, 81, 'SR'], starRB: ['Alton McCaskill', 22, 80, 'SR'], starWR: ['Qua’Vez Humphreys', 8, 79, 'SR'], starDef: ['Caleb Weaver', 'S', 4, 81, 'SR'] },
  { id: 'ncaa_lt', city: 'Louisiana Tech', state: 'Louisiana', mascot: 'Bulldogs', abbr: 'LT', conf: 'CUSA', primary: '#002F8B', secondary: '#E31B23', stadium: 'Joe Aillet Stadium', cap: 28562, prestige: 71, hc: 'Sonny Cumbie', starQB: ['Evan Bullock', 12, 78, 'SO'], starRB: ['Omiri Wiggins', 21, 78, 'JR'], starWR: ['Eli Finley', 84, 79, 'JR'], starDef: ['Kolbe Fields', 'LB', 21, 80, 'SR'] },
  { id: 'ncaa_mtsu', city: 'Middle Tennessee', state: 'Tennessee', mascot: 'Blue Raiders', abbr: 'MTSU', conf: 'CUSA', primary: '#0066CC', secondary: '#FFFFFF', stadium: 'Floyd Stadium', cap: 30788, prestige: 69, hc: 'Derek Mason', starQB: ['Nicholas Vattiato', 11, 80, 'SR'], starRB: ['Jekail Middlebrook', 22, 78, 'SO'], starWR: ['Holden Willis', 83, 81, 'SR'], starDef: ['Parker Hughes', 'LB', 49, 79, 'SR'] },
  { id: 'ncaa_nmsu', city: 'New Mexico State', state: 'New Mexico', mascot: 'Aggies', abbr: 'NMSU', conf: 'CUSA', primary: '#861F41', secondary: '#FFFFFF', stadium: 'Aggie Memorial Stadium', cap: 28853, prestige: 68, hc: 'Tony Sanchez', starQB: ['Logan Fife', 10, 77, 'SR'], starRB: ['Kadarius Calloway', 1, 78, 'SR'], starWR: ['Donovan Faupel', 84, 77, 'JR'], starDef: ['Tyler Martinez', 'LB', 44, 79, 'SR'] },
  { id: 'ncaa_utep', city: 'UTEP', state: 'Texas', mascot: 'Miners', abbr: 'UTEP', conf: 'CUSA', primary: '#FF8200', secondary: '#041E42', stadium: 'Sun Bowl Stadium', cap: 45971, prestige: 67, hc: 'Scotty Walden', starQB: ['Malachi Nelson', 11, 79, 'SO'], starRB: ['Ashten Emory', 22, 77, 'SO'], starWR: ['Kenny Odom', 1, 80, 'JR'], starDef: ['Nate Dyman', 'LB', 41, 78, 'SR'] },
  { id: 'ncaa_fiu', city: 'FIU', state: 'Florida', mascot: 'Panthers', abbr: 'FIU', conf: 'CUSA', primary: '#081E3F', secondary: '#B6862C', stadium: 'Pitbull Stadium', cap: 20000, prestige: 68, hc: 'Willie Simmons', starQB: ['Keyone Jenkins', 1, 80, 'JR'], starRB: ['Kejon Owens', 21, 79, 'SR'], starWR: ['Eric Rivers', 15, 79, 'SR'], starDef: ['Travion Barnes', 'LB', 4, 80, 'SR'] },
  { id: 'ncaa_kenn', city: 'Kennesaw State', state: 'Georgia', mascot: 'Owls', abbr: 'KENN', conf: 'CUSA', primary: '#FDBB30', secondary: '#0B1315', stadium: 'Fifth Third Stadium', cap: 10200, prestige: 66, hc: 'Jerry Mack', starQB: ['Dexter Williams II', 4, 77, 'SR'], starRB: ['Coleman Bennett', 28, 77, 'SR'], starWR: ['Gabriel Benyard', 1, 78, 'SR'], starDef: ['Donelius Johnson', 'LB', 44, 78, 'SR'] },

  // ==================== PAC-12 (2) ====================
  { id: 'ncaa_orst', city: 'Oregon State', state: 'Oregon', mascot: 'Beavers', abbr: 'ORST', conf: 'PAC_12', primary: '#DC4405', secondary: '#000000', stadium: 'Reser Stadium', cap: 35548, prestige: 78, hc: 'Trent Bray', starQB: ['Maalik Murphy', 15, 84, 'JR'], starRB: ['Anthony Hankerson', 0, 84, 'SR'], starWR: ['Trent Walker', 7, 83, 'SR'], starDef: ['Skyler Thomas', 'S', 17, 82, 'SR'] },
  { id: 'ncaa_wsu', city: 'Washington State', state: 'Washington', mascot: 'Cougars', abbr: 'WSU', conf: 'PAC_12', primary: '#981E32', secondary: '#5E6A71', stadium: 'Martin Stadium', cap: 32952, prestige: 78, hc: 'Jimmy Rogers', starQB: ['Zevi Eckhaus', 4, 82, 'SR'], starRB: ['Angel Johnson', 21, 80, 'SR'], starWR: ['Tony Freeman', 8, 80, 'JR'], starDef: ['Buddha Al-Uqdah', 'LB', 0, 83, 'JR'] },

  // ==================== FBS INDEPENDENTS (2) ====================
  { id: 'ncaa_nd', city: 'Notre Dame', state: 'Indiana', mascot: 'Fighting Irish', abbr: 'ND', conf: 'IND', primary: '#0C2340', secondary: '#C99700', stadium: 'Notre Dame Stadium', cap: 77622, prestige: 96, hc: 'Marcus Freeman', starQB: ['CJ Carr', 13, 89, 'SO'], starRB: ['Jeremiyah Love', 4, 95, 'JR'], starWR: ['Jaden Greathouse', 1, 89, 'JR'], starDef: ['Leonard Moore', 'CB', 15, 93, 'SO'] },
  { id: 'ncaa_conn', city: 'UConn', state: 'Connecticut', mascot: 'Huskies', abbr: 'CONN', conf: 'IND', primary: '#000E2F', secondary: '#FFFFFF', stadium: 'Pratt & Whitney Stadium', cap: 40000, prestige: 74, hc: 'Jim Mora', starQB: ['Joe Fagnano', 2, 81, 'SR'], starRB: ['Cam Edwards', 0, 82, 'JR'], starWR: ['Skyler Bell', 1, 84, 'SR'], starDef: ['Pryce Yates', 'DL', 96, 82, 'SR'] },
];

const FIRST_NAMES = [
  'Marcus', 'Jalen', 'Devon', 'Caleb', 'Trey', 'Jordan', 'Malik', 'Xavier', 'Noah', 'Elijah',
  'Cam', 'Darius', 'Isaiah', 'Brandon', 'Grant', 'Kobe', 'Tyler', 'Dylan', 'Carter', 'Hunter',
  'Tanner', 'Gavin', 'Colton', 'Bryce', 'Andre', 'Terrance', 'Kyler', 'Myles', 'Jayden', 'Devin',
];
const LAST_NAMES = [
  'Williams', 'Jackson', 'Harris', 'Thomas', 'Robinson', 'Carter', 'Mitchell', 'Brooks', 'Lewis',
  'Walker', 'Allen', 'Scott', 'Green', 'Adams', 'Baker', 'Nelson', 'Hill', 'Campbell', 'Morgan',
  'Cooper', 'Reed', 'Bailey', 'Bell', 'Howard', 'Ward', 'Peterson', 'Jenkins', 'Perry', 'Coleman',
];

function emptyCollegeStats(): PlayerSeasonStats {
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

function classToAge(cls: CollegeClassYear): number {
  if (cls === 'FR') return 18 + (Math.random() < 0.4 ? 1 : 0);
  if (cls === 'SO') return 19 + (Math.random() < 0.4 ? 1 : 0);
  if (cls === 'JR') return 20 + (Math.random() < 0.4 ? 1 : 0);
  return 21 + (Math.random() < 0.4 ? 1 : 0);
}

function classToEligibility(cls: CollegeClassYear): number {
  return cls === 'FR' ? 4 : cls === 'SO' ? 3 : cls === 'JR' ? 2 : 1;
}

function buildCollegePlayer(
  teamId: string,
  idx: number,
  seed: number,
  spec: {
    name: string;
    position: Position;
    jersey: number;
    ovr: number;
    classYear: CollegeClassYear;
    nilBonus?: number;
  }
): Player {
  const spdBase =
    spec.position === 'WR' || spec.position === 'CB' || spec.position === 'RB'
      ? Math.min(99, spec.ovr + 4)
      : spec.position === 'QB' || spec.position === 'S' || spec.position === 'LB'
        ? Math.min(95, spec.ovr - 1)
        : Math.max(58, spec.ovr - 14);
  const strBase =
    spec.position === 'OL' || spec.position === 'DL'
      ? Math.min(99, spec.ovr + 5)
      : spec.position === 'LB' || spec.position === 'TE'
        ? Math.min(95, spec.ovr - 2)
        : Math.max(55, spec.ovr - 13);
  const awr = Math.min(98, Math.max(64, spec.ovr - 2));

  // Realistic NIL Valuation ($M/year) based on OVR, prestige, position & star tier
  const posMult =
    spec.position === 'QB' ? 1.65 : spec.position === 'WR' || spec.position === 'RB' ? 1.2 : spec.position === 'DL' || spec.position === 'CB' ? 1.1 : 0.72;
  const rawNil = Math.max(0.04, Math.pow(Math.max(1, spec.ovr - 66), 1.65) * 0.018 * posMult + (spec.nilBonus ?? 0));
  const nilValueM = Number(Math.min(4.8, rawNil).toFixed(2));
  const hasInitialSponsor = spec.ovr >= 82 || idx <= 3;
  const sponsorEntry = NIL_SPONSOR_POOL[(seed + idx) % NIL_SPONSOR_POOL.length];

  return {
    id: `${teamId}_cp${idx}`,
    name: spec.name,
    position: spec.position,
    teamId,
    age: classToAge(spec.classYear),
    jersey: spec.jersey,
    ovr: spec.ovr,
    peakOvr: spec.ovr,
    spd: Math.max(55, Math.min(99, spdBase)),
    str: Math.max(55, Math.min(99, strBase)),
    awr,
    thp: spec.position === 'QB' ? Math.min(99, spec.ovr + 2) : undefined,
    tha: spec.position === 'QB' ? Math.min(99, spec.ovr) : undefined,
    cth: ['WR', 'TE', 'RB'].includes(spec.position) ? Math.min(99, spec.ovr + 1) : undefined,
    tkl: ['DL', 'LB', 'CB', 'S'].includes(spec.position) ? Math.min(99, spec.ovr + 1) : undefined,
    salary: nilValueM,
    yearsLeft: classToEligibility(spec.classYear),
    askingPrice: nilValueM,
    discipline: 82 + ((seed + idx * 7) % 16),
    suspensionWeeks: 0,
    totalSuspensions: 0,
    classYear: spec.classYear,
    redshirted: false,
    eligibilityRemaining: classToEligibility(spec.classYear),
    nilValueM,
    nilBrandPartner: hasInitialSponsor ? sponsorEntry.name : undefined,
    nilContractYears: hasInitialSponsor ? 1 : 0,
    nilRetentionLocked: spec.ovr >= 85 && hasInitialSponsor,
    transferPortalStatus: 'ROSTERED',
    stats: emptyCollegeStats(),
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function conferenceToLegacyPair(conf: NcaaConferenceId, idx: number): { conference: Conference; division: Division } {
  const isAfc =
    conf === 'SEC' || conf === 'BIG_12' || conf === 'AAC' || conf === 'CUSA' || conf === 'IND';
  const divs: Division[] = ['East', 'North', 'South', 'West'];
  return {
    conference: isAfc ? 'AFC' : 'NFC',
    division: divs[idx % divs.length],
  };
}

function makeNcaaCoaches(school: RawNcaaSchool, seed: number): Team['coaches'] {
  const hcOvr = Math.min(97, Math.max(68, school.prestige - 2));
  const lastA = LAST_NAMES[seed % LAST_NAMES.length];
  const lastB = LAST_NAMES[(seed + 11) % LAST_NAMES.length];
  const lastC = LAST_NAMES[(seed + 17) % LAST_NAMES.length];
  const firstA = FIRST_NAMES[(seed + 3) % FIRST_NAMES.length];
  const firstB = FIRST_NAMES[(seed + 9) % FIRST_NAMES.length];
  const firstC = FIRST_NAMES[(seed + 15) % FIRST_NAMES.length];

  const makeCoach = (role: Coach['role'], name: string, ovr: number, scheme: string, specialty: string): Coach => ({
    id: `${school.id}_coach_${role.toLowerCase()}`,
    name,
    role,
    ovr,
    age: 38 + ((seed + ovr) % 24),
    scheme,
    salary: Number((ovr >= 88 ? 8.5 : ovr >= 80 ? 4.2 : 1.6).toFixed(1)),
    yearsLeft: 4,
    specialty,
    background: 'College HC',
    pedigree: `${school.city} Coaching Staff`,
  });

  return {
    gm: makeCoach('GM', `${firstA} ${lastA}`, Math.max(70, hcOvr - 2), 'NIL Collective & Portal', 'Recruiting & Retention'),
    hc: makeCoach('HC', school.hc, hcOvr, 'Spread Pro-Style', 'Game Management & Recruiting'),
    oc: makeCoach('OC', `${firstB} ${lastB}`, Math.max(70, hcOvr - 3), 'Air Raid / RPO Spread', 'Explosive Passing & Tempo'),
    dc: makeCoach('DC', `${firstC} ${lastC}`, Math.max(70, hcOvr - 3), '4-2-5 Multiple', 'Disguised Blitz & Red Zone'),
    stc: makeCoach('STC', `${FIRST_NAMES[(seed + 21) % FIRST_NAMES.length]} ${LAST_NAMES[(seed + 23) % LAST_NAMES.length]}`, Math.max(70, hcOvr - 5), 'Special Teams Ace', 'Kick Coverage & Returns'),
    qbc: makeCoach('QBC', `${FIRST_NAMES[(seed + 5) % FIRST_NAMES.length]} ${LAST_NAMES[(seed + 19) % LAST_NAMES.length]}`, Math.max(70, hcOvr - 4), 'QB Mechanics & Reads', 'RPO & Pocket Presence'),
  };
}

export function createInitialNcaaTeamsAndPlayers(): { teams: Team[]; players: Player[] } {
  const teams: Team[] = [];
  const players: Player[] = [];

  RAW_NCAA_SCHOOLS.forEach((s, idx) => {
    const seed = hashSeed(s.id);
    const legacy = conferenceToLegacyPair(s.conf, idx);
    const stadiumStyle: StadiumStyle =
      s.stadium.includes('Dome') || s.stadium.includes('Superdome') || s.stadium.includes('Allegiant')
        ? 'MODERN_DOME'
        : s.cap >= 75000
          ? 'CLASSIC_BOWL'
          : 'WATERFRONT';

    const nilBudgetM = Number(
      (
        (s.prestige >= 92 ? 22.0 : s.prestige >= 85 ? 15.5 : s.prestige >= 78 ? 8.5 : 3.4) +
        (seed % 5) * 0.4
      ).toFixed(1)
    );

    const teamPlayers: Player[] = [];
    // 1-4: Named Stars (QB, RB, WR, DEF)
    teamPlayers.push(
      buildCollegePlayer(s.id, 1, seed, {
        name: s.starQB[0],
        position: 'QB',
        jersey: s.starQB[1],
        ovr: s.starQB[2],
        classYear: s.starQB[3],
        nilBonus: 0.45,
      })
    );
    teamPlayers.push(
      buildCollegePlayer(s.id, 2, seed, {
        name: s.starRB[0],
        position: 'RB',
        jersey: s.starRB[1],
        ovr: s.starRB[2],
        classYear: s.starRB[3],
        nilBonus: 0.25,
      })
    );
    teamPlayers.push(
      buildCollegePlayer(s.id, 3, seed, {
        name: s.starWR[0],
        position: 'WR',
        jersey: s.starWR[1],
        ovr: s.starWR[2],
        classYear: s.starWR[3],
        nilBonus: 0.3,
      })
    );
    teamPlayers.push(
      buildCollegePlayer(s.id, 4, seed, {
        name: s.starDef[0],
        position: s.starDef[1],
        jersey: s.starDef[2],
        ovr: s.starDef[3],
        classYear: s.starDef[4],
        nilBonus: 0.25,
      })
    );

    // 5-22: Full supporting starting/depth core (QB2, RB2, WR2, WR3, TE1, OLx5, DLx3, LBx3, CBx2, Sx2, K, P)
    const coreTemplate: { pos: Position; jersey: number; delta: number; cls: CollegeClassYear }[] = [
      { pos: 'WR', jersey: 11, delta: -4, cls: 'JR' },
      { pos: 'WR', jersey: 17, delta: -7, cls: 'SO' },
      { pos: 'TE', jersey: 85, delta: -3, cls: 'JR' },
      { pos: 'OL', jersey: 71, delta: -2, cls: 'SR' },
      { pos: 'OL', jersey: 74, delta: -4, cls: 'JR' },
      { pos: 'OL', jersey: 65, delta: -5, cls: 'SO' },
      { pos: 'OL', jersey: 77, delta: -3, cls: 'SR' },
      { pos: 'OL', jersey: 68, delta: -6, cls: 'FR' },
      { pos: 'DL', jersey: 91, delta: -3, cls: 'JR' },
      { pos: 'DL', jersey: 95, delta: -5, cls: 'SO' },
      { pos: 'DL', jersey: 99, delta: -4, cls: 'SR' },
      { pos: 'LB', jersey: 44, delta: -3, cls: 'JR' },
      { pos: 'LB', jersey: 54, delta: -6, cls: 'SO' },
      { pos: 'CB', jersey: 21, delta: -3, cls: 'JR' },
      { pos: 'CB', jersey: 24, delta: -6, cls: 'SO' },
      { pos: 'S', jersey: 27, delta: -4, cls: 'SR' },
      { pos: 'S', jersey: 29, delta: -7, cls: 'FR' },
      { pos: 'QB', jersey: 18, delta: -9, cls: 'FR' },
      { pos: 'RB', jersey: 28, delta: -7, cls: 'FR' },
      { pos: 'K', jersey: 39, delta: -4, cls: 'JR' },
      { pos: 'P', jersey: 49, delta: -6, cls: 'SR' },
    ];

    coreTemplate.forEach((slot, cIdx) => {
      const fIdx = (seed + cIdx * 5) % FIRST_NAMES.length;
      const lIdx = (seed + cIdx * 7 + idx) % LAST_NAMES.length;
      const pName = `${FIRST_NAMES[fIdx]} ${LAST_NAMES[lIdx]}`;
      const baseOvr = Math.max(64, Math.min(93, s.prestige - 5 + slot.delta + ((seed + cIdx) % 3)));
      teamPlayers.push(
        buildCollegePlayer(s.id, 5 + cIdx, seed, {
          name: pName,
          position: slot.pos,
          jersey: slot.jersey,
          ovr: baseOvr,
          classYear: slot.cls,
        })
      );
    });

    const initialSpent = Number(
      teamPlayers
        .filter((p) => p.nilBrandPartner)
        .reduce((sum, p) => sum + (p.nilValueM ?? 0), 0)
        .toFixed(2)
    );

    const team: Team = {
      id: s.id,
      city: s.city,
      state: s.state,
      name: s.mascot,
      schoolMascot: s.mascot,
      abbr: s.abbr,
      conference: legacy.conference,
      division: legacy.division,
      ncaaConference: s.conf,
      prestige: s.prestige,
      apRank: null,
      cfpRank: null,
      confWins: 0,
      confLosses: 0,
      nilCollectivesBudgetM: Math.max(nilBudgetM, Number((initialSpent + 4.5).toFixed(1))),
      nilSpentM: initialSpent,
      primaryColor: s.primary,
      secondaryColor: s.secondary,
      stadium: {
        name: s.stadium,
        city: `${s.city}, ${s.state}`,
        style: stadiumStyle,
        roof: stadiumStyle === 'MODERN_DOME' ? 'Fixed Dome' : 'Open-Air',
        turf: stadiumStyle === 'MODERN_DOME' ? 'FieldTurf' : 'Natural Grass',
        capacity: s.cap,
        condition: 90 + (seed % 9),
        luxurySuitesLevel: s.prestige >= 90 ? 5 : s.prestige >= 80 ? 3 : 2,
        scoreboardLevel: s.prestige >= 90 ? 5 : s.prestige >= 80 ? 4 : 2,
        concessionsLevel: 3,
        trainingFacilityLevel: s.prestige >= 90 ? 5 : s.prestige >= 80 ? 4 : 3,
        imageUrl: STADIUM_IMAGES[stadiumStyle],
      },
      coaches: makeNcaaCoaches(s, seed),
      wins: 0,
      losses: 0,
      ties: 0,
      pf: 0,
      pa: 0,
      ownerFunds: Number((NCAA_CONFERENCES[s.conf].tvPayoutM + 15).toFixed(1)),
      ownerName: `${s.city} Athletic Department`,
      ownershipSharePct: 100,
      ticketPrice: s.prestige >= 90 ? 115 : s.prestige >= 80 ? 75 : 42,
      concessionPrice: 14,
      fanInterest: Math.min(99, Math.max(58, s.prestige)),
      deadMoney: 0,
    };

    teams.push(team);
    players.push(...teamPlayers);
  });

  return { teams, players };
}

// High-School Recruiting Pool Generator for NCAA
export function generateNcaaRecruitPool(signingYear: number, count = 180): Player[] {
  const states = ['Texas', 'Florida', 'Georgia', 'California', 'Ohio', 'Louisiana', 'Alabama', 'Pennsylvania', 'North Carolina', 'Michigan'];
  const positions: Position[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];
  const out: Player[] = [];
  for (let i = 0; i < count; i++) {
    const f = FIRST_NAMES[(i * 7 + signingYear) % FIRST_NAMES.length];
    const l = LAST_NAMES[(i * 11 + signingYear * 3) % LAST_NAMES.length];
    const pos = positions[i % positions.length];
    const stars = i < 20 ? 5 : i < 75 ? 4 : 3;
    const ovr = stars === 5 ? 81 + (i % 5) : stars === 4 ? 75 + (i % 6) : 68 + (i % 7);
    const seed = signingYear * 100 + i;
    const recruit = buildCollegePlayer('recruit_pool', i + 1, seed, {
      name: `${f} ${l}`,
      position: pos,
      jersey: ((i * 3) % 98) + 1,
      ovr,
      classYear: 'FR',
    });
    recruit.id = `rec_${signingYear}_${i}`;
    recruit.teamId = null;
    recruit.rookieSeasonYear = signingYear;
    recruit.nilBrandPartner = `${states[i % states.length]} ${stars}★ Prospect`;
    recruit.transferPortalStatus = 'IN_PORTAL';
    out.push(recruit);
  }
  return out.sort((a, b) => b.ovr - a.ovr);
}

export const NCAA_SCHOOL_TIER_META: Record<
  NcaaSchoolTier,
  {
    label: string;
    shortDesc: string;
    starOvr: number;
    starterOvr: number;
    prestigeScore: number;
    nilBudgetM: number;
    coachOvr: number;
  }
> = {
  POWDERPUFF: {
    label: 'Powderpuff',
    shortDesc: 'Cupcake / FCS-level startup rebuild (63–68 OVR)',
    starOvr: 70,
    starterOvr: 65,
    prestigeScore: 54,
    nilBudgetM: 2.4,
    coachOvr: 67,
  },
  UNDERDOG: {
    label: 'Underdog',
    shortDesc: 'Scrappy Mid-Major / Group-of-5 challenger (71–76 OVR)',
    starOvr: 78,
    starterOvr: 73,
    prestigeScore: 68,
    nilBudgetM: 5.2,
    coachOvr: 74,
  },
  BOWL_CONTENDER: {
    label: 'Bowl Contender',
    shortDesc: 'Solid 7–9 win program with playmakers (78–83 OVR)',
    starOvr: 84,
    starterOvr: 79,
    prestigeScore: 78,
    nilBudgetM: 9.8,
    coachOvr: 80,
  },
  CONFERENCE_ELITE: {
    label: 'Conf Elite',
    shortDesc: 'Conference championship contender (84–89 OVR)',
    starOvr: 90,
    starterOvr: 85,
    prestigeScore: 88,
    nilBudgetM: 16.5,
    coachOvr: 87,
  },
  POWERHOUSE: {
    label: 'Powerhouse',
    shortDesc: 'Blueblood National Championship juggernaut (90–96 OVR)',
    starOvr: 95,
    starterOvr: 90,
    prestigeScore: 96,
    nilBudgetM: 24.5,
    coachOvr: 93,
  },
};

const OFFENSE_POSITIONS = new Set<Position>(['QB', 'RB', 'WR', 'TE', 'OL']);

export function buildCustomNcaaSchoolAndRoster(
  spec: CustomNcaaSchoolSpec,
  seasonYear = 2026
): { team: Team; roster: Player[] } {
  const schoolId =
    spec.id ?? `ncaa_custom_${spec.abbr.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`;
  const seed = hashSeed(schoolId);
  const offMeta = NCAA_SCHOOL_TIER_META[spec.offenseTier];
  const defMeta = NCAA_SCHOOL_TIER_META[spec.defenseTier];
  const combinedPrestige = Math.round((offMeta.prestigeScore + defMeta.prestigeScore) / 2);
  const legacy = conferenceToLegacyPair(spec.ncaaConference, seed);

  const slots: { pos: Position; jersey: number; isStar: boolean; delta: number; cls: CollegeClassYear }[] = [
    { pos: 'QB', jersey: 7, isStar: true, delta: 1, cls: 'JR' },
    { pos: 'QB', jersey: 14, isStar: false, delta: -6, cls: 'FR' },
    { pos: 'RB', jersey: 22, isStar: true, delta: 0, cls: 'JR' },
    { pos: 'RB', jersey: 28, isStar: false, delta: -5, cls: 'SO' },
    { pos: 'WR', jersey: 1, isStar: true, delta: 1, cls: 'JR' },
    { pos: 'WR', jersey: 8, isStar: false, delta: -2, cls: 'SO' },
    { pos: 'WR', jersey: 17, isStar: false, delta: -5, cls: 'FR' },
    { pos: 'TE', jersey: 85, isStar: false, delta: -2, cls: 'JR' },
    { pos: 'OL', jersey: 71, isStar: false, delta: 0, cls: 'SR' },
    { pos: 'OL', jersey: 74, isStar: false, delta: -2, cls: 'JR' },
    { pos: 'OL', jersey: 65, isStar: false, delta: -3, cls: 'SO' },
    { pos: 'OL', jersey: 77, isStar: false, delta: -1, cls: 'SR' },
    { pos: 'OL', jersey: 68, isStar: false, delta: -4, cls: 'FR' },
    { pos: 'DL', jersey: 90, isStar: true, delta: 1, cls: 'JR' },
    { pos: 'DL', jersey: 94, isStar: false, delta: -2, cls: 'SO' },
    { pos: 'DL', jersey: 99, isStar: false, delta: -3, cls: 'SR' },
    { pos: 'LB', jersey: 44, isStar: true, delta: 0, cls: 'JR' },
    { pos: 'LB', jersey: 54, isStar: false, delta: -4, cls: 'SO' },
    { pos: 'LB', jersey: 58, isStar: false, delta: -5, cls: 'FR' },
    { pos: 'CB', jersey: 21, isStar: true, delta: 0, cls: 'JR' },
    { pos: 'CB', jersey: 24, isStar: false, delta: -4, cls: 'SO' },
    { pos: 'S', jersey: 27, isStar: false, delta: -2, cls: 'SR' },
    { pos: 'S', jersey: 29, isStar: false, delta: -5, cls: 'FR' },
    { pos: 'K', jersey: 39, isStar: false, delta: -2, cls: 'JR' },
    { pos: 'P', jersey: 49, isStar: false, delta: -4, cls: 'SR' },
  ];

  const usedNames = new Set<string>();
  const roster: Player[] = slots.map((slot, idx) => {
    const isOff = OFFENSE_POSITIONS.has(slot.pos);
    const meta = isOff ? offMeta : defMeta;
    const avgTierStar = Math.round((offMeta.starOvr + defMeta.starOvr) / 2);
    const rawBase =
      slot.pos === 'K' || slot.pos === 'P'
        ? Math.round((offMeta.starterOvr + defMeta.starterOvr) / 2)
        : slot.isStar
          ? meta.starOvr
          : meta.starterOvr;
    const ovr = Math.max(58, Math.min(97, rawBase + slot.delta));
    let pName = `${FIRST_NAMES[(seed + idx * 7) % FIRST_NAMES.length]} ${LAST_NAMES[(seed + idx * 13) % LAST_NAMES.length]}`;
    while (usedNames.has(pName)) {
      pName = `${FIRST_NAMES[(seed + idx * 7 + usedNames.size) % FIRST_NAMES.length]} ${LAST_NAMES[(seed + idx * 13 + usedNames.size * 3) % LAST_NAMES.length]}`;
    }
    usedNames.add(pName);

    const player = buildCollegePlayer(schoolId, idx + 1, seed + avgTierStar, {
      name: pName,
      position: slot.pos,
      jersey: slot.jersey,
      ovr,
      classYear: slot.cls,
      nilBonus: slot.isStar ? 0.3 : 0,
    });
    player.rookieSeasonYear = seasonYear;
    return player;
  });

  const initialSpent = Number(
    roster
      .filter((p) => p.nilBrandPartner)
      .reduce((sum, p) => sum + (p.nilValueM ?? 0), 0)
      .toFixed(2)
  );
  const nilBudget = Number(
    Math.max((offMeta.nilBudgetM + defMeta.nilBudgetM) / 2, initialSpent + 4.5).toFixed(1)
  );

  const hcOvr = Math.round((offMeta.coachOvr + defMeta.coachOvr) / 2);
  const makeCoach = (role: Coach['role'], idxOffset: number, ovr: number, scheme: string, specialty: string): Coach => ({
    id: `${schoolId}_coach_${role.toLowerCase()}`,
    name: `${FIRST_NAMES[(seed + idxOffset * 3) % FIRST_NAMES.length]} ${LAST_NAMES[(seed + idxOffset * 7) % LAST_NAMES.length]}`,
    role,
    ovr,
    age: 39 + ((seed + idxOffset * 5) % 21),
    scheme,
    salary: Number((ovr >= 88 ? 7.8 : ovr >= 80 ? 3.8 : 1.4).toFixed(1)),
    yearsLeft: 5,
    specialty,
    background: 'College HC',
    pedigree: `${spec.schoolName} Custom Staff`,
  });

  const stadiumStyle = spec.stadiumStyle;
  const confMeta = NCAA_CONFERENCES[spec.ncaaConference];

  const team: Team = {
    id: schoolId,
    city: spec.schoolName,
    state: spec.state,
    name: spec.mascot,
    schoolMascot: spec.mascot,
    abbr: spec.abbr,
    conference: legacy.conference,
    division: legacy.division,
    ncaaConference: spec.ncaaConference,
    prestige: combinedPrestige,
    apRank: null,
    cfpRank: null,
    confWins: 0,
    confLosses: 0,
    nilCollectivesBudgetM: nilBudget,
    nilSpentM: initialSpent,
    primaryColor: spec.primaryColor,
    secondaryColor: spec.secondaryColor,
    uniforms: {
      home: spec.homeUniform,
      away: spec.awayUniform,
    },
    stadium: {
      name: spec.stadiumName,
      city: `${spec.schoolName}, ${spec.state}`,
      style: stadiumStyle,
      roof: spec.stadiumRoof,
      turf: spec.stadiumTurf,
      capacity: spec.stadiumCapacity,
      condition: 98,
      luxurySuitesLevel: combinedPrestige >= 88 ? 5 : combinedPrestige >= 76 ? 3 : 2,
      scoreboardLevel: combinedPrestige >= 88 ? 5 : combinedPrestige >= 76 ? 4 : 2,
      concessionsLevel: 4,
      trainingFacilityLevel: combinedPrestige >= 88 ? 5 : combinedPrestige >= 76 ? 4 : 2,
      imageUrl: STADIUM_IMAGES[stadiumStyle],
    },
    coaches: {
      gm: makeCoach('GM', 1, Math.max(66, hcOvr - 1), 'NIL Collective & Portal', 'Recruiting & Retention'),
      hc: makeCoach('HC', 2, hcOvr, `${spec.offenseScheme} / ${spec.defenseScheme}`, 'Program Builder'),
      oc: makeCoach('OC', 3, offMeta.coachOvr, spec.offenseScheme, `${offMeta.label} Offense`),
      dc: makeCoach('DC', 4, defMeta.coachOvr, spec.defenseScheme, `${defMeta.label} Defense`),
      stc: makeCoach('STC', 5, Math.max(66, hcOvr - 3), 'Special Teams Ace', 'Kick Coverage & Returns'),
      qbc: makeCoach('QBC', 6, Math.max(66, offMeta.coachOvr - 2), 'QB Mechanics & Reads', 'Pocket & RPO Command'),
    },
    wins: 0,
    losses: 0,
    ties: 0,
    pf: 0,
    pa: 0,
    ownerFunds: Number((confMeta.tvPayoutM + 14).toFixed(1)),
    ownerName: `${spec.schoolName} Athletic Department`,
    ownershipSharePct: 100,
    ticketPrice: combinedPrestige >= 88 ? 105 : combinedPrestige >= 76 ? 68 : 34,
    concessionPrice: 14,
    fanInterest: Math.min(98, Math.max(54, combinedPrestige + 4)),
    deadMoney: 0,
    isExpansion: true,
    joinedSeasonYear: seasonYear,
  };

  return { team, roster };
}
