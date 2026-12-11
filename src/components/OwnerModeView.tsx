import React, { useMemo, useRef, useState } from 'react';
import { Briefcase, Building2, CheckCircle2, DollarSign, Hammer, Lock, MapPin, Search, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import {
  AVAILABLE_COACHES,
  BILLIONAIRE_BUYERS,
  OWNER_BOARDROOM_IMAGE,
  RELOCATION_CITIES,
  STADIUM_BLUEPRINTS,
} from '../data/nfl2026Teams';
import {
  BillionaireBuyer,
  Coach,
  CoachRole,
  LeagueMode,
  OwnerCareerState,
  Player,
  RelocationCity,
  StadiumStyle,
  Team,
} from '../types/nfl';
import { COACH_ROLE_META, calculateFranchiseValuationB, getCoachByRole } from '../utils/franchiseEngine';
import { getCoachRoleTitle, getCoachRoleShort } from '../utils/coachRoleHelper';

interface OwnerModeViewProps {
  leagueMode?: LeagueMode;
  team: Team;
  players: Player[];
  championshipsWon: number;
  ownerCareer: OwnerCareerState;
  onUpdatePricing: (ticketPrice: number, concessionPrice: number) => void;
  onFireCoach: (role: CoachRole) => void;
  onHireCoach: (coach: Coach) => void;
  onUpgradeStadiumModule: (module: 'luxurySuitesLevel' | 'scoreboardLevel' | 'concessionsLevel' | 'trainingFacilityLevel' | 'repair') => void;
  onBuildNewStadium: (params: {
    name: string;
    style: StadiumStyle;
    capacity: number;
    roof: 'Open-Air' | 'Retractable' | 'Fixed Dome';
    turf: 'Natural Grass' | 'FieldTurf';
    cost: number;
  }) => void;
  onRelocateTeam: (params: {
    city: RelocationCity;
    newName: string;
    newAbbr: string;
    primaryColor: string;
    secondaryColor: string;
    newStadiumName: string;
    stadiumStyle: StadiumStyle;
  }) => void;
  onSellFranchise: (buyer: BillionaireBuyer, salePriceB: number) => void;
}

type OwnerTab = 'FINANCES' | 'COACHES' | 'STADIUM' | 'RELOCATE' | 'SELL_FRANCHISE';
type CandidateSourceFilter = 'ALL' | 'COLLEGE' | 'NFL_EXEC';

const STAFF_ROLES_ORDER: CoachRole[] = ['GM', 'HC', 'OC', 'DC', 'STC', 'QBC'];

const isCollegeBackground = (c: Coach) =>
  c.background === 'College HC' || c.background === 'College Coordinator';

export const OwnerModeView: React.FC<OwnerModeViewProps> = ({
  leagueMode = 'NFL',
  team,
  players,
  championshipsWon,
  ownerCareer,
  onUpdatePricing,
  onFireCoach,
  onHireCoach,
  onUpgradeStadiumModule,
  onBuildNewStadium,
  onRelocateTeam,
  onSellFranchise,
}) => {
  const isNcaa = leagueMode === 'NCAA';
  const [tab, setTab] = useState<OwnerTab>('COACHES');
  const [hireRoleFilter, setHireRoleFilter] = useState<CoachRole>('GM');
  const [sourceFilter, setSourceFilter] = useState<CandidateSourceFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'OVR' | 'SALARY'>('OVR');
  const [confirmBuyerId, setConfirmBuyerId] = useState<string | null>(null);
  const marketSectionRef = useRef<HTMLDivElement | null>(null);

  const franchiseValuationB = useMemo(
    () => calculateFranchiseValuationB(team, players, championshipsWon),
    [team, players, championshipsWon]
  );

  const roleCandidateCounts = useMemo(() => {
    const counts: Record<CoachRole, number> = {
      GM: 0,
      HC: 0,
      OC: 0,
      DC: 0,
      STC: 0,
      QBC: 0,
    };
    AVAILABLE_COACHES.forEach((c) => {
      counts[c.role] = (counts[c.role] ?? 0) + 1;
    });
    return counts;
  }, []);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AVAILABLE_COACHES.filter((c) => {
      if (c.role !== hireRoleFilter) return false;
      if (sourceFilter === 'COLLEGE' && !isCollegeBackground(c)) return false;
      if (sourceFilter === 'NFL_EXEC' && isCollegeBackground(c)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.scheme.toLowerCase().includes(q) ||
        c.specialty.toLowerCase().includes(q) ||
        (c.pedigree ?? '').toLowerCase().includes(q) ||
        (c.background ?? '').toLowerCase().includes(q)
      );
    }).sort((a, b) => (sortBy === 'OVR' ? b.ovr - a.ovr : a.salary - b.salary));
  }, [hireRoleFilter, sourceFilter, searchQuery, sortBy]);

  const totalStaffPayroll = useMemo(
    () => STAFF_ROLES_ORDER.reduce((sum, r) => sum + getCoachByRole(team, r).salary, 0),
    [team]
  );

  const jumpToRoleMarket = (role: CoachRole) => {
    setHireRoleFilter(role);
    setSourceFilter('ALL');
    marketSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // New Stadium Builder State
  const [selectedBlueprint, setSelectedBlueprint] = useState(STADIUM_BLUEPRINTS[0]);
  const [newStadiumName, setNewStadiumName] = useState(`${team.city} Apex Field`);
  const [newCapacity, setNewCapacity] = useState(72000);
  const [newRoof, setNewRoof] = useState(STADIUM_BLUEPRINTS[0].defaultRoof);
  const [newTurf, setNewTurf] = useState(STADIUM_BLUEPRINTS[0].defaultTurf);

  // Relocation Builder State
  const [selectedCity, setSelectedCity] = useState<RelocationCity>(RELOCATION_CITIES[0]);
  const [relocName, setRelocName] = useState(RELOCATION_CITIES[0].suggestedIdentities[0].name);
  const [relocAbbr, setRelocAbbr] = useState(RELOCATION_CITIES[0].suggestedIdentities[0].abbr);
  const [relocPrimary, setRelocPrimary] = useState(RELOCATION_CITIES[0].suggestedIdentities[0].primaryColor);
  const [relocSecondary, setRelocSecondary] = useState(RELOCATION_CITIES[0].suggestedIdentities[0].secondaryColor);
  const [relocStadiumName, setRelocStadiumName] = useState(`${RELOCATION_CITIES[0].city} National Stadium`);
  const [relocStyle, setRelocStyle] = useState<StadiumStyle>('MODERN_DOME');

  const estimatedWeeklyAttendance = Math.min(
    team.stadium.capacity,
    Math.round(
      team.stadium.capacity *
        Math.max(0.58, Math.min(1.0, (team.fanInterest / 100) * (150 / Math.max(80, team.ticketPrice))))
    )
  );
  const weeklyGameRevenue = Number(
    ((estimatedWeeklyAttendance * (team.ticketPrice + team.concessionPrice * 0.8)) / 1_000_000 +
      team.stadium.luxurySuitesLevel * 1.4).toFixed(1)
  );

  const selectRelocationCity = (c: RelocationCity) => {
    setSelectedCity(c);
    setRelocName(c.suggestedIdentities[0].name);
    setRelocAbbr(c.suggestedIdentities[0].abbr);
    setRelocPrimary(c.suggestedIdentities[0].primaryColor);
    setRelocSecondary(c.suggestedIdentities[0].secondaryColor);
    setRelocStadiumName(`${c.city} Founders Stadium`);
  };

  const buildNetCost = Math.round(selectedBlueprint.baseCost * (newCapacity / 70000));

  return (
    <div className="space-y-6">
      {/* Madden 27 Owner Executive Header */}
      <div className="rounded-xl bg-[#111722] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-amber-400 font-semibold">
            {isNcaa
              ? `${team.city} ATHLETIC DEPARTMENT · NCAA FBS PROGRAM`
              : `${team.ownerName ?? 'Team Ownership'} · ${team.ownershipSharePct ?? 100}% EQUITY STAKE`}
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight mt-0.5">
            {isNcaa
              ? `Athletic Dept Hub: ${team.city} ${team.name}`
              : `Owner Front Office: ${team.city} ${team.name}`}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isNcaa
              ? 'Hire & fire coaches, upgrade campus stadium facilities, and manage ticket pricing. Franchise Relocation and Sale are locked in NCAA College Football mode.'
              : 'Hire & fire coaches, commission stadiums, relocate markets, or sell the franchise to vetted billionaire buyers.'}
          </p>
        </div>

        <div className="rounded-xl bg-[#0A0F17] border border-white/10 px-5 py-3 flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">{isNcaa ? 'Program Valuation' : 'Club Valuation'}</div>
            <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums">
              ${franchiseValuationB.toFixed(2)}B
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">{isNcaa ? 'Athletic Dept Funds' : 'Owner Funds'}</div>
            <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
              ${team.ownerFunds.toFixed(0)}M
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Fan Interest</div>
            <div className="font-display font-extrabold text-2xl text-white tabular-nums">
              {team.fanInterest}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Est. Home Gate</div>
            <div className="font-display font-extrabold text-2xl text-white tabular-nums">
              ${weeklyGameRevenue}M
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111722] border border-white/10 w-fit">
        {(
          [
            ['COACHES', 'Front Office & Coaches', false],
            ['STADIUM', 'Stadium & New Build', false],
            ['RELOCATE', isNcaa ? 'Relocate Team (Locked)' : 'Relocate Franchise (16 Cities)', isNcaa],
            ['FINANCES', 'Pricing & Finances', false],
            ['SELL_FRANCHISE', isNcaa ? 'Sell Franchise (Locked)' : 'Sell Franchise (Billionaires)', isNcaa],
          ] as [OwnerTab, string, boolean][]
        ).map(([id, label, isLocked]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === id
                ? isLocked
                  ? 'bg-slate-800 border border-amber-500/40 text-amber-300'
                  : 'bg-amber-500 text-slate-950'
                : isLocked
                ? 'text-slate-500 hover:text-slate-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isLocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: FRONT OFFICE (GM) & COACHING STAFF */}
      {tab === 'COACHES' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {STAFF_ROLES_ORDER.map((role) => {
              const meta = COACH_ROLE_META[role];
              const staff = getCoachByRole(team, role);
              const isVacant = staff.name === 'Vacant (Interim)';
              const collegeOrigin = isCollegeBackground(staff);
              const roleShort = getCoachRoleShort(role, isNcaa);
              return (
                <div key={role} className="rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono-tabular text-amber-400 font-semibold uppercase tracking-wide">
                        {getCoachRoleTitle(role, isNcaa)} ({getCoachRoleShort(role, isNcaa)})
                      </span>
                      <span className="font-display font-extrabold text-2xl text-white tabular-nums">
                        {staff.ovr} OVR
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <h3 className="font-display font-bold text-2xl text-white">{staff.name}</h3>
                      {collegeOrigin && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-[10px] font-mono-tabular text-sky-300 uppercase">
                          College Jump
                        </span>
                      )}
                    </div>
                    {staff.pedigree && (
                      <div className="text-[11px] font-mono-tabular text-slate-300 mt-0.5">
                        {staff.background ? `${staff.background} · ` : ''}{staff.pedigree}
                      </div>
                    )}
                    <div className="text-xs text-slate-400 mt-1.5">
                      {staff.scheme} · {staff.specialty}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">{meta.impactNote}</div>
                    <div className="text-xs font-mono-tabular text-slate-300 mt-2">
                      ${staff.salary.toFixed(1)}M / yr · {staff.yearsLeft} yrs left
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-white/10">
                    {!isVacant && (
                      <button
                        onClick={() => {
                          onFireCoach(role);
                          jumpToRoleMarket(role);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-semibold"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Fire (${(staff.salary * 0.5).toFixed(1)}M)
                      </button>
                    )}
                    <button
                      onClick={() => jumpToRoleMarket(role)}
                      className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                    >
                      Browse {roleShort} ({roleCandidateCounts[role]})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Front Office & Coaching Candidates Market */}
          <div ref={marketSectionRef} className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-2xl text-white">
                  Front Office &amp; Coaching Candidates ({AVAILABLE_COACHES.length} Available)
                </h2>
                <p className="text-xs text-slate-400">
                  Recruit NFL executives, veteran coordinators, or top College Head Coaches &amp; Assistants making the jump to the NFL.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-white/10 text-xs">
                {STAFF_ROLES_ORDER.map((r) => {
                  const rLabel = r === 'GM' ? (isNcaa ? 'AD' : 'GM') : r;
                  return (
                    <button
                      key={r}
                      onClick={() => setHireRoleFilter(r)}
                      className={`px-3 py-1.5 rounded font-semibold tabular-nums transition-colors ${
                        hireRoleFilter === r ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {rLabel} ({roleCandidateCounts[r]})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(
                  [
                    ['ALL', 'All Pedigrees'],
                    ['COLLEGE', 'College Jumps Only'],
                    ['NFL_EXEC', 'NFL & Front Office'],
                  ] as [CandidateSourceFilter, string][]
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    onClick={() => setSourceFilter(fid)}
                    className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                      sourceFilter === fid
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[240px]">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${COACH_ROLE_META[hireRoleFilter].title}s, colleges, schemes...`}
                    className="w-full rounded-lg bg-[#0B0F17] border border-white/15 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'OVR' | 'SALARY')}
                  className="rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-1.5 text-xs text-white"
                >
                  <option value="OVR">Sort: OVR High → Low</option>
                  <option value="SALARY">Sort: Salary Low → High</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCandidates.map((c) => {
                const currentInSlot = getCoachByRole(team, c.role);
                const isAlreadyHired = currentInSlot.name === c.name;
                const collegeOrigin = isCollegeBackground(c);
                return (
                  <div
                    key={c.id}
                    className="rounded-lg bg-[#0B0F17] border border-white/10 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white">{c.name}</div>
                          {c.pedigree && (
                            <div className="text-[11px] text-slate-400 mt-0.5">{c.pedigree}</div>
                          )}
                        </div>
                        <span className="font-mono-tabular font-bold text-amber-400 shrink-0">{c.ovr} OVR</span>
                      </div>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {c.background && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular uppercase ${
                              collegeOrigin
                                ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                                : 'bg-white/5 text-slate-300 border border-white/10'
                            }`}
                          >
                            {c.background}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">Age {c.age}</span>
                      </div>
                      <div className="text-xs text-slate-300 mt-2">
                        {c.scheme} · {c.specialty}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <span className="text-xs font-mono-tabular text-slate-300">
                        ${c.salary.toFixed(1)}M/yr · {c.yearsLeft}Y
                      </span>
                      <button
                        onClick={() => onHireCoach(c)}
                        disabled={isAlreadyHired}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-bold transition-colors ${
                          isAlreadyHired
                            ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        {isAlreadyHired ? `Current ${c.role}` : `Hire ${c.role}`}
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredCandidates.length === 0 && (
                <div className="col-span-full py-8 text-center text-sm text-slate-400 border border-dashed border-white/10 rounded-lg">
                  No {COACH_ROLE_META[hireRoleFilter].title} candidates match your current filters.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STADIUM UPGRADES & BUILD NEW STADIUM */}
      {tab === 'STADIUM' && (
        <div className="space-y-6">
          {/* Current Stadium Showcase */}
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl bg-[#131A26] border border-white/10 overflow-hidden items-stretch">
            <div className="lg:col-span-5 relative min-h-[240px] bg-slate-900">
              <img
                src={team.stadium.imageUrl}
                alt={team.stadium.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-5">
                <span className="text-xs text-amber-400 font-semibold">Current Home Venue</span>
                <h2 className="font-display font-extrabold text-3xl text-white">{team.stadium.name}</h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {team.stadium.city} · {team.stadium.capacity.toLocaleString()} Seats · {team.stadium.roof} · {team.stadium.turf}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-400">Stadium Condition</span>
                  <div className="font-display font-bold text-2xl text-white tabular-nums">
                    {team.stadium.condition}%
                  </div>
                </div>
                <button
                  onClick={() => onUpgradeStadiumModule('repair')}
                  disabled={team.stadium.condition >= 100 || team.ownerFunds < 15}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-white"
                >
                  Renovate &amp; Repair ($15M)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['luxurySuitesLevel', 'Luxury Club Suites', 35, 'Boosts weekly suite revenue'],
                    ['scoreboardLevel', '4K Halo Scoreboard & Audio', 25, 'Boosts fan interest & noise'],
                    ['concessionsLevel', 'Concessions & Tailgate Plaza', 20, 'Increases per-fan spend'],
                    ['trainingFacilityLevel', 'Sports Science & Recovery Lab', 30, 'Improves player readiness'],
                  ] as const
                ).map(([key, title, cost, desc]) => {
                  const lvl = team.stadium[key];
                  return (
                    <div key={key} className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-white">{title}</span>
                          <span className="font-mono-tabular text-xs text-amber-400">Lvl {lvl}/5</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>
                      </div>
                      <button
                        onClick={() => onUpgradeStadiumModule(key)}
                        disabled={lvl >= 5 || team.ownerFunds < cost}
                        className="w-full py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-xs font-semibold"
                      >
                        {lvl >= 5 ? 'Max Level' : `Upgrade ($${cost}M)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Build Brand New Stadium */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-5">
            <div className="flex items-center gap-2">
              <Hammer className="w-5 h-5 text-amber-400" />
              <h2 className="font-display font-bold text-2xl text-white">Commission Brand-New Stadium</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {STADIUM_BLUEPRINTS.map((bp) => {
                const selected = selectedBlueprint.id === bp.id;
                return (
                  <button
                    key={bp.id}
                    onClick={() => {
                      setSelectedBlueprint(bp);
                      setNewRoof(bp.defaultRoof);
                      setNewTurf(bp.defaultTurf);
                    }}
                    className={`text-left rounded-xl overflow-hidden border transition-colors ${
                      selected ? 'border-amber-400 bg-[#1A2434]' : 'border-white/10 bg-[#0B0F17] hover:border-white/25'
                    }`}
                  >
                    <img
                      src={bp.imageUrl}
                      alt={bp.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover"
                    />
                    <div className="p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-white">{bp.title}</span>
                        <span className="font-mono-tabular text-xs text-amber-400">${bp.baseCost}M</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">{bp.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-white/10">
              <div>
                <label className="block text-xs text-slate-400 mb-1">New Stadium Name</label>
                <input
                  type="text"
                  value={newStadiumName}
                  onChange={(e) => setNewStadiumName(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Seating Capacity: <span className="font-mono-tabular text-white">{newCapacity.toLocaleString()}</span>
                </label>
                <input
                  type="range"
                  min={selectedBlueprint.minCapacity}
                  max={selectedBlueprint.maxCapacity}
                  step={1000}
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(Number(e.target.value))}
                  className="w-full accent-amber-500 mt-2"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Roof Configuration</label>
                <select
                  value={newRoof}
                  onChange={(e) => setNewRoof(e.target.value as 'Open-Air' | 'Retractable' | 'Fixed Dome')}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                >
                  <option value="Open-Air">Open-Air</option>
                  <option value="Retractable">Retractable</option>
                  <option value="Fixed Dome">Fixed Dome</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Playing Surface</label>
                <select
                  value={newTurf}
                  onChange={(e) => setNewTurf(e.target.value as 'Natural Grass' | 'FieldTurf')}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                >
                  <option value="Natural Grass">Natural Grass</option>
                  <option value="FieldTurf">FieldTurf</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-400">
                Total Construction Cost (50% Municipal Financing):{' '}
                <span className="font-mono-tabular font-bold text-white">
                  ${Math.round(buildNetCost * 0.5)}M Owner Share
                </span>
              </div>
              <button
                onClick={() =>
                  onBuildNewStadium({
                    name: newStadiumName.trim() || `${team.city} Stadium`,
                    style: selectedBlueprint.id,
                    capacity: newCapacity,
                    roof: newRoof,
                    turf: newTurf,
                    cost: Math.round(buildNetCost * 0.5),
                  })
                }
                disabled={team.ownerFunds < Math.round(buildNetCost * 0.5)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
              >
                <Building2 className="w-4 h-4" />
                Break Ground on New Stadium (${Math.round(buildNetCost * 0.5)}M)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RELOCATE FRANCHISE TO NON-NFL CITIES */}
      {tab === 'RELOCATE' && isNcaa && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
              NFL-Only Feature · Locked in NCAA Mode
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              Relocate Franchise Is Locked
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              You cannot relocate a college team. {team.city} {team.name} is an NCAA FBS collegiate program anchored to its university campus and conference footprint.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setTab('STADIUM')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              Upgrade Campus Stadium
            </button>
            <button
              onClick={() => setTab('COACHES')}
              className="px-4 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white"
            >
              Back to Coaches &amp; Staff
            </button>
          </div>
        </div>
      )}

      {tab === 'RELOCATE' && !isNcaa && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div>
              <h2 className="font-display font-bold text-2xl text-white">
                Major Cities With No NFL Franchise (16 Markets)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select an unserved US or international city to relocate your team, claim municipal stadium subsidies, and rebrand.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {RELOCATION_CITIES.map((c) => {
                const isSelected = selectedCity.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => selectRelocationCity(c)}
                    className={`text-left rounded-lg p-3.5 border transition-colors ${
                      isSelected ? 'bg-[#1A2434] border-amber-400' : 'bg-[#0B0F17] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-white">
                        {c.city}, {c.region}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-amber-400">{c.marketSize}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {c.population} · Demand {c.fanDemand}% · Subsidy +${c.stadiumSubsidy}M
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1.5 line-clamp-2">{c.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-400" />
              <h3 className="font-display font-bold text-2xl text-white">
                Relocation Plan: {selectedCity.city}
              </h3>
            </div>

            <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 grid grid-cols-3 gap-2 text-center text-xs font-mono-tabular">
              <div>
                <div className="text-slate-400">Reloc Fee</div>
                <div className="text-red-400 font-bold">-${selectedCity.relocationFee}M</div>
              </div>
              <div>
                <div className="text-slate-400">City Subsidy</div>
                <div className="text-emerald-400 font-bold">+${selectedCity.stadiumSubsidy}M</div>
              </div>
              <div>
                <div className="text-slate-400">Fan Demand</div>
                <div className="text-amber-400 font-bold">{selectedCity.fanDemand}%</div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Preset Brand Identities</label>
              <div className="grid grid-cols-2 gap-2">
                {selectedCity.suggestedIdentities.map((idOpt) => (
                  <button
                    key={idOpt.abbr}
                    onClick={() => {
                      setRelocName(idOpt.name);
                      setRelocAbbr(idOpt.abbr);
                      setRelocPrimary(idOpt.primaryColor);
                      setRelocSecondary(idOpt.secondaryColor);
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-[#0B0F17] border border-white/10 hover:border-amber-400 text-left"
                  >
                    <span
                      className="w-7 h-7 rounded flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
                      style={{ backgroundColor: idOpt.primaryColor }}
                    >
                      {idOpt.abbr}
                    </span>
                    <span className="text-xs font-semibold text-white">
                      {selectedCity.city} {idOpt.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Team Name</label>
                <input
                  type="text"
                  value={relocName}
                  onChange={(e) => setRelocName(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Scorebug Abbr</label>
                <input
                  type="text"
                  maxLength={4}
                  value={relocAbbr}
                  onChange={(e) => setRelocAbbr(e.target.value.toUpperCase())}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white font-mono-tabular uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Primary Color</label>
                <input
                  type="color"
                  value={relocPrimary}
                  onChange={(e) => setRelocPrimary(e.target.value)}
                  className="w-full h-9 rounded bg-[#0B0F17] border border-white/15 p-1"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Secondary Color</label>
                <input
                  type="color"
                  value={relocSecondary}
                  onChange={(e) => setRelocSecondary(e.target.value)}
                  className="w-full h-9 rounded bg-[#0B0F17] border border-white/15 p-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">New Stadium Name</label>
                <input
                  type="text"
                  value={relocStadiumName}
                  onChange={(e) => setRelocStadiumName(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Architecture</label>
                <select
                  value={relocStyle}
                  onChange={(e) => setRelocStyle(e.target.value as StadiumStyle)}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
                >
                  <option value="MODERN_DOME">Modern Retractable Dome</option>
                  <option value="CLASSIC_BOWL">Classic Open-Air Bowl</option>
                  <option value="WATERFRONT">Waterfront Arena</option>
                </select>
              </div>
            </div>

            <button
              onClick={() =>
                onRelocateTeam({
                  city: selectedCity,
                  newName: relocName.trim() || 'Monarchs',
                  newAbbr: relocAbbr.trim() || 'NEW',
                  primaryColor: relocPrimary,
                  secondaryColor: relocSecondary,
                  newStadiumName: relocStadiumName.trim() || `${selectedCity.city} Stadium`,
                  stadiumStyle: relocStyle,
                })
              }
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              Approve &amp; Relocate to {selectedCity.city}
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: FINANCES & PRICING */}
      {tab === 'FINANCES' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-5">
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              <h2 className="font-display font-bold text-2xl text-white">Ticket &amp; Concession Pricing</h2>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Average Ticket Price</span>
                <span className="font-mono-tabular font-bold text-white">${team.ticketPrice}</span>
              </div>
              <input
                type="range"
                min={65}
                max={260}
                step={5}
                value={team.ticketPrice}
                onChange={(e) => onUpdatePricing(Number(e.target.value), team.concessionPrice)}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Concession Bundle Price</span>
                <span className="font-mono-tabular font-bold text-white">${team.concessionPrice}</span>
              </div>
              <input
                type="range"
                min={12}
                max={48}
                step={2}
                value={team.concessionPrice}
                onChange={(e) => onUpdatePricing(team.ticketPrice, Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <h2 className="font-display font-bold text-2xl text-white">Projected Home Game P&amp;L</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Projected Attendance</span>
                <span className="font-mono-tabular text-white">
                  {estimatedWeeklyAttendance.toLocaleString()} / {team.stadium.capacity.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Estimated Home Gate + Suites</span>
                <span className="font-mono-tabular text-emerald-400 font-semibold">+${weeklyGameRevenue}M / game</span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/5">
                <span className="text-slate-400">Front Office &amp; Coaching Staff Payroll</span>
                <span className="font-mono-tabular text-slate-300">
                  -${totalStaffPayroll.toFixed(1)}M / yr
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-400">Owner Liquid Reserves</span>
                <span className="font-mono-tabular text-white font-bold">${team.ownerFunds.toFixed(0)}M</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SELL FRANCHISE TO BILLIONAIRE BUYERS */}
      {tab === 'SELL_FRANCHISE' && isNcaa && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
              NFL-Only Feature · Locked in NCAA Mode
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white">
              Sell Franchise Is Locked
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              NCAA college football programs cannot be sold to private billionaire buyers or pro franchise ownership groups. Use Front Office &amp; Coaches, Stadium Upgrades, or Pricing &amp; Finances to run {team.city} {team.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setTab('COACHES')}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              Manage Coaching Staff
            </button>
            <button
              onClick={() => setTab('FINANCES')}
              className="px-4 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white"
            >
              View Ticket Finances
            </button>
          </div>
        </div>
      )}

      {tab === 'SELL_FRANCHISE' && !isNcaa && (
        <div className="space-y-6">
          {/* Executive Boardroom Showcase */}
          <div className="relative rounded-xl bg-[#0D131D] border border-amber-500/30 overflow-hidden">
            <img
              src={OWNER_BOARDROOM_IMAGE}
              alt="NFL Owners Franchise Valuation Boardroom"
              referrerPolicy="no-referrer"
              className="w-full h-44 sm:h-48 object-cover opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B1018] via-[#0B1018]/85 to-transparent p-6 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
                  <Briefcase className="w-3.5 h-3.5" />
                  NFL FINANCE COMMITTEE · FRANCHISE ACQUISITION DESK
                </div>
                <h2 className="font-display font-extrabold text-3xl text-white mt-1">
                  Sell {team.city} {team.name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Accept an offer from a vetted billionaire buyer below. Immediately after closing, choose whether to buy an expansion team, join another club&apos;s ownership group, or retire from the league.
                </p>
              </div>
              <div className="rounded-xl bg-[#090D14]/90 border border-white/10 px-5 py-3 text-right">
                <div className="text-xs text-slate-400">Appraised Market Value ({team.ownershipSharePct ?? 100}% Stake)</div>
                <div className="font-display font-extrabold text-3xl text-amber-400 tabular-nums">
                  ${((franchiseValuationB * (team.ownershipSharePct ?? 100)) / 100).toFixed(2)}B
                </div>
                {ownerCareer.personalWealthB > 0 && (
                  <div className="text-[11px] font-mono-tabular text-emerald-400 mt-0.5">
                    Current Personal Wealth: ${ownerCareer.personalWealthB.toFixed(2)}B
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Billionaire Bidders Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BILLIONAIRE_BUYERS.map((buyer) => {
              const stakeRatio = (team.ownershipSharePct ?? 100) / 100;
              const bidPriceB = Number((franchiseValuationB * buyer.bidMultiplier * stakeRatio).toFixed(2));
              const premiumPct = Math.round((buyer.bidMultiplier - 1) * 100);
              const isConfirming = confirmBuyerId === buyer.id;

              return (
                <div
                  key={buyer.id}
                  className="rounded-xl bg-[#111722] border border-white/10 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-2xl text-white leading-tight">
                          {buyer.name}
                        </h3>
                        <div className="text-xs text-amber-400 font-medium mt-0.5">{buyer.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {buyer.industry} · {buyer.headquarters}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-slate-400">Offer Price</div>
                        <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
                          ${bidPriceB.toFixed(2)}B
                        </div>
                        <div className="text-[11px] font-mono-tabular text-emerald-300">
                          +{premiumPct}% Above Appraisal
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{buyer.pitch}</p>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Buyer Net Worth</span>
                        <span className="font-mono-tabular font-semibold text-white">
                          ${buyer.netWorthB.toFixed(1)}B
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">League Pledge</span>
                        <span className="text-slate-200 font-medium">{buyer.relocationCommitment}</span>
                      </div>
                    </div>
                  </div>

                  {isConfirming ? (
                    <div className="rounded-lg bg-amber-500/10 border border-amber-400/40 p-3 space-y-2.5">
                      <div className="text-xs text-amber-200 font-medium">
                        Confirm binding sale of {team.city} {team.name} to {buyer.name} for{' '}
                        <span className="font-mono-tabular font-bold">${bidPriceB.toFixed(2)}B</span>?
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmBuyerId(null);
                            onSellFranchise(buyer, bidPriceB);
                          }}
                          className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Sign &amp; Close Sale (${bidPriceB.toFixed(2)}B)
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBuyerId(null)}
                          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmBuyerId(buyer.id)}
                      className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Accept ${bidPriceB.toFixed(2)}B Bid &amp; Sell Franchise
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
