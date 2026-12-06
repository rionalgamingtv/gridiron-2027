import React, { useState } from 'react';
import { Building2, DollarSign, Hammer, MapPin, UserCheck, UserX } from 'lucide-react';
import {
  AVAILABLE_COACHES,
  RELOCATION_CITIES,
  STADIUM_BLUEPRINTS,
} from '../data/nfl2026Teams';
import { Coach, CoachRole, RelocationCity, StadiumStyle, Team } from '../types/nfl';

interface OwnerModeViewProps {
  team: Team;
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
}

type OwnerTab = 'FINANCES' | 'COACHES' | 'STADIUM' | 'RELOCATE';

export const OwnerModeView: React.FC<OwnerModeViewProps> = ({
  team,
  onUpdatePricing,
  onFireCoach,
  onHireCoach,
  onUpgradeStadiumModule,
  onBuildNewStadium,
  onRelocateTeam,
}) => {
  const [tab, setTab] = useState<OwnerTab>('COACHES');
  const [hireRoleFilter, setHireRoleFilter] = useState<CoachRole>('HC');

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
      {/* Owner Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            Owner Front Office: {team.city} {team.name}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Hire &amp; fire coaches, upgrade or build new stadiums, manage ticket pricing, or relocate to non-NFL cities.
          </p>
        </div>

        <div className="rounded-xl bg-[#131A26] border border-white/10 px-5 py-3 flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Owner Funds</div>
            <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
              ${team.ownerFunds.toFixed(0)}M
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Fan Interest</div>
            <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums">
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
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10 w-fit">
        {(
          [
            ['COACHES', 'Hire & Fire Coaches'],
            ['STADIUM', 'Stadium & New Build'],
            ['RELOCATE', 'Relocate Franchise (16 Cities)'],
            ['FINANCES', 'Pricing & Finances'],
          ] as [OwnerTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: HIRE & FIRE COACHES */}
      {tab === 'COACHES' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['hc', 'oc', 'dc'] as const).map((slot) => {
              const coach = team.coaches[slot];
              const isVacant = coach.name === 'Vacant (Interim)';
              return (
                <div key={slot} className="rounded-xl bg-[#131A26] border border-white/10 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-tabular text-amber-400 font-semibold">
                        {coach.role === 'HC' ? 'Head Coach' : coach.role === 'OC' ? 'Offensive Coordinator' : 'Defensive Coordinator'}
                      </span>
                      <span className="font-display font-extrabold text-2xl text-white tabular-nums">
                        {coach.ovr} OVR
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-2xl text-white mt-1">{coach.name}</h3>
                    <div className="text-xs text-slate-400 mt-1">
                      Scheme: {coach.scheme} · Specialty: {coach.specialty}
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-300 mt-2">
                      ${coach.salary.toFixed(1)}M / yr · {coach.yearsLeft} yrs left
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-white/10">
                    {!isVacant && (
                      <button
                        onClick={() => {
                          onFireCoach(coach.role);
                          setHireRoleFilter(coach.role);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-semibold"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Fire (${(coach.salary * 0.5).toFixed(1)}M Buyout)
                      </button>
                    )}
                    <button
                      onClick={() => setHireRoleFilter(coach.role)}
                      className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                    >
                      Browse {coach.role} Market
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Coaching Market */}
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-2xl text-white">Coaching Candidates Market</h2>
                <p className="text-xs text-slate-400">
                  Hiring a new coach immediately replaces the current staff member in that role and updates team ratings.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-white/10 text-xs">
                {(['HC', 'OC', 'DC'] as CoachRole[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setHireRoleFilter(r)}
                    className={`px-3 py-1 rounded font-medium ${
                      hireRoleFilter === r ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {AVAILABLE_COACHES.filter((c) => c.role === hireRoleFilter).map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{c.name}</span>
                      <span className="font-mono-tabular font-bold text-amber-400">{c.ovr} OVR</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      Age {c.age} · {c.scheme}
                    </div>
                    <div className="text-xs text-slate-300 mt-1">{c.specialty}</div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <span className="text-xs font-mono-tabular text-slate-300">
                      ${c.salary.toFixed(1)}M/yr · {c.yearsLeft}Y
                    </span>
                    <button
                      onClick={() => onHireCoach(c)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Hire {c.role}
                    </button>
                  </div>
                </div>
              ))}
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
      {tab === 'RELOCATE' && (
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
                <span className="text-slate-400">Coaching Staff Annual Payroll</span>
                <span className="font-mono-tabular text-slate-300">
                  -${(team.coaches.hc.salary + team.coaches.oc.salary + team.coaches.dc.salary).toFixed(1)}M / yr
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
    </div>
  );
};
