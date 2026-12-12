import React from 'react';
import { ChevronRight, Globe2, GraduationCap, Palette, Play, RefreshCw, Sparkles, Users } from 'lucide-react';
import { NCAA_CONFERENCES } from '../data/ncaa2026Teams';
import { LeagueMode, Team } from '../types/nfl';

interface GameIntroViewProps {
  leagueMode: LeagueMode;
  onToggleLeagueMode: (mode: LeagueMode) => void;
  userTeam: Team;
  totalTeamsCount: number;
  seasonYear: number;
  franchiseSeasonNumber: number;
  onEnterFranchise: () => void;
  onOpenTeamPicker: () => void;
  onOpenCreateSchool?: () => void;
  onOpenOperations: () => void;
  onStartNewFranchise: () => void;
}

export const GameIntroView: React.FC<GameIntroViewProps> = ({
  leagueMode,
  onToggleLeagueMode,
  userTeam,
  totalTeamsCount,
  seasonYear,
  franchiseSeasonNumber,
  onEnterFranchise,
  onOpenTeamPicker,
  onOpenCreateSchool,
  onOpenOperations,
  onStartNewFranchise,
}) => {
  const isNcaa = leagueMode === 'NCAA';
  const ncaaConf = userTeam.ncaaConference ? NCAA_CONFERENCES[userTeam.ncaaConference] : null;

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-4xl w-full rounded-2xl bg-gradient-to-b from-[#131A26] to-[#0B0F17] border border-amber-500/35 shadow-2xl p-6 sm:p-10 space-y-6 relative overflow-hidden">
        {/* Background glow effects */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header Marquee */}
        <div className="text-center space-y-3 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-bold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            {isNcaa
              ? `2026–2027 NCAA FBS Dynasty Mode · ${totalTeamsCount} Programs`
              : `Official 2026–2027 NFL Simulation Season · ${totalTeamsCount} Franchises`}
          </div>
          <h1 className="font-display font-black text-4xl sm:text-6xl text-white tracking-tight">
            GRIDIRON <span className="text-amber-400">2027</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto">
            {isNcaa
              ? 'Full NCAA FBS College Football Dynasty with all 134 schools, AP Top 25 & CFP rankings, locked conference games with randomized OOC schedules, conference championships, 40+ bowl games, NIL collective deals, Heisman honors, and live visual gameplay under NCAA rules.'
              : 'The ultimate NFL franchise simulator. Lead your franchise through 100 seasons of draft classes, front office management, live gameplay, billionaire owner sales, and Super Bowl glory.'}
          </p>
        </div>

        {/* College Football vs NFL Selector Checkbox */}
        <label
          className={`flex items-start sm:items-center justify-between gap-4 p-4 rounded-xl border transition-colors cursor-pointer relative z-10 ${
            isNcaa
              ? 'bg-emerald-500/12 border-emerald-400/60 hover:bg-emerald-500/15'
              : 'bg-[#0E141E] border-white/15 hover:border-amber-400/50'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <input
              type="checkbox"
              checked={isNcaa}
              onChange={(e) => onToggleLeagueMode(e.target.checked ? 'NCAA' : 'NFL')}
              className="mt-1 sm:mt-0 w-5 h-5 rounded accent-amber-500 cursor-pointer shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 font-display font-extrabold text-base text-white">
                <GraduationCap className={`w-4 h-4 ${isNcaa ? 'text-emerald-400' : 'text-amber-400'}`} />
                Play College Football (NCAA FBS) Instead of the NFL
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Includes all {isNcaa ? totalTeamsCount : 134} FBS schools, AP Top 25 rankings, locked conference schedules, Conference Championships, 12-team CFP + Bowl Games, NIL deals, Heisman &amp; NCAA awards, and NCAA overtime &amp; field rules.
              </div>
            </div>
          </div>
          <span
            className={`text-xs font-mono-tabular font-bold px-2.5 py-1 rounded border shrink-0 whitespace-nowrap ${
              isNcaa
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#131A26] text-amber-300 border-white/15'
            }`}
          >
            {isNcaa ? 'NCAA ACTIVE' : 'NFL ACTIVE'}
          </span>
        </label>

        {/* Hero Banner / Active Program Preview */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center rounded-xl bg-[#0E141E] border border-white/10 p-6 relative z-10">
          <div className="md:col-span-5 flex flex-col items-center justify-center text-center p-4 bg-[#0B0F17] rounded-xl border border-white/10 space-y-3">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-display font-black text-2xl shadow-lg border border-white/20"
              style={{ backgroundColor: userTeam.primaryColor, color: '#ffffff' }}
            >
              {userTeam.abbr}
            </div>
            <div>
              <div className="text-xs text-slate-400">
                {isNcaa
                  ? `${ncaaConf?.shortName ?? 'FBS'} · Prestige ${userTeam.prestige ?? 80}`
                  : 'Current Franchise'}
              </div>
              <div className="font-display font-extrabold text-xl text-white">
                {userTeam.apRank && userTeam.apRank <= 25 ? `#${userTeam.apRank} ` : ''}
                {userTeam.city} {userTeam.name}
              </div>
              <div className="text-xs text-amber-400 mt-0.5">
                Stadium: {userTeam.stadium.name} ({userTeam.stadium.capacity.toLocaleString()} cap)
              </div>
            </div>
          </div>

          <div className="md:col-span-7 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Season Year</div>
                <div className="font-display font-extrabold text-xl text-white mt-0.5">
                  {seasonYear}–{seasonYear + 1}
                </div>
              </div>
              <div className="rounded-lg bg-[#131A26] border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">Dynasty Progress</div>
                <div className="font-display font-extrabold text-xl text-emerald-400 mt-0.5">
                  Season {franchiseSeasonNumber} of 100
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={onEnterFranchise}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base shadow-lg transition-all whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                {isNcaa ? 'Enter College Dynasty' : 'Enter Franchise Mode'}
                <ChevronRight className="w-4 h-4" />
              </button>
              {isNcaa && onOpenCreateSchool && (
                <button
                  onClick={onOpenCreateSchool}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#131A26] hover:bg-[#1C2636] border border-amber-500/45 text-amber-300 font-display font-bold text-sm transition-all whitespace-nowrap shrink-0"
                >
                  <Palette className="w-4 h-4" />
                  Create-A-School
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Secondary Navigation Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 relative z-10">
          <button
            onClick={onOpenTeamPicker}
            className="flex items-center gap-3.5 p-4 rounded-xl bg-[#131A26] hover:bg-[#1C2636] border border-white/10 text-left transition-all group"
          >
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0 group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-white">
                {isNcaa ? 'Select College School' : 'Switch / Choose Team'}
              </div>
              <div className="text-xs text-slate-400">
                {isNcaa
                  ? `Browse all ${totalTeamsCount} NCAA FBS programs by conference`
                  : `Select any of the ${totalTeamsCount} NFL franchises`}
              </div>
            </div>
          </button>

          <button
            onClick={onOpenOperations}
            className="flex items-center gap-3.5 p-4 rounded-xl bg-[#131A26] hover:bg-[#1C2636] border border-white/10 text-left transition-all group"
          >
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 group-hover:scale-105 transition-transform">
              <Globe2 className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-white">
                {isNcaa ? 'CFP & League Operations' : 'NFL Operations Center'}
              </div>
              <div className="text-xs text-slate-400">
                {isNcaa
                  ? 'Championship venues, realignment & halftime shows'
                  : 'Halftime shows, Super Bowl sites & expansion'}
              </div>
            </div>
          </button>

          <button
            onClick={onStartNewFranchise}
            className="flex items-center gap-3.5 p-4 rounded-xl bg-[#131A26] hover:bg-[#1C2636] border border-white/10 text-left transition-all group"
          >
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 group-hover:scale-105 transition-transform">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-white">
                {isNcaa ? 'New Dynasty Reset' : 'New Franchise Reset'}
              </div>
              <div className="text-xs text-slate-400">Start a brand new 100-season dynasty</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
