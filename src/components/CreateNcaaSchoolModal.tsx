import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  GraduationCap,
  Palette,
  PlusCircle,
  Shield,
  Shirt,
  Swords,
  X,
} from 'lucide-react';
import { NCAA_CONFERENCES, NCAA_SCHOOL_TIER_META } from '../data/ncaa2026Teams';
import { US_STATES_AND_REGIONS } from '../data/nfl2026Teams';
import {
  CustomNcaaSchoolSpec,
  NcaaConferenceId,
  NcaaSchoolTier,
  StadiumStyle,
  Team,
  TeamUniformKit,
} from '../types/nfl';

interface CreateNcaaSchoolModalProps {
  existingTeams: Team[];
  seasonYear: number;
  onCreateSchool: (spec: CustomNcaaSchoolSpec) => void;
  onCancel: () => void;
}

type BuilderTab = 'IDENTITY' | 'UNIFORMS' | 'STADIUM' | 'ARCHETYPE';

const COLLEGE_COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Crimson & Cream', primary: '#9E1B32', secondary: '#E2D6B5' },
  { label: 'Maize & Navy', primary: '#00274C', secondary: '#FFCB05' },
  { label: 'Carolina & Navy', primary: '#4B9CD3', secondary: '#13294B' },
  { label: 'Emerald & Gold', primary: '#064E3B', secondary: '#FACC15' },
  { label: 'Burnt Orange & Slate', primary: '#BF5700', secondary: '#1E293B' },
  { label: 'Midnight & Volt', primary: '#0F172A', secondary: '#A3E635' },
  { label: 'Garnet & Steel', primary: '#73000A', secondary: '#CBD5E1' },
  { label: 'Royal & Gold', primary: '#3B0764', secondary: '#F59E0B' },
];

const TIER_ORDER: NcaaSchoolTier[] = [
  'POWDERPUFF',
  'UNDERDOG',
  'BOWL_CONTENDER',
  'CONFERENCE_ELITE',
  'POWERHOUSE',
];

const OFFENSE_SCHEMES = [
  'Air Raid Spread',
  'Pro-Style Multiple',
  'RPO Smashmouth',
  'West Coast Tempo',
  'Triple Option Ground',
];

const DEFENSE_SCHEMES = [
  '4-2-5 Multiple',
  '3-4 Aggressive Blitz',
  '4-3 Quarters Zone',
  '3-3-5 Speed Stack',
  'Mint Tite Front',
];

const UniformFigurePreview: React.FC<{
  label: string;
  abbr: string;
  kit: TeamUniformKit;
}> = ({ label, abbr, kit }) => {
  return (
    <div className="rounded-xl bg-[#0B1019] border border-white/10 p-3 flex flex-col items-center gap-2.5">
      <div className="w-full flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
        <span className="font-semibold text-slate-200">{label}</span>
        <span>{abbr.toUpperCase().slice(0, 4) || 'SCH'}</span>
      </div>

      {/* Helmet + Jersey + Pants */}
      <div className="flex items-center justify-center gap-3">
        <svg width="68" height="60" viewBox="0 0 112 96" aria-label={`${label} Helmet`}>
          <path
            d="M20 56 C18 28, 40 12, 66 14 C86 16, 98 30, 96 52 L92 66 L76 68 L74 56 C65 56, 56 62, 54 74 L30 74 Z"
            fill={kit.helmetColor}
            stroke={kit.helmetStripeColor}
            strokeWidth="3.5"
          />
          <path
            d="M44 15 C54 13, 66 14, 74 18 L68 25 C58 22, 48 22, 40 24 Z"
            fill={kit.helmetStripeColor}
          />
          <circle cx="52" cy="40" r="11" fill={kit.helmetStripeColor} />
          <text
            x="52"
            y="44"
            textAnchor="middle"
            fill={kit.helmetColor}
            fontSize="9"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            {(abbr.trim().toUpperCase() || 'FBS').slice(0, 3)}
          </text>
          <path
            d="M78 52 L98 52 M77 60 L99 60 M76 68 L95 68 M95 48 L95 72"
            stroke="#CBD5E1"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>

        <svg width="66" height="66" viewBox="0 0 108 104" aria-label={`${label} Jersey`}>
          <path
            d="M26 14 L42 10 Q54 18 66 10 L82 14 L98 32 L84 44 L78 36 L78 94 L30 94 L30 36 L24 44 L10 32 Z"
            fill={kit.jerseyColor}
            stroke={kit.helmetStripeColor}
            strokeWidth="2.5"
          />
          <path d="M40 11 Q54 22 68 11" fill="none" stroke={kit.numberColor} strokeWidth="3.2" />
          <rect x="16" y="28" width="12" height="5" rx="1" fill={kit.helmetStripeColor} transform="rotate(-35 22 30)" />
          <rect x="80" y="28" width="12" height="5" rx="1" fill={kit.helmetStripeColor} transform="rotate(35 86 30)" />
          <text
            x="54"
            y="68"
            textAnchor="middle"
            fill={kit.numberColor}
            stroke={kit.helmetStripeColor}
            strokeWidth="0.9"
            fontSize="28"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            12
          </text>
        </svg>
      </div>

      {/* Pants Strip */}
      <div className="w-full flex items-center gap-2 text-[10px] font-mono-tabular text-slate-400">
        <span>Pants</span>
        <div
          className="h-3 flex-1 rounded border border-white/15 flex items-center justify-center overflow-hidden"
          style={{ backgroundColor: kit.pantsColor }}
        >
          <div className="h-full w-1.5" style={{ backgroundColor: kit.helmetStripeColor }} />
        </div>
      </div>
    </div>
  );
};

export const CreateNcaaSchoolModal: React.FC<CreateNcaaSchoolModalProps> = ({
  existingTeams,
  seasonYear,
  onCreateSchool,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<BuilderTab>('IDENTITY');
  const [uniformSide, setUniformSide] = useState<'HOME' | 'AWAY'>('HOME');

  const [schoolName, setSchoolName] = useState('Austin Tech');
  const [state, setState] = useState('Texas');
  const [mascot, setMascot] = useState('Mustangs');
  const [abbr, setAbbr] = useState('ATXU');
  const [ncaaConference, setNcaaConference] = useState<NcaaConferenceId>('BIG_12');

  const [primaryColor, setPrimaryColor] = useState('#9E1B32');
  const [secondaryColor, setSecondaryColor] = useState('#E2D6B5');

  const [homeUniform, setHomeUniform] = useState<TeamUniformKit>({
    helmetColor: '#9E1B32',
    helmetStripeColor: '#E2D6B5',
    jerseyColor: '#9E1B32',
    numberColor: '#FFFFFF',
    pantsColor: '#E2D6B5',
  });

  const [awayUniform, setAwayUniform] = useState<TeamUniformKit>({
    helmetColor: '#FFFFFF',
    helmetStripeColor: '#9E1B32',
    jerseyColor: '#FFFFFF',
    numberColor: '#9E1B32',
    pantsColor: '#9E1B32',
  });

  const [stadiumName, setStadiumName] = useState('Austin Tech Memorial Bowl');
  const [stadiumStyle, setStadiumStyle] = useState<StadiumStyle>('CLASSIC_BOWL');
  const [stadiumCapacity, setStadiumCapacity] = useState<number>(58000);
  const [stadiumRoof, setStadiumRoof] = useState<'Open-Air' | 'Retractable' | 'Fixed Dome'>('Open-Air');
  const [stadiumTurf, setStadiumTurf] = useState<'Natural Grass' | 'FieldTurf'>('Natural Grass');

  const [offenseTier, setOffenseTier] = useState<NcaaSchoolTier>('BOWL_CONTENDER');
  const [defenseTier, setDefenseTier] = useState<NcaaSchoolTier>('BOWL_CONTENDER');
  const [offenseScheme, setOffenseScheme] = useState<string>(OFFENSE_SCHEMES[0]);
  const [defenseScheme, setDefenseScheme] = useState<string>(DEFENSE_SCHEMES[0]);

  const applySchoolColorsToKits = (prim: string, sec: string, mode: 'CLASSIC' | 'BLACKOUT' | 'COLOR_RUSH' = 'CLASSIC') => {
    setPrimaryColor(prim);
    setSecondaryColor(sec);
    if (mode === 'CLASSIC') {
      setHomeUniform({
        helmetColor: prim,
        helmetStripeColor: sec,
        jerseyColor: prim,
        numberColor: '#FFFFFF',
        pantsColor: sec,
      });
      setAwayUniform({
        helmetColor: '#FFFFFF',
        helmetStripeColor: prim,
        jerseyColor: '#FFFFFF',
        numberColor: prim,
        pantsColor: prim,
      });
    } else if (mode === 'BLACKOUT') {
      setHomeUniform({
        helmetColor: prim,
        helmetStripeColor: sec,
        jerseyColor: prim,
        numberColor: sec,
        pantsColor: prim,
      });
      setAwayUniform({
        helmetColor: '#111827',
        helmetStripeColor: sec,
        jerseyColor: '#F8FAFC',
        numberColor: '#111827',
        pantsColor: '#111827',
      });
    } else {
      setHomeUniform({
        helmetColor: prim,
        helmetStripeColor: sec,
        jerseyColor: prim,
        numberColor: '#FFFFFF',
        pantsColor: prim,
      });
      setAwayUniform({
        helmetColor: sec,
        helmetStripeColor: prim,
        jerseyColor: '#FFFFFF',
        numberColor: prim,
        pantsColor: sec,
      });
    }
  };

  const duplicateWarning = useMemo(() => {
    const cleanSchool = schoolName.trim().toLowerCase();
    const cleanMascot = mascot.trim().toLowerCase();
    const cleanAbbr = abbr.trim().toUpperCase();
    const clash = existingTeams.find(
      (t) =>
        (t.city.toLowerCase() === cleanSchool && t.name.toLowerCase() === cleanMascot) ||
        t.abbr.toUpperCase() === cleanAbbr
    );
    return clash
      ? `${clash.city} ${clash.name} (${clash.abbr}) already exists in NCAA FBS.`
      : null;
  }, [schoolName, mascot, abbr, existingTeams]);

  const canSubmit =
    schoolName.trim().length >= 2 &&
    mascot.trim().length >= 2 &&
    abbr.trim().length >= 2 &&
    stadiumName.trim().length >= 3 &&
    !duplicateWarning;

  const offMeta = NCAA_SCHOOL_TIER_META[offenseTier];
  const defMeta = NCAA_SCHOOL_TIER_META[defenseTier];
  const estPrestige = Math.round((offMeta.prestigeScore + defMeta.prestigeScore) / 2);
  const estNilBudget = Math.max(2.4, Number(((offMeta.nilBudgetM + defMeta.nilBudgetM) / 2).toFixed(1)));

  const activeKit = uniformSide === 'HOME' ? homeUniform : awayUniform;
  const updateActiveKit = (patch: Partial<TeamUniformKit>) => {
    if (uniformSide === 'HOME') {
      setHomeUniform((prev) => ({ ...prev, ...patch }));
    } else {
      setAwayUniform((prev) => ({ ...prev, ...patch }));
    }
  };

  const handleCreate = () => {
    if (!canSubmit) return;
    onCreateSchool({
      schoolName: schoolName.trim(),
      state: state.trim(),
      mascot: mascot.trim(),
      abbr: abbr.trim().toUpperCase().slice(0, 4),
      ncaaConference,
      primaryColor,
      secondaryColor,
      homeUniform,
      awayUniform,
      stadiumName: stadiumName.trim(),
      stadiumStyle,
      stadiumCapacity,
      stadiumRoof,
      stadiumTurf,
      offenseTier,
      defenseTier,
      offenseScheme,
      defenseScheme,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="max-w-5xl w-full rounded-xl bg-[#111722] border border-white/15 overflow-hidden shadow-2xl my-auto">
        {/* Top Modal Bar */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#0B1019] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-amber-400 font-semibold">
              <GraduationCap className="w-4 h-4" />
              <span>NCAA FBS Dynasty Builder · {seasonYear} Expansion</span>
            </div>
            <h2 className="font-display font-extrabold text-2xl text-white tracking-tight mt-0.5">
              Create-A-School: {schoolName.trim() || 'New School'} {mascot.trim() || 'Mascot'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg bg-[#131A26] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors"
            aria-label="Close Create-A-School"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Uniforms & Program Summary */}
          <div className="lg:col-span-5 space-y-4">
            <div
              className="rounded-xl border border-white/10 p-4 space-y-4"
              style={{
                background: `radial-gradient(circle at 50% 15%, ${primaryColor}40, #090D14 78%)`,
              }}
            >
              <div className="flex items-center justify-between text-xs font-mono-tabular">
                <span className="font-semibold text-slate-200">Home &amp; Away Kit Preview</span>
                <span className="text-amber-400 font-bold">
                  {NCAA_CONFERENCES[ncaaConference]?.shortName} · {abbr.toUpperCase() || 'NEW'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <UniformFigurePreview label="HOME KIT" abbr={abbr} kit={homeUniform} />
                <UniformFigurePreview label="AWAY KIT" abbr={abbr} kit={awayUniform} />
              </div>

              {/* Program Projected Rating Strip */}
              <div className="grid grid-cols-4 gap-2 text-center pt-1">
                <div className="rounded-lg bg-[#080C12] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">Offense</div>
                  <div className="font-mono-tabular font-bold text-sm text-amber-400">
                    {offMeta.starterOvr}–{offMeta.starOvr}
                  </div>
                </div>
                <div className="rounded-lg bg-[#080C12] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">Defense</div>
                  <div className="font-mono-tabular font-bold text-sm text-sky-300">
                    {defMeta.starterOvr}–{defMeta.starOvr}
                  </div>
                </div>
                <div className="rounded-lg bg-[#080C12] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">Prestige</div>
                  <div className="font-mono-tabular font-bold text-sm text-white">{estPrestige}</div>
                </div>
                <div className="rounded-lg bg-[#080C12] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">NIL Cap</div>
                  <div className="font-mono-tabular font-bold text-sm text-emerald-400">${estNilBudget}M</div>
                </div>
              </div>
            </div>

            {/* Stadium & Identity Summary Card */}
            <div className="rounded-xl bg-[#0B1019] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white truncate">{stadiumName.trim() || 'Campus Stadium'}</span>
                <span className="font-mono-tabular text-amber-400 shrink-0">
                  {stadiumCapacity.toLocaleString()} seats
                </span>
              </div>
              <div className="text-slate-400 flex flex-wrap items-center gap-1.5">
                <span>{state}</span>
                <span aria-hidden="true">·</span>
                <span>{stadiumRoof}</span>
                <span aria-hidden="true">·</span>
                <span>{stadiumTurf}</span>
              </div>
              <div className="text-slate-400 flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                <span className="text-amber-300 font-medium">{offMeta.label} Off ({offenseScheme})</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300 font-medium">{defMeta.label} Def ({defenseScheme})</span>
              </div>
            </div>
          </div>

          {/* Right Column: Segmented Studio Controls */}
          <div className="lg:col-span-7 space-y-4">
            {/* Section Selector Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0B1019] border border-white/10 text-xs">
              {(
                [
                  ['IDENTITY', '1. School & Conf', GraduationCap],
                  ['UNIFORMS', '2. Colors & Kits', Shirt],
                  ['STADIUM', '3. Stadium', Building2],
                  ['ARCHETYPE', '4. Off / Def Tier', Swords],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* TAB 1: SCHOOL IDENTITY & CONFERENCE */}
            {activeTab === 'IDENTITY' && (
              <div className="space-y-4 rounded-xl bg-[#0B1019] border border-white/10 p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">University / School Name</label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchoolName(val);
                        if (stadiumName.endsWith('Memorial Bowl')) {
                          setStadiumName(`${val.trim() || 'Campus'} Memorial Bowl`);
                        }
                      }}
                      placeholder="e.g. Austin Tech, Montana State, Alaska A&M"
                      className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">State / Region</label>
                    <select
                      value={US_STATES_AND_REGIONS.includes(state) ? state : US_STATES_AND_REGIONS[0]}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                    >
                      {US_STATES_AND_REGIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-400 mb-1">Mascot / Nickname</label>
                    <input
                      type="text"
                      value={mascot}
                      onChange={(e) => setMascot(e.target.value)}
                      placeholder="e.g. Mustangs, Thunderbirds, Timberwolves"
                      className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Scorebug Abbr (2–4)</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={abbr}
                      onChange={(e) => setAbbr(e.target.value.toUpperCase())}
                      placeholder="ATXU"
                      className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white font-mono-tabular uppercase focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">NCAA FBS Conference</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {(Object.keys(NCAA_CONFERENCES) as NcaaConferenceId[]).map((cId) => {
                      const meta = NCAA_CONFERENCES[cId];
                      const active = ncaaConference === cId;
                      return (
                        <button
                          key={cId}
                          type="button"
                          onClick={() => setNcaaConference(cId)}
                          className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-amber-500/15 border-amber-400 text-white'
                              : 'bg-[#131A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="font-semibold truncate">{meta.shortName}</div>
                          <div className="text-[10px] text-slate-400 truncate">{meta.tier}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SCHOOL COLORS & HOME / AWAY UNIFORMS */}
            {activeTab === 'UNIFORMS' && (
              <div className="space-y-4 rounded-xl bg-[#0B1019] border border-white/10 p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-amber-400" />
                      School Color Palettes
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => applySchoolColorsToKits(primaryColor, secondaryColor, 'CLASSIC')}
                        className="px-2 py-1 rounded bg-[#131A26] border border-white/10 text-slate-200 hover:border-amber-400"
                      >
                        Traditional Kits
                      </button>
                      <button
                        type="button"
                        onClick={() => applySchoolColorsToKits(primaryColor, secondaryColor, 'BLACKOUT')}
                        className="px-2 py-1 rounded bg-[#131A26] border border-white/10 text-slate-200 hover:border-amber-400"
                      >
                        Stealth Away
                      </button>
                      <button
                        type="button"
                        onClick={() => applySchoolColorsToKits(primaryColor, secondaryColor, 'COLOR_RUSH')}
                        className="px-2 py-1 rounded bg-[#131A26] border border-white/10 text-slate-200 hover:border-amber-400"
                      >
                        Mono Home
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {COLLEGE_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applySchoolColorsToKits(preset.primary, preset.secondary, 'CLASSIC')}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#131A26] border border-white/10 hover:border-white/30 text-[11px] text-slate-200"
                      >
                        <span className="flex shrink-0">
                          <span className="w-3 h-3 rounded-l-sm" style={{ backgroundColor: preset.primary }} />
                          <span className="w-3 h-3 rounded-r-sm" style={{ backgroundColor: preset.secondary }} />
                        </span>
                        <span className="truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/10">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">School Primary Color</label>
                    <div className="flex items-center gap-2 rounded-lg bg-[#131A26] border border-white/15 p-1.5">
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
                    <label className="block text-xs text-slate-400 mb-1">School Secondary Color</label>
                    <div className="flex items-center gap-2 rounded-lg bg-[#131A26] border border-white/15 p-1.5">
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

                {/* Home vs Away Kit Selector */}
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">Customize Individual Kit Pieces</span>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#131A26] border border-white/10 text-xs">
                      <button
                        type="button"
                        onClick={() => setUniformSide('HOME')}
                        className={`px-3 py-1 rounded font-semibold ${
                          uniformSide === 'HOME' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        Home Uniform
                      </button>
                      <button
                        type="button"
                        onClick={() => setUniformSide('AWAY')}
                        className={`px-3 py-1 rounded font-semibold ${
                          uniformSide === 'AWAY' ? 'bg-sky-400 text-slate-950' : 'text-slate-300'
                        }`}
                      >
                        Away Uniform
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    {(
                      [
                        ['helmetColor', 'Helmet Shell'],
                        ['helmetStripeColor', 'Stripe & Trim'],
                        ['jerseyColor', 'Jersey Base'],
                        ['numberColor', 'Jersey Numbers'],
                        ['pantsColor', 'Uniform Pants'],
                      ] as [keyof TeamUniformKit, string][]
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="block text-[11px] text-slate-400 mb-1">{label}</label>
                        <div className="flex items-center gap-2 rounded-lg bg-[#131A26] border border-white/15 p-1.5">
                          <input
                            type="color"
                            value={activeKit[field]}
                            onChange={(e) => updateActiveKit({ [field]: e.target.value })}
                            className="w-8 h-6 rounded bg-transparent cursor-pointer"
                          />
                          <span className="text-[11px] font-mono-tabular text-slate-300 uppercase">
                            {activeKit[field]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CUSTOM STADIUM */}
            {activeTab === 'STADIUM' && (
              <div className="space-y-4 rounded-xl bg-[#0B1019] border border-white/10 p-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Custom Home Stadium Name</label>
                  <input
                    type="text"
                    value={stadiumName}
                    onChange={(e) => setStadiumName(e.target.value)}
                    placeholder="e.g. Founders Memorial Coliseum"
                    className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {(
                    [
                      ['CLASSIC_BOWL', 'Classic College Bowl', 'Sunken concrete stands & loud student endzones'],
                      ['MODERN_DOME', 'Modern Campus Dome', 'Climate-controlled roof & giant halo video board'],
                      ['WATERFRONT', 'Scenic Waterfront Bowl', 'Open-end river/lake view with breezy turf'],
                    ] as [StadiumStyle, string, string][]
                  ).map(([style, title, desc]) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => {
                        setStadiumStyle(style);
                        if (style === 'MODERN_DOME') {
                          setStadiumRoof('Fixed Dome');
                          setStadiumTurf('FieldTurf');
                        } else {
                          setStadiumRoof('Open-Air');
                        }
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        stadiumStyle === style
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-[#131A26] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-semibold">{title}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{desc}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <label className="text-slate-400">Seating Capacity</label>
                    <span className="font-mono-tabular font-bold text-amber-400">
                      {stadiumCapacity.toLocaleString()} Seats
                    </span>
                  </div>
                  <input
                    type="range"
                    min={18000}
                    max={106000}
                    step={2000}
                    value={stadiumCapacity}
                    onChange={(e) => setStadiumCapacity(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono-tabular text-slate-500">
                    <span>18,000 (Intimate FCS)</span>
                    <span>58,000 (Power-4 Bowl)</span>
                    <span>106,000 (Mega Catfish/Coliseum)</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Roof Structure</label>
                    <select
                      value={stadiumRoof}
                      onChange={(e) => setStadiumRoof(e.target.value as 'Open-Air' | 'Retractable' | 'Fixed Dome')}
                      className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white"
                    >
                      <option value="Open-Air">Open-Air</option>
                      <option value="Retractable">Retractable</option>
                      <option value="Fixed Dome">Fixed Dome</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Field Turf</label>
                    <select
                      value={stadiumTurf}
                      onChange={(e) => setStadiumTurf(e.target.value as 'Natural Grass' | 'FieldTurf')}
                      className="w-full rounded-lg bg-[#131A26] border border-white/15 px-3 py-2 text-sm text-white"
                    >
                      <option value="Natural Grass">Natural Grass</option>
                      <option value="FieldTurf">FieldTurf</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: OFFENSIVE & DEFENSIVE PROGRAM CALIBER (POWDERPUFF -> POWERHOUSE) */}
            {activeTab === 'ARCHETYPE' && (
              <div className="space-y-4 rounded-xl bg-[#0B1019] border border-white/10 p-4">
                {/* Quick Balance Presets */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400 font-semibold">Quick Build Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOffenseTier('POWDERPUFF');
                        setDefenseTier('POWDERPUFF');
                      }}
                      className="px-2.5 py-1 rounded bg-[#131A26] border border-white/10 text-slate-200 hover:border-amber-400"
                    >
                      Pure Powderpuff Rebuild
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOffenseTier('CONFERENCE_ELITE');
                        setDefenseTier('UNDERDOG');
                      }}
                      className="px-2.5 py-1 rounded bg-[#131A26] border border-white/10 text-slate-200 hover:border-amber-400"
                    >
                      Air Raid Glass Cannon
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOffenseTier('UNDERDOG');
                        setDefenseTier('POWERHOUSE');
                      }}
                      className="px-2.5 py-1 rounded bg-[#131A26] border border-white/10 text-slate-200 hover:border-sky-400"
                    >
                      Lockdown Steel Curtain
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOffenseTier('POWERHOUSE');
                        setDefenseTier('POWERHOUSE');
                      }}
                      className="px-2.5 py-1 rounded bg-[#131A26] border border-white/10 text-amber-300 hover:border-amber-400"
                    >
                      National Powerhouse
                    </button>
                  </div>
                </div>

                {/* Offensive Tier Selector */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5" />
                      Offensive Type &amp; Talent Tier
                    </span>
                    <select
                      value={offenseScheme}
                      onChange={(e) => setOffenseScheme(e.target.value)}
                      className="rounded bg-[#131A26] border border-white/15 px-2.5 py-1 text-xs text-white"
                    >
                      {OFFENSE_SCHEMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-xs">
                    {TIER_ORDER.map((tier) => {
                      const meta = NCAA_SCHOOL_TIER_META[tier];
                      const active = offenseTier === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setOffenseTier(tier)}
                          className={`p-2 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-[#131A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="font-bold text-[11px] truncate">{meta.label}</div>
                          <div className="text-[10px] font-mono-tabular text-amber-300 mt-0.5">
                            {meta.starterOvr}–{meta.starOvr} OVR
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">{offMeta.shortDesc}</p>
                </div>

                {/* Defensive Tier Selector */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      Defensive Type &amp; Talent Tier
                    </span>
                    <select
                      value={defenseScheme}
                      onChange={(e) => setDefenseScheme(e.target.value)}
                      className="rounded bg-[#131A26] border border-white/15 px-2.5 py-1 text-xs text-white"
                    >
                      {DEFENSE_SCHEMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-xs">
                    {TIER_ORDER.map((tier) => {
                      const meta = NCAA_SCHOOL_TIER_META[tier];
                      const active = defenseTier === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setDefenseTier(tier)}
                          className={`p-2 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-sky-500/20 border-sky-400 text-white'
                              : 'bg-[#131A26] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="font-bold text-[11px] truncate">{meta.label}</div>
                          <div className="text-[10px] font-mono-tabular text-sky-300 mt-0.5">
                            {meta.starterOvr}–{meta.starOvr} OVR
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">{defMeta.shortDesc}</p>
                </div>
              </div>
            )}

            {duplicateWarning && (
              <div className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-lg px-3 py-2">
                {duplicateWarning}
              </div>
            )}

            {/* Modal Footer CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-400">
                Builds a 25-player roster, coaching staff, schedule, and AP poll entry.
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={handleCreate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  Create School &amp; Start Dynasty
                  {canSubmit && <Check className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
