import React, { useState } from 'react';
import { Activity, AlertTriangle, Award, BookOpen, CheckCircle, Shield, Zap } from 'lucide-react';
import { ScheduledGame, Team } from '../types/nfl';

export type PracticeType = 'LIGHT_NO_PADS' | 'LIGHT_WITH_PADS' | 'TOUGH_NO_PADS' | 'TOUGH_WITH_PADS' | 'WALKTHROUGH' | 'FILM_REVIEW';

interface PracticeHubProps {
  userTeam: Team;
  userNextGame?: ScheduledGame | null;
  injuredCount?: number;
  irCount?: number;
  onCompletePractice: (type: PracticeType, boostSummary: string) => string | null | void;
}

export const PracticeHubView: React.FC<PracticeHubProps> = ({
  userTeam,
  userNextGame,
  injuredCount = 0,
  irCount = 0,
  onCompletePractice,
}) => {
  const [selectedType, setSelectedType] = useState<PracticeType>('LIGHT_WITH_PADS');
  const [completedToday, setCompletedToday] = useState(false);
  const [lastResultMsg, setLastResultMsg] = useState<string | null>(null);
  const [practiceInjuryMsg, setPracticeInjuryMsg] = useState<string | null>(null);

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
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131A26] border border-white/10 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
            <Activity className="w-4 h-4" />
            <span>TEAM PRACTICE &amp; FILM STUDY FACILITY</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl text-white mt-1">
            {userTeam.city} {userTeam.name} Practice &amp; Film Hub
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Prepare your squad between games with tailored practices (with/without pads) or review game film in the auditorium.
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">Next Matchup</div>
          <div className="font-display font-bold text-base text-amber-400">
            {userNextGame ? `Week ${userNextGame.week}` : 'Bye Week / Offseason'}
          </div>
          {(injuredCount > 0 || irCount > 0) && (
            <div className="text-[11px] text-orange-300 mt-0.5 tabular-nums">
              Sideline Report: {injuredCount} Out · {irCount} On IR
            </div>
          )}
        </div>
      </div>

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
                  <span className="text-[10px] font-mono-tabular font-bold px-2 py-0.5 rounded bg-black/40 text-amber-400 border border-white/10">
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
