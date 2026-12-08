import React, { useMemo, useState } from 'react';
import { Award, Building2, CheckCircle2, Crown, PlusCircle, RotateCcw, Search, Shield, Users } from 'lucide-react';
import { OWNER_BOARDROOM_IMAGE, RETIREMENT_LEGACY_IMAGE } from '../data/nfl2026Teams';
import { ChampionRecord, OwnerCareerState, PendingExpansion, Player, Team } from '../types/nfl';
import { calculateFranchiseValuationB, getTeamRatings } from '../utils/franchiseEngine';
import { CreateTeamBuilder } from './CreateTeamBuilder';

interface PostSaleWorkflowModalProps {
  ownerCareer: OwnerCareerState;
  teams: Team[];
  players: Player[];
  champions: ChampionRecord[];
  seasonYear: number;
  currentWeek: number;
  onBuyExpansionTeam: (spec: PendingExpansion, expansionFeeB: number) => void;
  onJoinOwnershipGroup: (teamId: string, stakePct: number, buyInB: number) => void;
  onRetireFromLeague: () => void;
  onUnretireToChoice: () => void;
  onStartFreshDynasty: () => void;
}

const EXPANSION_FEE_B = 2.45;

export const PostSaleWorkflowModal: React.FC<PostSaleWorkflowModalProps> = ({
  ownerCareer,
  teams,
  players,
  champions,
  seasonYear,
  currentWeek,
  onBuyExpansionTeam,
  onJoinOwnershipGroup,
  onRetireFromLeague,
  onUnretireToChoice,
  onStartFreshDynasty,
}) => {
  const [selectedPath, setSelectedPath] = useState<'OVERVIEW' | 'EXPANSION' | 'JOIN_GROUP'>('OVERVIEW');
  const [teamSearch, setTeamSearch] = useState('');
  const [stakePct, setStakePct] = useState<number>(35);

  const champCountByTeam = useMemo(() => {
    const m = new Map<string, number>();
    champions.forEach((c) => {
      m.set(c.winnerTeamId, (m.get(c.winnerTeamId) ?? 0) + 1);
    });
    return m;
  }, [champions]);

  const userChampionshipsTotal = useMemo(() => {
    // Include rings across teams the owner sold + total champions summary
    return champions.length;
  }, [champions]);

  const eligibleGroupTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return teams
      .filter((t) => {
        if (t.id === ownerCareer.lastSoldTeamId) return false;
        if (!q) return true;
        return `${t.city} ${t.state ?? ''} ${t.name} ${t.abbr} ${t.ownerName ?? ''}`.toLowerCase().includes(q);
      })
      .map((t) => {
        const valB = calculateFranchiseValuationB(t, players, champCountByTeam.get(t.id) ?? 0);
        const rat = getTeamRatings(t, players);
        const buyInB = Number(((valB * stakePct) / 100).toFixed(2));
        return { team: t, valB, rat, buyInB };
      })
      .sort((a, b) => a.buyInB - b.buyInB);
  }, [teams, players, champCountByTeam, ownerCareer.lastSoldTeamId, teamSearch, stakePct]);

  if (ownerCareer.status === 'ACTIVE') return null;

  // ==================== RETIRED LEGACY SCREEN ====================
  if (ownerCareer.status === 'RETIRED') {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
        <div className="w-full max-w-4xl rounded-2xl bg-[#0D131D] border border-amber-500/30 overflow-hidden shadow-2xl my-auto">
          <div className="relative h-56 sm:h-64 bg-[#070A10]">
            <img
              src={RETIREMENT_LEGACY_IMAGE}
              alt="NFL Executive Legacy Showcase"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D131D] via-[#0D131D]/45 to-transparent p-6 flex flex-col justify-end">
              <div className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400 font-bold">
                EXECUTIVE LEGACY · RETIRED FROM THE NFL
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight mt-1">
                Billionaire Owner Career Summary
              </h1>
              <p className="text-sm text-slate-300 mt-1">
                Following the sale of {ownerCareer.lastSoldTeamName ?? 'your franchise'} to {ownerCareer.lastBuyerName ?? 'an ownership group'}, you have stepped away from day-to-day league governance.
              </p>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#131B29] border border-white/10 p-4">
                <div className="text-xs text-slate-400">Personal Net Wealth</div>
                <div className="font-display font-extrabold text-3xl text-emerald-400 tabular-nums mt-1">
                  ${ownerCareer.personalWealthB.toFixed(2)}B
                </div>
              </div>
              <div className="rounded-xl bg-[#131B29] border border-white/10 p-4">
                <div className="text-xs text-slate-400">Seasons as Owner</div>
                <div className="font-display font-extrabold text-3xl text-white tabular-nums mt-1">
                  {ownerCareer.seasonsOwned}
                </div>
              </div>
              <div className="rounded-xl bg-[#131B29] border border-white/10 p-4">
                <div className="text-xs text-slate-400">Franchises Sold</div>
                <div className="font-display font-extrabold text-3xl text-amber-400 tabular-nums mt-1">
                  {ownerCareer.franchisesSold.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#131B29] border border-white/10 p-4">
                <div className="text-xs text-slate-400">League Champions Logged</div>
                <div className="font-display font-extrabold text-3xl text-white tabular-nums mt-1">
                  {userChampionshipsTotal}
                </div>
              </div>
            </div>

            {ownerCareer.franchisesSold.length > 0 && (
              <div className="rounded-xl bg-[#131B29] border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
                  <Award className="w-4 h-4" />
                  Franchise Transaction Ledger
                </div>
                <div className="divide-y divide-white/5">
                  {ownerCareer.franchisesSold.map((rec, idx) => (
                    <div key={`${rec.teamId}_${idx}`} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-white">{rec.teamName}</span>
                        <span className="text-slate-400"> · Sold to {rec.buyerName} ({rec.seasonYear})</span>
                      </div>
                      <span className="font-mono-tabular font-bold text-emerald-400">
                        +${rec.salePriceB.toFixed(2)}B
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <button
                onClick={onStartFreshDynasty}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                Start Brand-New Franchise Dynasty
              </button>
              <button
                onClick={onUnretireToChoice}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                <Crown className="w-4 h-4" />
                Return to NFL (Buy Expansion or Join Ownership Group)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== POST-SALE 3-OPTION WORKFLOW ====================
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-2xl bg-[#0D131D] border border-amber-500/35 overflow-hidden shadow-2xl my-auto">
        {/* Sale Closed Header */}
        <div className="relative h-44 bg-[#070A10] border-b border-white/10">
          <img
            src={OWNER_BOARDROOM_IMAGE}
            alt="NFL Owners Boardroom Closing"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D131D] via-[#0D131D]/85 to-transparent p-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular uppercase tracking-widest text-emerald-400 font-bold">
                <CheckCircle2 className="w-4 h-4" />
                FRANCHISE SALE CLOSED · NFL OWNERS APPROVED
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight mt-1">
                Sold {ownerCareer.lastSoldTeamName} for ${ownerCareer.lastSalePriceB?.toFixed(2)}B
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                Buyer: <span className="text-white font-semibold">{ownerCareer.lastBuyerName}</span> · Choose your next chapter in the league.
              </p>
            </div>
            <div className="rounded-xl bg-[#080C12]/90 border border-white/10 px-4 py-2.5 text-right">
              <div className="text-[11px] text-slate-400">Your Personal Wealth</div>
              <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
                ${ownerCareer.personalWealthB.toFixed(2)}B
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Option Selector Cards (Always visible for instant switching) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setSelectedPath('EXPANSION')}
              className={`text-left rounded-xl p-5 border transition-colors flex flex-col justify-between gap-3 ${
                selectedPath === 'EXPANSION'
                  ? 'bg-[#172133] border-amber-400'
                  : 'bg-[#121926] border-white/10 hover:border-white/25'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <PlusCircle className="w-6 h-6 text-amber-400" />
                  <span className="text-xs font-mono-tabular text-amber-400 font-bold">
                    -${EXPANSION_FEE_B.toFixed(2)}B Fee
                  </span>
                </div>
                <h2 className="font-display font-bold text-2xl text-white mt-3">
                  1. Buy an Expansion Team
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Launch a brand-new NFL franchise from scratch using Create-A-Team (City, State, Name, Colors, Stadium) with 100% ownership.
                </p>
              </div>
              <div className="text-xs font-semibold text-amber-400">
                {selectedPath === 'EXPANSION' ? 'Configure Team Below ↓' : 'Select Option 1 →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPath('JOIN_GROUP')}
              className={`text-left rounded-xl p-5 border transition-colors flex flex-col justify-between gap-3 ${
                selectedPath === 'JOIN_GROUP'
                  ? 'bg-[#172133] border-amber-400'
                  : 'bg-[#121926] border-white/10 hover:border-white/25'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <Users className="w-6 h-6 text-sky-400" />
                  <span className="text-xs font-mono-tabular text-sky-400 font-bold">25%–45% Stake</span>
                </div>
                <h2 className="font-display font-bold text-2xl text-white mt-3">
                  2. Join Ownership Group
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Buy an operating partner stake in another NFL club, join their front office board, and lead football operations immediately.
                </p>
              </div>
              <div className="text-xs font-semibold text-sky-400">
                {selectedPath === 'JOIN_GROUP' ? 'Browse Teams Below ↓' : 'Select Option 2 →'}
              </div>
            </button>

            <button
              type="button"
              onClick={onRetireFromLeague}
              className="text-left rounded-xl p-5 border bg-[#121926] border-white/10 hover:border-emerald-400/50 transition-colors flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Award className="w-6 h-6 text-emerald-400" />
                  <span className="text-xs font-mono-tabular text-emerald-400 font-bold">
                    Keep ${ownerCareer.personalWealthB.toFixed(2)}B
                  </span>
                </div>
                <h2 className="font-display font-bold text-2xl text-white mt-3">
                  3. Retire From the League
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Step away at the top with your fortune intact, inspect your career legacy summary, or return later whenever you want.
                </p>
              </div>
              <div className="text-xs font-semibold text-emerald-400">Retire &amp; View Legacy →</div>
            </button>
          </div>

          {/* OPTION 1 VIEW: CREATE-A-TEAM EXPANSION */}
          {selectedPath === 'EXPANSION' && (
            <CreateTeamBuilder
              existingTeams={teams}
              seasonYear={seasonYear}
              currentWeek={currentWeek}
              mode="POST_SALE_EXPANSION"
              expansionFeeB={EXPANSION_FEE_B}
              personalWealthB={ownerCareer.personalWealthB}
              submitLabel={`Pay $${EXPANSION_FEE_B.toFixed(2)}B Expansion Fee & Launch Franchise`}
              onCreateTeam={(res) => onBuyExpansionTeam(res.spec, EXPANSION_FEE_B)}
              onCancel={() => setSelectedPath('OVERVIEW')}
            />
          )}

          {/* OPTION 2 VIEW: JOIN OWNERSHIP GROUP */}
          {selectedPath === 'JOIN_GROUP' && (
            <div className="rounded-xl bg-[#121926] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-2xl text-white">
                    Join an NFL Club Ownership Group
                  </h3>
                  <p className="text-xs text-slate-400">
                    Choose your equity stake percentage, then invest into any franchise looking for a co-managing partner.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080C12] border border-white/10 text-xs">
                    {[25, 35, 45].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setStakePct(pct)}
                        className={`px-3 py-1 rounded font-mono-tabular font-semibold ${
                          stakePct === pct ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {pct}% Stake
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                      placeholder="Filter club, city, owner..."
                      className="pl-8 pr-3 py-1.5 rounded-lg bg-[#080C12] border border-white/15 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[380px] overflow-y-auto pr-1">
                {eligibleGroupTeams.map(({ team, valB, rat, buyInB }) => {
                  const canAfford = ownerCareer.personalWealthB >= buyInB;
                  return (
                    <div
                      key={team.id}
                      className="rounded-xl bg-[#080C12] border border-white/10 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-9 h-9 rounded-lg flex items-center justify-center font-display font-bold text-xs text-white shrink-0 border"
                              style={{ backgroundColor: team.primaryColor, borderColor: team.secondaryColor }}
                            >
                              {team.abbr}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-white truncate">
                                {team.city} {team.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {team.conference} {team.division} · {team.wins}-{team.losses} · {rat.ovr} OVR
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Lead Group</span>
                            <span className="text-slate-200 truncate max-w-[160px]">{team.ownerName ?? 'Club Group'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Club Valuation</span>
                            <span className="font-mono-tabular text-white">${valB.toFixed(2)}B</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">{stakePct}% Buy-In</span>
                            <span className="font-mono-tabular font-bold text-amber-400">${buyInB.toFixed(2)}B</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onJoinOwnershipGroup(team.id, stakePct, buyInB)}
                        className="w-full py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        {canAfford ? `Join ${team.abbr} (${stakePct}% · $${buyInB.toFixed(2)}B)` : 'Insufficient Wealth'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {selectedPath === 'OVERVIEW' && (
            <div className="rounded-xl bg-[#121926] border border-white/10 px-5 py-4 flex items-center gap-3 text-xs text-slate-300">
              <Shield className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Select Option 1 to create and own a brand-new expansion franchise, Option 2 to buy into an existing NFL ownership group, or Option 3 to retire from the league.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
