import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, Palette, PlusCircle, Shield } from 'lucide-react';
import { CREATE_TEAM_STUDIO_IMAGE, US_STATES_AND_REGIONS } from '../data/nfl2026Teams';
import { Conference, Division, PendingExpansion, StadiumStyle, Team } from '../types/nfl';

export interface CreateTeamFormResult {
  spec: PendingExpansion;
  entryMode: 'NOW' | 'FUTURE';
  takeControl: boolean;
}

interface CreateTeamBuilderProps {
  existingTeams: Team[];
  pendingExpansions?: PendingExpansion[];
  seasonYear: number;
  currentWeek: number;
  mode: 'EXPANSION_HUB' | 'POST_SALE_EXPANSION' | 'QUICK_CREATE';
  expansionFeeB?: number;
  personalWealthB?: number;
  submitLabel?: string;
  onCreateTeam: (result: CreateTeamFormResult) => void;
  onCancel?: () => void;
}

const COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Obsidian & Gold', primary: '#111827', secondary: '#F59E0B' },
  { label: 'Midnight & Cyan', primary: '#0F172A', secondary: '#22D3EE' },
  { label: 'Crimson & Steel', primary: '#991B1B', secondary: '#CBD5E1' },
  { label: 'Emerald & Copper', primary: '#064E3B', secondary: '#EA580C' },
  { label: 'Royal & Volt', primary: '#1E3A8A', secondary: '#A3E635' },
  { label: 'Imperial & Gold', primary: '#4C1D95', secondary: '#FACC15' },
  { label: 'Teal & Coral', primary: '#0F766E', secondary: '#FB7185' },
  { label: 'Burnt Orange & Navy', primary: '#9A3412', secondary: '#1E293B' },
];

export const CreateTeamBuilder: React.FC<CreateTeamBuilderProps> = ({
  existingTeams,
  pendingExpansions = [],
  seasonYear,
  currentWeek,
  mode,
  expansionFeeB,
  personalWealthB,
  submitLabel,
  onCreateTeam,
  onCancel,
}) => {
  const [city, setCity] = useState('Austin');
  const [state, setState] = useState('Texas');
  const [customStateMode, setCustomStateMode] = useState(false);
  const [teamName, setTeamName] = useState('Monarchs');
  const [abbr, setAbbr] = useState('ATX');
  const [primaryColor, setPrimaryColor] = useState('#0F172A');
  const [secondaryColor, setSecondaryColor] = useState('#F59E0B');
  const [conference, setConference] = useState<Conference>('AFC');
  const [division, setDivision] = useState<Division>('South');
  const [stadiumName, setStadiumName] = useState('Austin Apex Stadium');
  const [stadiumStyle, setStadiumStyle] = useState<StadiumStyle>('MODERN_DOME');

  const [entryMode, setEntryMode] = useState<'NOW' | 'FUTURE'>('NOW');
  const [futureYearOffset, setFutureYearOffset] = useState<number>(1);
  const [takeControl, setTakeControl] = useState<boolean>(true);

  const duplicateCheck = useMemo(() => {
    const cleanCity = city.trim().toLowerCase();
    const cleanName = teamName.trim().toLowerCase();
    const cleanAbbr = abbr.trim().toUpperCase();
    const matchTeam = existingTeams.find(
      (t) =>
        (t.city.toLowerCase() === cleanCity && t.name.toLowerCase() === cleanName) ||
        t.abbr.toUpperCase() === cleanAbbr
    );
    const matchPending = pendingExpansions.find(
      (p) =>
        (p.city.toLowerCase() === cleanCity && p.teamName.toLowerCase() === cleanName) ||
        p.abbr.toUpperCase() === cleanAbbr
    );
    if (matchTeam) {
      return `${matchTeam.city} ${matchTeam.name} (${matchTeam.abbr}) already uses this brand or abbreviation.`;
    }
    if (matchPending) {
      return `${matchPending.city} ${matchPending.teamName} (${matchPending.abbr}) is already scheduled.`;
    }
    return null;
  }, [city, teamName, abbr, existingTeams, pendingExpansions]);

  const insufficientFunds =
    typeof expansionFeeB === 'number' &&
    typeof personalWealthB === 'number' &&
    personalWealthB < expansionFeeB;

  const canSubmit =
    city.trim().length >= 2 &&
    state.trim().length >= 2 &&
    teamName.trim().length >= 2 &&
    abbr.trim().length >= 2 &&
    !duplicateCheck &&
    !insufficientFunds;

  const handleCityChange = (val: string) => {
    setCity(val);
    if (stadiumName.endsWith('Apex Stadium') || stadiumName.trim() === '') {
      setStadiumName(`${val.trim() || 'Metro'} Apex Stadium`);
    }
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    const cleanCity = city.trim();
    const cleanState = state.trim();
    const cleanName = teamName.trim();
    const cleanAbbr = abbr.trim().toUpperCase().slice(0, 4);
    const targetYear =
      mode === 'EXPANSION_HUB' && entryMode === 'FUTURE' ? seasonYear + futureYearOffset : seasonYear;

    const spec: PendingExpansion = {
      id: `custom_team_${Date.now().toString(36)}`,
      city: cleanCity,
      region: cleanState,
      teamName: cleanName,
      abbr: cleanAbbr,
      primaryColor,
      secondaryColor,
      conference,
      division,
      stadiumName: stadiumName.trim() || `${cleanCity} Stadium`,
      stadiumStyle,
      entrySeasonYear: targetYear,
      fanDemand: 90,
      marketSize: 'Custom',
    };

    onCreateTeam({
      spec,
      entryMode: mode === 'EXPANSION_HUB' ? entryMode : 'NOW',
      takeControl: mode === 'EXPANSION_HUB' ? takeControl : true,
    });
  };

  return (
    <div className="rounded-xl bg-[#111722] border border-white/10 overflow-hidden">
      {/* Madden 27 Create-A-Team Studio Header */}
      <div className="relative h-36 sm:h-40 bg-[#080C12] overflow-hidden border-b border-white/10">
        <img
          src={CREATE_TEAM_STUDIO_IMAGE}
          alt="Create-A-Team Uniform and Helmet Studio"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090D14] via-[#090D14]/80 to-transparent p-5 flex flex-col justify-end">
          <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-amber-400 font-semibold">
            MADDEN 27 BRANDING SUITE · CREATE-A-TEAM
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
                {city.trim() || 'City'} {teamName.trim() || 'Team Name'}
              </h2>
              <p className="text-xs text-slate-300">
                {state.trim() || 'State'} · {conference} {division} · {stadiumName.trim() || 'New Stadium'}
              </p>
            </div>
            {typeof expansionFeeB === 'number' && (
              <div className="text-right font-mono-tabular">
                <div className="text-[11px] text-slate-400">Expansion Franchise Fee</div>
                <div className="text-lg font-extrabold text-amber-400">${expansionFeeB.toFixed(2)}B</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Live Helmet, Jersey & Broadcast Scorebug Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div
            className="rounded-xl p-5 border border-white/10 flex flex-col items-center justify-between gap-5 min-h-[270px]"
            style={{
              background: `radial-gradient(circle at 50% 25%, ${primaryColor}55, #090D14 75%)`,
            }}
          >
            <div className="w-full flex items-center justify-between text-xs font-mono-tabular text-slate-300">
              <span>LIVE UNIFORM PREVIEW</span>
              <span className="font-bold text-white">{abbr.toUpperCase() || 'NEW'}</span>
            </div>

            {/* SVG Helmet + Pro Jersey */}
            <div className="flex items-center justify-center gap-6 py-2">
              {/* Pro Helmet SVG */}
              <svg width="112" height="96" viewBox="0 0 112 96" aria-label="Team Helmet Preview">
                <defs>
                  <linearGradient id="helmetShine" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
                    <stop offset="55%" stopColor="#ffffff" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {/* Shell */}
                <path
                  d="M20 56 C18 28, 40 12, 66 14 C86 16, 98 30, 96 52 L92 66 L76 68 L74 56 C65 56, 56 62, 54 74 L30 74 Z"
                  fill={primaryColor}
                  stroke={secondaryColor}
                  strokeWidth="3"
                />
                {/* Center Stripe */}
                <path
                  d="M44 15 C54 13, 66 14, 74 18 L68 25 C58 22, 48 22, 40 24 Z"
                  fill={secondaryColor}
                />
                {/* Shine */}
                <path
                  d="M24 48 C24 26, 44 16, 66 18 C78 19, 88 26, 90 38"
                  fill="none"
                  stroke="url(#helmetShine)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                {/* Emblem */}
                <circle cx="52" cy="40" r="11" fill={secondaryColor} />
                <text
                  x="52"
                  y="44"
                  textAnchor="middle"
                  fill={primaryColor}
                  fontSize="9"
                  fontWeight="800"
                  fontFamily="sans-serif"
                >
                  {(abbr.trim().toUpperCase() || 'NFL').slice(0, 3)}
                </text>
                {/* Facemask */}
                <path
                  d="M78 52 L98 52 M77 60 L99 60 M76 68 L95 68 M95 48 L95 72"
                  stroke="#CBD5E1"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>

              {/* Pro Jersey SVG */}
              <svg width="108" height="104" viewBox="0 0 108 104" aria-label="Team Jersey Preview">
                <path
                  d="M26 14 L42 10 Q54 18 66 10 L82 14 L98 32 L84 44 L78 36 L78 94 L30 94 L30 36 L24 44 L10 32 Z"
                  fill={primaryColor}
                  stroke={secondaryColor}
                  strokeWidth="2.5"
                />
                {/* Collar trim */}
                <path d="M40 11 Q54 22 68 11" fill="none" stroke={secondaryColor} strokeWidth="3.5" />
                {/* Shoulder Stripes */}
                <rect x="16" y="28" width="12" height="5" rx="1" fill={secondaryColor} transform="rotate(-35 22 30)" />
                <rect x="80" y="28" width="12" height="5" rx="1" fill={secondaryColor} transform="rotate(35 86 30)" />
                {/* Jersey Number */}
                <text
                  x="54"
                  y="68"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  stroke={secondaryColor}
                  strokeWidth="1.2"
                  fontSize="28"
                  fontWeight="900"
                  fontFamily="sans-serif"
                >
                  27
                </text>
              </svg>
            </div>

            {/* Broadcast Scorebug Strip Preview */}
            <div className="w-full rounded-lg bg-[#080C12] border border-white/10 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded flex items-center justify-center font-display font-extrabold text-xs text-white border"
                    style={{ backgroundColor: primaryColor, borderColor: secondaryColor }}
                  >
                    {(abbr.trim().toUpperCase() || 'NEW').slice(0, 4)}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">
                      {city.trim() || 'City'} {teamName.trim() || 'Team'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {state.trim() || 'State'} · {conference} {division}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-sm border border-white/20"
                    style={{ backgroundColor: primaryColor }}
                    title="Primary Color"
                  />
                  <span
                    className="w-4 h-4 rounded-sm border border-white/20"
                    style={{ backgroundColor: secondaryColor }}
                    title="Secondary Color"
                  />
                </div>
              </div>
              <div className="h-1.5 w-full" style={{ backgroundColor: secondaryColor }} />
            </div>
          </div>

          {/* Preset Swatches */}
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Palette className="w-3.5 h-3.5 text-amber-400" />
              Quick Pro Color Combos
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
              {COLOR_PRESETS.map((preset) => {
                const active =
                  primaryColor.toLowerCase() === preset.primary.toLowerCase() &&
                  secondaryColor.toLowerCase() === preset.secondary.toLowerCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setPrimaryColor(preset.primary);
                      setSecondaryColor(preset.secondary);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors ${
                      active
                        ? 'bg-[#172133] border-amber-400 text-white'
                        : 'bg-[#111722] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="flex shrink-0">
                      <span
                        className="w-3 h-3 rounded-l-sm"
                        style={{ backgroundColor: preset.primary }}
                      />
                      <span
                        className="w-3 h-3 rounded-r-sm"
                        style={{ backgroundColor: preset.secondary }}
                      />
                    </span>
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: City, State, Team Name, Colors, Division & Stadium Form */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-slate-400 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => handleCityChange(e.target.value)}
                placeholder="e.g. Austin, Portland, San Diego"
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">State / Region</label>
                <button
                  type="button"
                  onClick={() => setCustomStateMode((prev) => !prev)}
                  className="text-[11px] text-amber-400 hover:text-amber-300"
                >
                  {customStateMode ? 'Select from List' : 'Custom Region'}
                </button>
              </div>
              {customStateMode ? (
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Enter state or country"
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              ) : (
                <select
                  value={US_STATES_AND_REGIONS.includes(state) ? state : US_STATES_AND_REGIONS[0]}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {US_STATES_AND_REGIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Team Name</label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Monarchs, Outlaws, Timberwolves"
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Scorebug Abbr (2–4)</label>
              <input
                type="text"
                maxLength={4}
                value={abbr}
                onChange={(e) => setAbbr(e.target.value.toUpperCase())}
                placeholder="ATX"
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white font-mono-tabular uppercase focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Primary Team Color</label>
              <div className="flex items-center gap-2 rounded-lg bg-[#0B0F17] border border-white/15 p-1.5">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-9 h-7 rounded bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-slate-300 uppercase">{primaryColor}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Secondary Team Color</label>
              <div className="flex items-center gap-2 rounded-lg bg-[#0B0F17] border border-white/15 p-1.5">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="w-9 h-7 rounded bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono-tabular text-slate-300 uppercase">{secondaryColor}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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
            <div>
              <label className="block text-xs text-slate-400 mb-1">Stadium Architecture</label>
              <select
                value={stadiumStyle}
                onChange={(e) => setStadiumStyle(e.target.value as StadiumStyle)}
                className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white"
              >
                <option value="MODERN_DOME">Modern Retractable Dome</option>
                <option value="CLASSIC_BOWL">Classic Open-Air Bowl</option>
                <option value="WATERFRONT">Waterfront Arena</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Home Stadium Name</label>
            <input
              type="text"
              value={stadiumName}
              onChange={(e) => setStadiumName(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          {mode === 'EXPANSION_HUB' && (
            <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                <CalendarClock className="w-4 h-4" />
                <span>Official League Entry Timing</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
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
                      ? `Enters Week ${currentWeek} with Expansion Draft roster`
                      : 'Enters league immediately for next season'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setEntryMode('FUTURE')}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    entryMode === 'FUTURE'
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-[#131A26] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-bold">Schedule Future Season</div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Auto-activates on Opening Day of selected season
                  </div>
                </button>
              </div>

              {entryMode === 'FUTURE' && (
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 3].map((offset) => {
                    const yr = seasonYear + offset;
                    return (
                      <button
                        key={offset}
                        type="button"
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
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={takeControl}
                    onChange={(e) => setTakeControl(e.target.checked)}
                    className="accent-amber-500 rounded"
                  />
                  <span>Take over immediately as Owner &amp; Head Coach</span>
                </label>
              )}
            </div>
          )}

          {duplicateCheck && (
            <div className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-lg px-3 py-2">
              {duplicateCheck}
            </div>
          )}

          {insufficientFunds && (
            <div className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-lg px-3 py-2">
              Insufficient personal wealth (${personalWealthB?.toFixed(2)}B available, ${expansionFeeB?.toFixed(2)}B required).
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm transition-colors"
            >
              {mode === 'POST_SALE_EXPANSION' ? <Shield className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
              {submitLabel ??
                (mode === 'EXPANSION_HUB' && entryMode === 'FUTURE'
                  ? `Schedule ${city.trim() || 'Team'} ${teamName.trim()} (${seasonYear + futureYearOffset})`
                  : `Create ${city.trim() || 'Team'} ${teamName.trim()} & Enter League`)}
              {canSubmit && <Check className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
