import React, { useState } from 'react';
import { Activity, AlertTriangle, Award, BookOpen, CheckCircle, Crosshair, Shield, Zap } from 'lucide-react';
import {
  DefGameplanEmphasis,
  LeagueMode,
  LeaguePhase,
  OffGameplanEmphasis,
  Player,
  ScheduledGame,
  Team,
  WeeklyGameplan,
} from '../types/nfl';

export type PracticeType = 'LIGHT_NO_PADS' | 'LIGHT_WITH_PADS' | 'TOUGH_NO_PADS' | 'TOUGH_WITH_PADS' | 'WALKTHROUGH' | 'FILM_REVIEW';

interface PracticeHubProps {
  leagueMode?: LeagueMode;
  leaguePhase?: LeaguePhase;
  userTeam: Team;
  userNextGame?: ScheduledGame | null;
  injuredCount?: number;
  irCount?: number;
  incomingCommits?: Player[];
  ncaaSpringPracticeDone?: boolean;
  ncaaSpringGamePlayed?: boolean;
  springGame?: ScheduledGame | null;
  onPlaySpringGame?: () => void;
  onSimSpringGame?: () => void;
  onStartFallSeason?: () => void;
  weeklyGameplan?: WeeklyGameplan;
  onSelectGameplan?: (offEmphasis: OffGameplanEmphasis, defEmphasis: DefGameplanEmphasis) => void;
  onCompletePractice: (type: PracticeType, boostSummary: string) => string | null | void;
}

const OFF_SCHEMES: {
  id: OffGameplanEmphasis;
  title: string;
  nflNote: string;
  ncaaNote: string;
}[] = [
  {
    id: 'BALANCED',
    title: 'Balanced Pro / Spread Attack',
    nflNote: 'Equal mix of inside zone, play-action shots, and rhythmic timing routes.',
    ncaaNote: 'Tempo RPO base keeping both box defenders and safeties honest.',
  },
  {
    id: 'AIR_RAID',
    title: 'Vertical Air Raid',
    nflNote: 'Empty sets & deep crossers pushing vertical chunk yards (+Passing Focus).',
    ncaaNote: 'Four-wide tempo spacing stretching college hash marks every snap.',
  },
  {
    id: 'SMASHMOUTH',
    title: 'Downhill Smashmouth Run',
    nflNote: 'Heavy 12/21 personnel, duo & power runs controlling clock & trench wear.',
    ncaaNote: 'Physical gap-scheme pounding between the tackles to drain defensive fronts.',
  },
  {
    id: 'PLAY_ACTION',
    title: 'Play-Action & Bootleg',
    nflNote: 'Sell outside zone early to unlock deep over routes & tight end seams.',
    ncaaNote: 'Heavy motion & fake sweep boots punishing aggressive college linebackers.',
  },
];

const DEF_SCHEMES: {
  id: DefGameplanEmphasis;
  title: string;
  nflNote: string;
  ncaaNote: string;
}[] = [
  {
    id: 'BALANCED',
    title: 'Multiple Gap & Match Coverage',
    nflNote: 'Sound two-high shell adapting post-snap to offensive formation cues.',
    ncaaNote: 'Balanced split-field coverage protecting against both RPOs and deep posts.',
  },
  {
    id: 'BLITZ_PRESSURE',
    title: 'Exotic Blitz & Edge Heat',
    nflNote: 'Simulated A-gap pressures and nickel corner blitzes forcing hurried throws.',
    ncaaNote: 'Zero-blitz & boundary fire zones attacking inexperienced pocket QBs.',
  },
  {
    id: 'NO_FLY_ZONE',
    title: 'Two-High No-Fly Zone',
    nflNote: 'Cap explosives with quarters/cover-4 bracket rules over WR1.',
    ncaaNote: 'Prevent deep Air Raid bombs and force methodical underneath drives.',
  },
  {
    id: 'RUN_WALL',
    title: 'Eight-In-The-Box Run Wall',
    nflNote: 'Pinch D-line & roll strong safety down to shut down early-down rushing.',
    ncaaNote: 'Load the box to bottle up mobile quarterbacks and power tailbacks.',
  },
];

export const PracticeHubView: React.FC<PracticeHubProps> = ({
  leagueMode = 'NFL',
  leaguePhase = 'REGULAR_SEASON',
  userTeam,
  userNextGame,
  injuredCount = 0,
  irCount = 0,
  incomingCommits = [],
  ncaaSpringPracticeDone = false,
  ncaaSpringGamePlayed = false,
  springGame = null,
  onPlaySpringGame,
  onSimSpringGame,
  onStartFallSeason,
  weeklyGameplan,
  onSelectGameplan,
  onCompletePractice,
}) => {
  const isNcaa = leagueMode === 'NCAA';
  const isSpringCamp = isNcaa && leaguePhase === 'SPRING_PRACTICE';
  const [selectedType, setSelectedType] = useState<PracticeType>('LIGHT_WITH_PADS');
  const [completedToday, setCompletedToday] = useState(false);
  const [lastResultMsg, setLastResultMsg] = useState<string | null>(null);
  const [practiceInjuryMsg, setPracticeInjuryMsg] = useState<string | null>(null);
  const [gameplanSavedToast, setGameplanSavedToast] = useState<string | null>(null);

  const activeOff = weeklyGameplan?.offEmphasis ?? 'BALANCED';
  const activeDef = weeklyGameplan?.defEmphasis ?? 'BALANCED';

  const handleChooseGameplan = (off: OffGameplanEmphasis, def: DefGameplanEmphasis) => {
    onSelectGameplan?.(off, def);
    const offTitle = OFF_SCHEMES.find((s) => s.id === off)?.title ?? off;
    const defTitle = DEF_SCHEMES.find((s) => s.id === def)?.title ?? def;
    setGameplanSavedToast(`Active Gameplan Installed: ${offTitle} + ${defTitle}`);
  };

  const practiceOptions: {
    type: PracticeType;
    title: string;
    badge: string;
    desc: string;
    energyCost: string;
    injuryRisk: string;
    benefits: string;
  }[] = [
    {
      type: 'LIGHT_NO_PADS',
      title: 'Light Practice (No Pads)',
      badge: 'Recovery & Sharpness',
      desc: 'Mental reps and non-contact positional drills to keep players fresh without wear and tear.',
      energyCost: 'Low Fatigue',
      injuryRisk: 'Minimal (0.5%)',
      benefits: '+1% AWR & Sharpness, minimal wear.',
    },
    {
      type: 'LIGHT_WITH_PADS',
      title: 'Light Practice (In Pads)',
      badge: 'Balanced Prep',
      desc: 'Standard helmets & shoulder pads workout focusing on base install and timing routes.',
      energyCost: 'Moderate',
      injuryRisk: 'Low (1.2%)',
      benefits: '+2% Team Execution & Playcall familiarity.',
    },
    {
      type: 'TOUGH_NO_PADS',
      title: 'Tough Full-Speed (No Pads)',
      badge: 'High Intensity',
      desc: 'Fast-paced tempo drills simulating game speed without full contact collisions.',
      energyCost: 'High Fatigue',
      injuryRisk: 'Moderate (2.8%)',
      benefits: '+3% Speed/Agility sharpness for upcoming game.',
    },
    {
      type: 'TOUGH_WITH_PADS',
      title: 'Tough Full-Contact (In Pads)',
      badge: 'Full Contact Scrimmage',
      desc: 'Heavy live blocking and tackling scrimmage. Hardest preparation for physical opponents.',
      energyCost: 'Very High',
      injuryRisk: 'Elevated (5.0%)',
      benefits: '+5% Physical Strength & Blocking/Tackling boost, but minor injury risk.',
    },
    {
      type: 'WALKTHROUGH',
      title: 'Mental Walkthrough',
      badge: 'Zero Fatigue',
      desc: 'No helmets or pads. Coaches install opponent tendencies and situational 3rd down / red zone schemes.',
      energyCost: 'None',
      injuryRisk: 'None (0%)',
      benefits: '+4% Awareness and reduces penalty / turnover likelihood.',
    },
    {
      type: 'FILM_REVIEW',
      title: 'Film Day (Game Review)',
      badge: 'Film Study',
      desc: 'Break down tape of previous games and upcoming opponent tendencies in the team auditorium.',
      energyCost: 'None',
      injuryRisk: 'None (0%)',
      benefits: 'Unlocks opponent tendencies, +3% passing accuracy & defensive read bonus.',
    },
  ];

  const handleRunPractice = () => {
    const opt = practiceOptions.find((p) => p.type === selectedType);
    if (!opt) return;

    let summary = '';
    if (selectedType === 'WALKTHROUGH') {
      summary = `Walkthrough successful! Team situational awareness and 3rd down execution improved for next game.`;
    } else if (selectedType === 'FILM_REVIEW') {
      summary = `Film Day complete! Coaches and players reviewed opponent tape, boosting tactical readiness.`;
    } else if (selectedType.includes('TOUGH')) {
      summary = `Tough practice executed! Physical intensity high (+5% combat rating boost), team primed for battle.`;
    } else {
      summary = `Light practice completed cleanly. Roster freshness and route timing optimized.`;
    }

    setCompletedToday(true);
    setLastResultMsg(summary);
    const injuryNote = onCompletePractice(selectedType, summary);
    setPracticeInjuryMsg(typeof injuryNote === 'string' && injuryNote ? injuryNote : null);
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131A26] border border-white/10 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
            <Activity className="w-4 h-4" />
            <span>{isNcaa ? 'CAMPUS PRACTICE & TACTICAL FILM DESK' : 'TEAM PRACTICE & FILM STUDY FACILITY'}</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl text-white mt-1">
            {userTeam.city} {userTeam.name} Practice &amp; Film Hub
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Set weekly offensive and defensive scheme emphases alongside tailored padded, walkthrough, or film prep.
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">Next Matchup</div>
          <div className="font-display font-bold text-base text-amber-400 tabular-nums">
            {isSpringCamp
              ? 'Spring Practice & Spring Game'
              : userNextGame
                ? `Week ${userNextGame.week}`
                : 'Bye Week / Offseason'}
          </div>
          {(injuredCount > 0 || irCount > 0) && (
            <div className="text-[11px] text-orange-300 mt-0.5 tabular-nums">
              Sideline Report: {injuredCount} Out · {irCount} On IR
            </div>
          )}
        </div>
      </div>

      {/* NCAA Incoming Recruits & Spring Camp Gate */}
      {isNcaa && (isSpringCamp || incomingCommits.length > 0) && (
        <div className="bg-[#131A26] border border-emerald-500/35 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                {isSpringCamp ? 'Spring Camp Enrollment Gate Active' : 'Incoming Recruiting Class Hold'}
              </div>
              <h3 className="font-display font-bold text-lg text-white mt-0.5">
                {isSpringCamp
                  ? 'Complete Spring Practice & Spring Game to Activate New Recruits'
                  : `${incomingCommits.length} New Recruit${incomingCommits.length === 1 ? '' : 's'} Waiting for Spring Practice & Spring Game`}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Signed high school commits cannot be placed on the active roster until Spring Practice and the Annual Spring Game are completed.
              </p>
            </div>
            {isSpringCamp && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={ncaaSpringPracticeDone ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                  1. Spring Practice: {ncaaSpringPracticeDone ? 'Complete' : 'Pending'}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className={ncaaSpringGamePlayed ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                  2. Spring Game: {ncaaSpringGamePlayed ? 'Complete' : 'Pending'}
                </span>
              </div>
            )}
          </div>

          {isSpringCamp && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                Run any practice session below to mark Spring Practice complete, then play or sim the{' '}
                <span className="text-white font-semibold">
                  {springGame?.roundName ?? `${userTeam.city} Spring Game`}
                </span>
                .
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!ncaaSpringGamePlayed && springGame && (
                  <>
                    {onPlaySpringGame && (
                      <button
                        type="button"
                        onClick={onPlaySpringGame}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                      >
                        Play Spring Game
                      </button>
                    )}
                    {onSimSpringGame && (
                      <button
                        type="button"
                        onClick={onSimSpringGame}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                      >
                        Sim Spring Game
                      </button>
                    )}
                  </>
                )}
                {ncaaSpringPracticeDone && ncaaSpringGamePlayed && onStartFallSeason && (
                  <button
                    type="button"
                    onClick={onStartFallSeason}
                    className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                  >
                    Enroll Class &amp; Start Fall Week 1 →
                  </button>
                )}
              </div>
            </div>
          )}

          {incomingCommits.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {incomingCommits.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {r.name} ({r.position})
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-tabular">
                      FR · {r.ovr} OVR · {r.spd} SPD
                    </div>
                  </div>
                  <span className="text-[11px] text-amber-300 font-semibold shrink-0">
                    Pending Spring
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Weekly Tactical Gameplan Desk (Both NFL & NCAA) */}
      {onSelectGameplan && (
        <div className="bg-[#131A26] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-400 uppercase tracking-wider">
                <Crosshair className="w-3.5 h-3.5" />
                <span>{isNcaa ? 'Saturday Gameplan Coordinator Desk' : 'Weekly NFL Coordinator Gameplan'}</span>
              </div>
              <h3 className="font-display font-bold text-lg text-white mt-0.5">
                Offensive &amp; Defensive Scheme Install
              </h3>
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular">
              Active:{' '}
              <span className="text-amber-300 font-semibold">
                {OFF_SCHEMES.find((s) => s.id === activeOff)?.title.split(' ')[0]}
              </span>{' '}
              ·{' '}
              <span className="text-sky-300 font-semibold">
                {DEF_SCHEMES.find((s) => s.id === activeDef)?.title.split(' ')[0]}
              </span>
              {weeklyGameplan?.installedWeek ? ` · Week ${weeklyGameplan.installedWeek}` : ''}
            </div>
          </div>

          {gameplanSavedToast && (
            <div className="rounded-lg bg-sky-950/35 border border-sky-500/35 px-3.5 py-2 text-xs text-sky-200 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{gameplanSavedToast}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Offensive Emphasis
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OFF_SCHEMES.map((scheme) => {
                  const selected = activeOff === scheme.id;
                  return (
                    <button
                      key={scheme.id}
                      type="button"
                      onClick={() => handleChooseGameplan(scheme.id, activeDef)}
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        selected
                          ? 'bg-[#1D283A] border-amber-400 text-white'
                          : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-white">{scheme.title}</span>
                        {selected && <span className="text-[10px] font-mono-tabular text-amber-400">ACTIVE</span>}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {isNcaa ? scheme.ncaaNote : scheme.nflNote}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Defensive Emphasis
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEF_SCHEMES.map((scheme) => {
                  const selected = activeDef === scheme.id;
                  return (
                    <button
                      key={scheme.id}
                      type="button"
                      onClick={() => handleChooseGameplan(activeOff, scheme.id)}
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        selected
                          ? 'bg-[#1D283A] border-sky-400 text-white'
                          : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-white">{scheme.title}</span>
                        {selected && <span className="text-[10px] font-mono-tabular text-sky-400">ACTIVE</span>}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {isNcaa ? scheme.ncaaNote : scheme.nflNote}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {completedToday && lastResultMsg && (
        <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/40 p-4 flex items-center gap-3 text-emerald-200">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <div className="text-sm font-medium">{lastResultMsg}</div>
        </div>
      )}

      {practiceInjuryMsg && (
        <div className="rounded-xl bg-red-950/40 border border-red-500/45 p-4 flex items-center gap-3 text-red-200">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <div className="text-sm font-medium">{practiceInjuryMsg}</div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {practiceOptions.map((opt) => {
          const isSelected = selectedType === opt.type;
          return (
            <div
              key={opt.type}
              onClick={() => setSelectedType(opt.type)}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all ${
                isSelected
                  ? 'bg-[#1D283A] border-amber-400 shadow-xl'
                  : 'bg-[#131A26] border-white/10 hover:border-white/25'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[11px] font-mono-tabular font-semibold text-amber-400">
                    {opt.badge}
                  </span>
                  {opt.type === 'FILM_REVIEW' ? (
                    <BookOpen className="w-4 h-4 text-sky-400" />
                  ) : opt.type === 'WALKTHROUGH' ? (
                    <Shield className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Zap className="w-4 h-4 text-amber-400" />
                  )}
                </div>
                <h3 className="font-display font-bold text-lg text-white">{opt.title}</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{opt.desc}</p>
              </div>

              <div className="border-t border-white/10 pt-3 space-y-1 text-xs">
                <div className="flex items-center justify-between text-slate-400">
                  <span>Energy Cost:</span>
                  <span className="text-slate-200 font-semibold">{opt.energyCost}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Injury Risk:</span>
                  <span className="text-slate-200 font-semibold">{opt.injuryRisk}</span>
                </div>
                <div className="text-[11px] text-amber-400/90 font-medium mt-1">
                  {opt.benefits}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-2">
        <button
          onClick={handleRunPractice}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg transition-transform active:scale-95"
        >
          <Award className="w-4 h-4" />
          Execute Selected Session
        </button>
      </div>
    </div>
  );
};
