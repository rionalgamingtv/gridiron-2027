import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Globe2, Palette, PlusCircle, Rocket, Trash2 } from 'lucide-react';
import { RELOCATION_CITIES } from '../data/nfl2026Teams';
import {
  Conference,
  Division,
  PendingExpansion,
  RelocationCity,
  StadiumStyle,
  Team,
} from '../types/nfl';
import { CreateTeamBuilder } from './CreateTeamBuilder';

interface ExpansionHubViewProps {
  teams: Team[];
  seasonYear: number;
  currentWeek: number;
  pendingExpansions: PendingExpansion[];
  onAddExpansionNow: (spec: PendingExpansion, takeControl: boolean) => void;
  onScheduleExpansion: (spec: PendingExpansion) => void;
  onActivateScheduledNow: (pendingId: string, takeControl: boolean) => void;
  onCancelScheduled: (pendingId: string) => void;
}

export const ExpansionHubView: React.FC<ExpansionHubViewProps> = ({
  teams,
  seasonYear,
  currentWeek,
  pendingExpansions,
  onAddExpansionNow,
  onScheduleExpansion,
  onActivateScheduledNow,
  onCancelScheduled,
}) => {
  const activeCitySet = useMemo(() => {
    const s = new Set<string>();
    teams.forEach((t) => s.add(t.city.toLowerCase()));
    pendingExpansions.forEach((p) => s.add(p.city.toLowerCase()));
    return s;
  }, [teams, pendingExpansions]);

  const initialCity = useMemo(
    () => RELOCATION_CITIES.find((c) => !activeCitySet.has(c.city.toLowerCase())) ?? RELOCATION_CITIES[0],
    [activeCitySet]
  );

  const [selectedCity, setSelectedCity] = useState<RelocationCity>(initialCity);
  const [selectedIdentityIdx, setSelectedIdentityIdx] = useState<number>(0);
  const [teamName, setTeamName] = useState<string>(initialCity.suggestedIdentities[0].name);
  const [abbr, setAbbr] = useState<string>(initialCity.suggestedIdentities[0].abbr);
  const [primaryColor, setPrimaryColor] = useState<string>(initialCity.suggestedIdentities[0].primaryColor);
  const [secondaryColor, setSecondaryColor] = useState<string>(initialCity.suggestedIdentities[0].secondaryColor);
  const [conference, setConference] = useState<Conference>('AFC');
  const [division, setDivision] = useState<Division>('South');
  const [stadiumName, setStadiumName] = useState<string>(`${initialCity.city} Founders Field`);
  const [stadiumStyle, setStadiumStyle] = useState<StadiumStyle>('MODERN_DOME');

  // Official NFL Entry Timing: 0 = Immediate (current season), 1/2/3 = Future offseason year
  const [builderMode, setBuilderMode] = useState<'PRESET' | 'CUSTOM'>('PRESET');
  const [entryMode, setEntryMode] = useState<'NOW' | 'FUTURE'>('NOW');
  const [futureYearOffset, setFutureYearOffset] = useState<number>(1);
  const [takeControlOnJoin, setTakeControlOnJoin] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  const handleCitySelect = (c: RelocationCity) => {
    setSelectedCity(c);
    setSelectedIdentityIdx(0);
    const first = c.suggestedIdentities[0];
    setTeamName(first.name);
    setAbbr(first.abbr);
    setPrimaryColor(first.primaryColor);
    setSecondaryColor(first.secondaryColor);
    setStadiumName(`${c.city} National Stadium`);
  };

  const handleIdentitySelect = (idx: number) => {
    const idOpt = selectedCity.suggestedIdentities[idx];
    if (!idOpt) return;
    setSelectedIdentityIdx(idx);
    setTeamName(idOpt.name);
    setAbbr(idOpt.abbr);
    setPrimaryColor(idOpt.primaryColor);
    setSecondaryColor(idOpt.secondaryColor);
  };

  const cityTaken = activeCitySet.has(selectedCity.city.toLowerCase());
  const expansionTeamsActive = teams.filter((t) => t.isExpansion);

  const handleSubmit = () => {
    if (cityTaken) return;
    const targetYear = entryMode === 'NOW' ? seasonYear : seasonYear + futureYearOffset;
    const spec: PendingExpansion = {
      id: `pending_exp_${Date.now().toString(36)}`,
      city: selectedCity.city,
      region: selectedCity.region,
      teamName: teamName.trim() || selectedCity.suggestedIdentities[0].name,
      abbr: abbr.trim().toUpperCase() || selectedCity.suggestedIdentities[0].abbr,
      primaryColor,
      secondaryColor,
      conference,
      division,
      stadiumName: stadiumName.trim() || `${selectedCity.city} Stadium`,
      stadiumStyle,
      entrySeasonYear: targetYear,
      fanDemand: selectedCity.fanDemand,
      marketSize: selectedCity.marketSize,
    };

    if (entryMode === 'NOW') {
      onAddExpansionNow(spec, takeControlOnJoin);
      setToast(`${spec.city} ${spec.teamName} (${spec.abbr}) officially admitted to the NFL for ${seasonYear}!`);
    } else {
      onScheduleExpansion(spec);
      setToast(
        `${spec.city} ${spec.teamName} approved! Scheduled to officially join the NFL in the ${targetYear}–${targetYear + 1} season.`
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            NFL League Expansion Commission
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Create new expansion franchises with custom names and divisions, and choose when they officially enter the NFL.
          </p>
        </div>

        <div className="rounded-xl bg-[#131A26] border border-white/10 px-5 py-3 flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Active NFL Teams</div>
            <div className="font-display font-extrabold text-2xl text-white tabular-nums">{teams.length}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Expansion Added</div>
            <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
              {expansionTeamsActive.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Scheduled Future</div>
            <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums">
              {pendingExpansions.length}
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/35 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Switcher: Preset Markets vs Custom Create-A-Team */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10 w-fit">
        <button
          type="button"
          onClick={() => setBuilderMode('PRESET')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            builderMode === 'PRESET' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Globe2 className="w-3.5 h-3.5" />
          Curated Markets (16 Cities)
        </button>
        <button
          type="button"
          onClick={() => setBuilderMode('CUSTOM')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            builderMode === 'CUSTOM' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          Create-A-Team Studio (City · State · Colors)
        </button>
      </div>

      {builderMode === 'CUSTOM' ? (
        <CreateTeamBuilder
          existingTeams={teams}
          pendingExpansions={pendingExpansions}
          seasonYear={seasonYear}
          currentWeek={currentWeek}
          mode="EXPANSION_HUB"
          onCreateTeam={({ spec, entryMode: em, takeControl }) => {
            if (em === 'NOW') {
              onAddExpansionNow(spec, takeControl);
              setToast(`${spec.city}, ${spec.region} ${spec.teamName} (${spec.abbr}) officially joined the NFL!`);
            } else {
              onScheduleExpansion(spec);
              setToast(`${spec.city} ${spec.teamName} scheduled to enter in ${spec.entrySeasonYear}–${spec.entrySeasonYear + 1}!`);
            }
          }}
        />
      ) : (
      /* Main Grid */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Non-NFL City Selection */}
        <div className="lg:col-span-6 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-2xl text-white">1. Select Expansion Market</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
            {RELOCATION_CITIES.map((c) => {
              const isSelected = selectedCity.id === c.id;
              const alreadyInLeague = activeCitySet.has(c.city.toLowerCase());
              return (
                <button
                  key={c.id}
                  onClick={() => handleCitySelect(c)}
                  className={`text-left rounded-lg p-3 border transition-colors ${
                    isSelected
                      ? 'bg-[#1A2434] border-amber-400'
                      : alreadyInLeague
                        ? 'bg-[#0B0F17]/50 border-white/5 opacity-60'
                        : 'bg-[#0B0F17] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-white truncate">
                      {c.city}, {c.region}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-amber-400 shrink-0">
                      {alreadyInLeague ? 'IN NFL' : c.marketSize}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {c.population} · Demand {c.fanDemand}%
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 truncate">
                    Names: {c.suggestedIdentities.map((i) => i.name).join(' · ')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Name Choices, Division, and Entry Timing */}
        <div className="lg:col-span-6 rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-2xl text-white">
              2. Franchise Identity &amp; Entry Timing
            </h2>
            <div
              className="px-3 py-1 rounded font-display font-bold text-sm text-white border border-white/15"
              style={{ backgroundColor: primaryColor }}
            >
              {abbr} · {selectedCity.city} {teamName}
            </div>
          </div>

          {/* Appropriate Name Choices */}
          <div>
            <label className="block text-xs text-slate-400 mb-2">
              Choose an Expansion Name for {selectedCity.city} (or customize below)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {selectedCity.suggestedIdentities.map((idOpt, idx) => (
                <button
                  key={idOpt.abbr}
                  onClick={() => handleIdentitySelect(idx)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                    selectedIdentityIdx === idx && teamName === idOpt.name
                      ? 'bg-[#1D283A] border-amber-400'
                      : 'bg-[#0B0F17] border-white/10 hover:border-white/25'
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
                    style={{ backgroundColor: idOpt.primaryColor }}
                  >
                    {idOpt.abbr}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{idOpt.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {selectedCity.city} {idOpt.name}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Name, Abbr, Colors */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs text-slate-400 mb-1">Team Name</label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Abbr</label>
              <input
                type="text"
                maxLength={4}
                value={abbr}
                onChange={(e) => setAbbr(e.target.value.toUpperCase())}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white font-mono-tabular uppercase"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Primary</label>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-full h-9 rounded bg-[#0B0F17] border border-white/15 p-1"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Secondary</label>
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="w-full h-9 rounded bg-[#0B0F17] border border-white/15 p-1"
              />
            </div>
          </div>

          {/* Division & Stadium */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Conference</label>
              <select
                value={conference}
                onChange={(e) => setConference(e.target.value as Conference)}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
              >
                <option value="AFC">AFC</option>
                <option value="NFC">NFC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Division</label>
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value as Division)}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
              >
                <option value="East">East</option>
                <option value="North">North</option>
                <option value="South">South</option>
                <option value="West">West</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs text-slate-400 mb-1">Stadium Style</label>
              <select
                value={stadiumStyle}
                onChange={(e) => setStadiumStyle(e.target.value as StadiumStyle)}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
              >
                <option value="MODERN_DOME">Modern Dome</option>
                <option value="CLASSIC_BOWL">Classic Bowl</option>
                <option value="WATERFRONT">Waterfront</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Expansion Stadium Name</label>
            <input
              type="text"
              value={stadiumName}
              onChange={(e) => setStadiumName(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
            />
          </div>

          {/* WHEN TO OFFICIALLY ADD TO THE NFL */}
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <CalendarClock className="w-4 h-4" />
              <span>3. Choose Official NFL Entry Timing</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => setEntryMode('NOW')}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  entryMode === 'NOW'
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-[#131A26] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold">Add Immediately ({seasonYear})</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  {currentWeek <= 18
                    ? `Joins Week ${currentWeek} immediately with Expansion Draft roster`
                    : 'Joins league roster immediately ahead of next season'}
                </div>
              </button>

              <button
                onClick={() => setEntryMode('FUTURE')}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  entryMode === 'FUTURE'
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-[#131A26] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold">Schedule Future Season Entry</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Approve now and enter officially on Opening Day of a future season
                </div>
              </button>
            </div>

            {entryMode === 'FUTURE' && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[1, 2, 3].map((offset) => {
                  const yr = seasonYear + offset;
                  return (
                    <button
                      key={offset}
                      onClick={() => setFutureYearOffset(offset)}
                      className={`py-2 px-3 rounded-lg text-xs font-mono-tabular border ${
                        futureYearOffset === offset
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                          : 'bg-[#131A26] border-white/10 text-slate-300'
                      }`}
                    >
                      {yr}–{yr + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {entryMode === 'NOW' && (
              <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={takeControlOnJoin}
                  onChange={(e) => setTakeControlOnJoin(e.target.checked)}
                  className="accent-amber-500 rounded"
                />
                <span>Take over as Owner &amp; Head Coach of this expansion team immediately</span>
              </label>
            )}
          </div>

          {cityTaken && (
            <div className="text-xs text-red-400">
              {selectedCity.city} already has an active or scheduled NFL franchise. Choose another market above.
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={cityTaken}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            {entryMode === 'NOW'
              ? `Officially Add ${selectedCity.city} ${teamName} Now`
              : `Approve & Schedule ${selectedCity.city} ${teamName} for ${seasonYear + futureYearOffset}`}
          </button>
        </div>
      </div>
      )}

      {/* Scheduled Future Expansions & Active Expansion Franchises */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
          <h3 className="font-display font-bold text-xl text-white">
            Scheduled Expansion Pipeline ({pendingExpansions.length})
          </h3>
          {pendingExpansions.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              No future expansion franchises queued. Schedule one above to automatically debut in a future NFL season.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingExpansions.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-xs text-white"
                      style={{ backgroundColor: p.primaryColor }}
                    >
                      {p.abbr}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {p.city} {p.teamName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.conference} {p.division} · Official Entry: <span className="text-amber-400">{p.entrySeasonYear}–{p.entrySeasonYear + 1}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onActivateScheduledNow(p.id, true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      Add Now
                    </button>
                    <button
                      onClick={() => onCancelScheduled(p.id)}
                      className="p-1.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300"
                      title="Cancel Scheduled Expansion"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#131A26] border border-white/10 p-5 space-y-3">
          <h3 className="font-display font-bold text-xl text-white">
            Active Expansion Franchises ({expansionTeamsActive.length})
          </h3>
          {expansionTeamsActive.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              No expansion franchises have entered the league yet. Add one immediately above to expand beyond 32 teams.
            </p>
          ) : (
            <div className="space-y-2.5">
              {expansionTeamsActive.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-xs text-white"
                      style={{ backgroundColor: t.primaryColor }}
                    >
                      {t.abbr}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {t.city} {t.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {t.conference} {t.division} · {t.stadium.name} · Joined {t.joinedSeasonYear ?? seasonYear}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-white">
                    {t.wins}-{t.losses}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
