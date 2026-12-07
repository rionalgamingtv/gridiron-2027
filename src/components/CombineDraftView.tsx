import React, { useMemo, useState } from 'react';
import { Award, Bookmark, CheckCircle2, Eye, FastForward, MapPin, Play, Sparkles, Timer } from 'lucide-react';
import { DraftPick, DraftProspect, Player, Position, Team } from '../types/nfl';
import { computeDraftOrder } from '../utils/franchiseEngine';

interface CombineDraftViewProps {
  teams: Team[];
  players: Player[];
  userTeam: Team;
  draftYear: number;
  draftHostCity: string;
  draftHostVenue: string;
  prospects: DraftProspect[];
  draftPicks: DraftPick[];
  scoutingPoints: number;
  combineCompleted: boolean;
  draftActive: boolean;
  draftCursor: number; // 0 .. orderedPicks.length
  onRunCombine: () => void;
  onScoutProspect: (prospectId: string) => void;
  onToggleWatchlist: (prospectId: string) => void;
  onStartDraft: () => void;
  onUserDraftPlayer: (prospectId: string, orderedPick: DraftPick & { overall: number }) => void;
  onSimNextPick: (orderedPick: DraftPick & { overall: number }) => void;
  onSimToUserPick: (orderedPicks: (DraftPick & { overall: number })[]) => void;
  onSimAllDraft: (orderedPicks: (DraftPick & { overall: number })[]) => void;
  onFinalizeDraft: () => void;
}

type SubTab = 'COMBINE' | 'DRAFT';
type SortKey = 'GRADE' | 'FORTY' | 'BENCH' | 'VERT' | 'ROUND';

export const CombineDraftView: React.FC<CombineDraftViewProps> = ({
  teams,
  userTeam,
  draftYear,
  draftHostCity,
  draftHostVenue,
  prospects,
  draftPicks,
  scoutingPoints,
  combineCompleted,
  draftActive,
  draftCursor,
  onRunCombine,
  onScoutProspect,
  onToggleWatchlist,
  onStartDraft,
  onUserDraftPlayer,
  onSimNextPick,
  onSimToUserPick,
  onSimAllDraft,
  onFinalizeDraft,
}) => {
  const [subTab, setSubTab] = useState<SubTab>(draftActive ? 'DRAFT' : 'COMBINE');
  const [posFilter, setPosFilter] = useState<'ALL' | 'WATCHLIST' | Position>('ALL');
  const [roundFilter, setRoundFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortKey>('GRADE');

  const teamMap = useMemo(() => {
    const m = new Map<string, Team>();
    teams.forEach((t) => m.set(t.id, t));
    return m;
  }, [teams]);

  // Build full ordered 7-round pick list for draftYear respecting traded picks
  const orderedPicks = useMemo(() => {
    const baseOrder = computeDraftOrder(teams);
    const rankMap = new Map<string, number>();
    baseOrder.forEach((t, idx) => rankMap.set(t.id, idx));

    const yearPicks = draftPicks.filter((pk) => pk.year === draftYear);
    const list: (DraftPick & { overall: number })[] = [];

    for (let round = 1; round <= 7; round++) {
      const roundPicks = yearPicks
        .filter((pk) => pk.round === round)
        .sort(
          (a, b) =>
            (rankMap.get(a.originalTeamId) ?? 99) - (rankMap.get(b.originalTeamId) ?? 99)
        );
      roundPicks.forEach((pk) => {
        list.push({ ...pk, overall: list.length + 1 });
      });
    }
    return list;
  }, [teams, draftPicks, draftYear]);

  const draftFinished = draftActive && draftCursor >= orderedPicks.length;
  const currentPick =
    draftActive && draftCursor < orderedPicks.length ? orderedPicks[draftCursor] : null;
  const onTheClockTeam = currentPick ? teamMap.get(currentPick.ownerTeamId) ?? null : null;
  const isUserOnClock = currentPick?.ownerTeamId === userTeam.id;

  const availableProspects = useMemo(() => {
    let list = prospects.filter((p) => !p.draftedByTeamId);
    if (posFilter === 'WATCHLIST') {
      list = list.filter((p) => p.watchlisted);
    } else if (posFilter !== 'ALL') {
      list = list.filter((p) => p.position === posFilter);
    }
    if (roundFilter > 0) {
      list = list.filter((p) => p.projectedRound === roundFilter);
    }
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'FORTY') return a.fortyYard - b.fortyYard;
      if (sortBy === 'BENCH') return b.benchReps - a.benchReps;
      if (sortBy === 'VERT') return b.verticalJump - a.verticalJump;
      if (sortBy === 'ROUND') return a.projectedRound - b.projectedRound || b.combineGrade - a.combineGrade;
      return b.combineGrade - a.combineGrade;
    });
    return sorted;
  }, [prospects, posFilter, roundFilter, sortBy]);

  const draftedProspects = useMemo(
    () =>
      prospects
        .filter((p) => Boolean(p.draftedByTeamId))
        .sort((a, b) => (b.draftedPick ?? 0) - (a.draftedPick ?? 0)),
    [prospects]
  );

  const userDraftClass = useMemo(
    () =>
      prospects
        .filter((p) => p.draftedByTeamId === userTeam.id)
        .sort((a, b) => (a.draftedPick ?? 0) - (b.draftedPick ?? 0)),
    [prospects, userTeam.id]
  );

  const userUpcomingPicks = useMemo(
    () =>
      orderedPicks
        .slice(draftCursor)
        .filter((pk) => pk.ownerTeamId === userTeam.id),
    [orderedPicks, draftCursor, userTeam.id]
  );

  const fastestForty = useMemo(
    () => [...prospects].sort((a, b) => a.fortyYard - b.fortyYard)[0],
    [prospects]
  );
  const strongestBench = useMemo(
    () => [...prospects].sort((a, b) => b.benchReps - a.benchReps)[0],
    [prospects]
  );

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold mb-1">
            <MapPin className="w-3.5 h-3.5" />
            <span>{draftYear} NFL Draft Host City: {draftHostCity} · {draftHostVenue}</span>
          </div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            {draftYear} NFL Scouting Combine &amp; NFL Draft
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            March Combine in Indianapolis followed by the Late-April NFL Draft live from {draftHostCity}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#131A26] border border-white/10 px-4 py-2 text-right">
            <div className="text-[11px] text-slate-400">Private Workouts Left</div>
            <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums leading-none mt-0.5">
              {scoutingPoints}
            </div>
          </div>

          {!combineCompleted ? (
            <button
              onClick={onRunCombine}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              <Timer className="w-4 h-4" />
              Run {draftYear} NFL Combine
            </button>
          ) : !draftActive ? (
            <button
              onClick={() => {
                onStartDraft();
                setSubTab('DRAFT');
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              <Play className="w-4 h-4 fill-current" />
              Enter {draftYear} NFL Draft War Room
            </button>
          ) : null}
        </div>
      </div>

      {/* SUB-TABS */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#131A26] border border-white/10 w-fit">
        <button
          onClick={() => setSubTab('COMBINE')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
            subTab === 'COMBINE' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          NFL Scouting Combine ({prospects.length} Prospects)
        </button>
        <button
          onClick={() => setSubTab('DRAFT')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
            subTab === 'DRAFT' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          {draftYear} NFL Draft War Room
          {draftActive && !draftFinished ? ` (Pick #${draftCursor + 1})` : ''}
        </button>
      </div>

      {/* COMBINE KPI HIGHLIGHTS */}
      {combineCompleted && fastestForty && strongestBench && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
            <div className="text-xs text-amber-400 font-semibold">FASTEST 40-YARD DASH</div>
            <div className="font-display font-extrabold text-2xl text-white mt-1">
              {fastestForty.name} ({fastestForty.position})
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
              {fastestForty.fortyYard.toFixed(2)}s · {fastestForty.college}
            </div>
          </div>

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
            <div className="text-xs text-sky-400 font-semibold">BENCH PRESS LEADER (225 LBS)</div>
            <div className="font-display font-extrabold text-2xl text-white mt-1">
              {strongestBench.name} ({strongestBench.position})
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
              {strongestBench.benchReps} Reps · {strongestBench.college}
            </div>
          </div>

          <div className="rounded-xl bg-[#131A26] border border-white/10 p-4">
            <div className="text-xs text-emerald-400 font-semibold">{userTeam.abbr} DRAFT CAPITAL</div>
            <div className="font-display font-extrabold text-2xl text-white mt-1 tabular-nums">
              {orderedPicks.filter((pk) => pk.ownerTeamId === userTeam.id).length} Picks
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
              {userUpcomingPicks.length > 0
                ? `Next: Rd ${userUpcomingPicks[0].round} (#${userUpcomingPicks[0].overall} Ovr)`
                : 'No remaining picks'}
            </div>
          </div>
        </div>
      )}

      {/* DRAFT WAR ROOM ON-THE-CLOCK BANNER */}
      {subTab === 'DRAFT' && (
        <div className="rounded-xl bg-[#131A26] border border-amber-500/35 p-5">
          {!draftActive ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-amber-400 font-semibold">
                  HOSTED LIVE IN {draftHostCity.toUpperCase()} · {draftHostVenue.toUpperCase()}
                </div>
                <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                  Start the {draftYear} 7-Round NFL Draft
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Draft order is seeded by current franchise standings and includes all traded picks.
                  {!combineCompleted ? ' Tip: Run the NFL Scouting Combine first to unlock 40-yard times!' : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!combineCompleted && (
                  <button
                    onClick={onRunCombine}
                    className="px-4 py-2.5 rounded-lg bg-[#0B0F17] border border-white/15 hover:border-amber-400 text-xs font-semibold text-white"
                  >
                    Run Combine First
                  </button>
                )}
                <button
                  onClick={onStartDraft}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Launch {draftHostCity.split(',')[0]} Draft
                </button>
              </div>
            </div>
          ) : draftFinished ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs text-emerald-400 font-semibold">
                    {draftYear} NFL DRAFT IN {draftHostCity.toUpperCase()} COMPLETE
                  </div>
                  <h2 className="font-display font-extrabold text-2xl text-white">
                    All {orderedPicks.length} Draft Picks Signed to 4-Year Rookie Deals
                  </h2>
                </div>
              </div>
              <button
                onClick={onFinalizeDraft}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                <Sparkles className="w-4 h-4" />
                Lock Draft &amp; Advance to July Training Camp →
              </button>
            </div>
          ) : currentPick && onTheClockTeam ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center font-display font-extrabold text-lg text-white border border-white/20 shrink-0"
                  style={{ backgroundColor: onTheClockTeam.primaryColor }}
                >
                  {onTheClockTeam.abbr}
                </div>
                <div>
                  <div className="text-xs text-amber-400 font-semibold">
                    ON THE CLOCK · ROUND {currentPick.round} · PICK #{currentPick.overall} OVERALL
                  </div>
                  <h2 className="font-display font-extrabold text-2xl text-white mt-0.5">
                    {onTheClockTeam.city} {onTheClockTeam.name}
                    {isUserOnClock ? ' — YOUR PICK!' : ''}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {currentPick.originalTeamId !== currentPick.ownerTeamId
                      ? `Acquired via trade from ${teamMap.get(currentPick.originalTeamId)?.abbr}`
                      : 'Original draft selection'}
                    {!isUserOnClock && userUpcomingPicks[0]
                      ? ` · Your next pick: Round ${userUpcomingPicks[0].round} (#${userUpcomingPicks[0].overall})`
                      : ''}
                  </p>
                </div>
              </div>

              {!isUserOnClock && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onSimNextPick(currentPick)}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Sim Next Pick
                  </button>
                  <button
                    onClick={() => onSimToUserPick(orderedPicks)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    Sim to My Pick
                  </button>
                  <button
                    onClick={() => onSimAllDraft(orderedPicks)}
                    className="px-3.5 py-2 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-white"
                  >
                    Auto-Draft All
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* MAIN WORKSPACE GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: PROSPECT / BIG BOARD TABLE */}
        <div
          className={`${
            subTab === 'DRAFT' ? 'lg:col-span-8' : 'lg:col-span-12'
          } rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-4`}
        >
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'WATCHLIST', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S'] as const).map(
                (pos) => (
                  <button
                    key={pos}
                    onClick={() => setPosFilter(pos)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      posFilter === pos
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B0F17] text-slate-400 hover:text-white border border-white/10'
                    }`}
                  >
                    {pos === 'WATCHLIST' ? 'Watchlist' : pos}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <select
                value={roundFilter}
                onChange={(e) => setRoundFilter(Number(e.target.value))}
                className="rounded-lg bg-[#0B0F17] border border-white/15 px-2.5 py-1 text-white"
              >
                <option value={0}>All 7 Rounds</option>
                <option value={1}>Round 1 Proj</option>
                <option value={2}>Round 2 Proj</option>
                <option value={3}>Round 3 Proj</option>
                <option value={4}>Round 4 Proj</option>
                <option value={5}>Round 5 Proj</option>
                <option value={6}>Round 6 Proj</option>
                <option value={7}>Round 7 Proj</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-lg bg-[#0B0F17] border border-white/15 px-2.5 py-1 text-white"
              >
                <option value="GRADE">Sort: Combine Grade</option>
                <option value="ROUND">Sort: Projected Round</option>
                <option value="FORTY">Sort: Fastest 40-Yd</option>
                <option value="BENCH">Sort: Bench Reps</option>
                <option value="VERT">Sort: Vertical Jump</option>
              </select>
            </div>
          </div>

          {/* Prospect Table */}
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-[#0E141E] z-10">
                <tr className="text-slate-400 border-b border-white/10">
                  <th className="text-left py-2.5 px-3">PROSPECT</th>
                  <th className="text-left py-2.5 px-2">POS</th>
                  <th className="text-center py-2.5 px-2">PROJ</th>
                  <th className="text-right py-2.5 px-2">GRADE</th>
                  <th className="text-right py-2.5 px-2">40-YD</th>
                  <th className="text-right py-2.5 px-2">BENCH</th>
                  <th className="text-right py-2.5 px-2">VERT</th>
                  <th className="text-right py-2.5 px-2">SCOUT OVR</th>
                  <th className="text-right py-2.5 px-3">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {availableProspects.map((pr) => (
                  <tr key={pr.id} className="hover:bg-white/[0.03]">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onToggleWatchlist(pr.id)}
                          className={`p-1 rounded ${
                            pr.watchlisted ? 'text-amber-400' : 'text-slate-600 hover:text-slate-300'
                          }`}
                          title="Toggle Draft Watchlist"
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${pr.watchlisted ? 'fill-current' : ''}`} />
                        </button>
                        <div>
                          <div className="font-semibold text-white">{pr.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {pr.college} · Age {pr.age}
                            {pr.scouted ? ` · ${pr.potential}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-2 font-mono-tabular font-bold text-amber-400">{pr.position}</td>
                    <td className="py-2 px-2 text-center font-mono-tabular text-slate-300">
                      Rd {pr.projectedRound}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular font-bold text-white">
                      {combineCompleted ? pr.combineGrade.toFixed(2) : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular text-emerald-400">
                      {combineCompleted ? `${pr.fortyYard.toFixed(2)}s` : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                      {combineCompleted ? `${pr.benchReps}` : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular text-slate-300">
                      {combineCompleted ? `${pr.verticalJump.toFixed(1)}"` : '—'}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular">
                      {pr.scouted ? (
                        <span className="font-bold text-amber-400">
                          {pr.trueOvr} OVR ({pr.spd} SPD)
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {pr.scoutedRange[0]}–{pr.scoutedRange[1]}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!pr.scouted && (
                          <button
                            disabled={scoutingPoints <= 0}
                            onClick={() => onScoutProspect(pr.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B0F17] border border-white/15 hover:border-amber-400 disabled:opacity-35 text-slate-200 text-[11px]"
                          >
                            <Eye className="w-3 h-3 text-amber-400" />
                            Scout
                          </button>
                        )}
                        {subTab === 'DRAFT' && draftActive && isUserOnClock && currentPick && (
                          <button
                            onClick={() => onUserDraftPlayer(pr.id, currentPick)}
                            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px]"
                          >
                            Draft
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT: DRAFT TRACKER & MY HAUL (in Draft War Room) */}
        {subTab === 'DRAFT' && (
          <div className="lg:col-span-4 space-y-4">
            {/* My Franchise Draft Class */}
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="font-display font-bold text-lg text-white">
                  {userTeam.abbr} Draft Picks ({userDraftClass.length})
                </h3>
              </div>
              {userDraftClass.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No picks made yet. Select a prospect when {userTeam.abbr} is on the clock.
                </p>
              ) : (
                <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                  {userDraftClass.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-lg bg-[#0B0F17] border border-white/10 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-white">
                          {d.position} {d.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Rd {d.draftedRound} · Pick #{d.draftedPick} · {d.potential}
                        </div>
                      </div>
                      <span className="font-mono-tabular font-bold text-amber-400">{d.trueOvr} OVR</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Draft Board Feed */}
            <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-2.5">
              <h3 className="font-display font-bold text-lg text-white">
                {draftYear} NFL Draft Tracker
              </h3>
              {draftedProspects.length === 0 ? (
                <p className="text-xs text-slate-400">Draft picks will appear live here as teams select.</p>
              ) : (
                <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                  {draftedProspects.map((d) => {
                    const tm = d.draftedByTeamId ? teamMap.get(d.draftedByTeamId) : null;
                    return (
                      <div
                        key={d.id}
                        className="py-1.5 px-2.5 rounded bg-[#0B0F17] border border-white/5 flex items-center justify-between text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono-tabular text-amber-400 mr-1.5">
                            #{d.draftedPick}
                          </span>
                          <span className="font-semibold text-slate-300 mr-1.5">{tm?.abbr}</span>
                          <span className="text-white font-medium truncate">
                            {d.position} {d.name}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0 ml-2">
                          {d.trueOvr} OVR
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
