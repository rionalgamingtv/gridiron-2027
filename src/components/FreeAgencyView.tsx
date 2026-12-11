import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Search, UserPlus } from 'lucide-react';
import { SALARY_CAP_2026 } from '../data/nfl2026Teams';
import { NflBlacklistEntry, Player, Position, Team } from '../types/nfl';
import { calculateTeamPayroll, findBlacklistEntry } from '../utils/franchiseEngine';

interface FreeAgencyViewProps {
  userTeam: Team;
  players: Player[];
  nflBlacklist?: NflBlacklistEntry[];
  onSignFreeAgent: (playerId: string, salary: number, years: number) => void;
}

const POS_FILTERS: ('ALL' | Position)[] = ['ALL', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];

export const FreeAgencyView: React.FC<FreeAgencyViewProps> = ({
  userTeam,
  players,
  nflBlacklist = [],
  onSignFreeAgent,
}) => {
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'OVR' | 'PRICE'>('OVR');
  const [offerPlayer, setOfferPlayer] = useState<Player | null>(null);
  const [offerSalary, setOfferSalary] = useState<number>(5.0);
  const [offerYears, setOfferYears] = useState<number>(2);
  const [feedback, setFeedback] = useState<string | null>(null);

  const payroll = useMemo(() => calculateTeamPayroll(userTeam, players), [userTeam, players]);

  const freeAgents = useMemo(() => {
    return players
      .filter((p) => p.teamId === null)
      .filter((p) => posFilter === 'ALL' || p.position === posFilter)
      .filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
      .sort((a, b) => (sortBy === 'OVR' ? b.ovr - a.ovr : a.askingPrice - b.askingPrice));
  }, [players, posFilter, search, sortBy]);

  const openNegotiation = (p: Player) => {
    const blocked = findBlacklistEntry(p.name, nflBlacklist);
    if (blocked) {
      setFeedback(`${p.name} is on the NFL Blacklist and cannot be signed (${blocked.reason}).`);
      return;
    }
    setOfferPlayer(p);
    setOfferSalary(p.askingPrice);
    setOfferYears(p.age >= 32 ? 1 : 3);
    setFeedback(null);
  };

  const acceptanceChance = useMemo(() => {
    if (!offerPlayer) return 0;
    const ratio = offerSalary / Math.max(1.0, offerPlayer.askingPrice);
    const yearBonus = (offerYears - 1) * 4;
    return Math.min(99, Math.max(10, Math.round((ratio - 0.65) * 180 + yearBonus)));
  }, [offerPlayer, offerSalary, offerYears]);

  const submitOffer = () => {
    if (!offerPlayer) return;
    const blocked = findBlacklistEntry(offerPlayer.name, nflBlacklist);
    if (blocked) {
      setFeedback(`${offerPlayer.name} is on the NFL Blacklist and cannot be signed (${blocked.reason}).`);
      setOfferPlayer(null);
      return;
    }
    if (offerSalary > payroll.capSpace) {
      setFeedback(`Insufficient Cap Space: Offer ($${offerSalary.toFixed(1)}M) exceeds available space ($${payroll.capSpace.toFixed(1)}M). Cut or restructure a player first.`);
      return;
    }
    const accepted = Math.random() * 100 <= acceptanceChance;
    if (accepted) {
      onSignFreeAgent(offerPlayer.id, offerSalary, offerYears);
      setOfferPlayer(null);
      setFeedback(`${offerPlayer.name} signed a ${offerYears}-year, $${offerSalary.toFixed(1)}M/yr deal with ${userTeam.city}!`);
    } else {
      setFeedback(`${offerPlayer.name} declined your $${offerSalary.toFixed(1)}M/yr offer. Increase the annual salary or add years.`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Cap Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            NFL Free Agency Market
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Negotiate contracts with unsigned veterans and released players while staying under the ${SALARY_CAP_2026.toFixed(1)}M salary cap.
          </p>
        </div>

        <div className="rounded-xl bg-[#131A26] border border-white/10 px-5 py-3 flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">{userTeam.abbr} Cap Space</div>
            <div className={`font-display font-extrabold text-2xl tabular-nums ${payroll.capSpace < 5 ? 'text-red-400' : 'text-emerald-400'}`}>
              ${payroll.capSpace.toFixed(1)}M
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Available Players</div>
            <div className="font-display font-extrabold text-2xl text-white tabular-nums">{freeAgents.length}</div>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/35 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#131A26] border border-white/10">
          {POS_FILTERS.map((pos) => (
            <button
              key={pos}
              onClick={() => setPosFilter(pos)}
              className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap ${
                posFilter === pos ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search free agents..."
              className="w-full rounded-lg bg-[#131A26] border border-white/10 pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'OVR' | 'PRICE')}
            className="rounded-lg bg-[#131A26] border border-white/10 px-3 py-1.5 text-xs text-white"
          >
            <option value="OVR">Sort: Highest OVR</option>
            <option value="PRICE">Sort: Lowest Salary</option>
          </select>
        </div>
      </div>

      {/* Free Agents Table */}
      <div className="rounded-xl bg-[#131A26] border border-white/10 overflow-hidden">
        {freeAgents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No free agents match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#0E141E] text-xs text-slate-400">
                  <th className="text-left py-3 px-4">Player</th>
                  <th className="text-left py-3 px-3">Pos</th>
                  <th className="text-right py-3 px-3">Age</th>
                  <th className="text-right py-3 px-3">OVR</th>
                  <th className="text-right py-3 px-3">SPD</th>
                  <th className="text-right py-3 px-3">Disc</th>
                  <th className="text-right py-3 px-3">Asking / Yr</th>
                  <th className="text-right py-3 px-4">Negotiate</th>
                </tr>
              </thead>
              <tbody>
                {freeAgents.map((p) => {
                  const canAfford = payroll.capSpace >= p.askingPrice;
                  const blacklistEntry = findBlacklistEntry(p.name, nflBlacklist);
                  return (
                    <tr key={p.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                      <td className="py-2.5 px-4 font-medium text-white">
                        {p.name}
                        {blacklistEntry && (
                          <div className="text-[11px] font-normal text-red-400">
                            NFL Blacklist · {blacklistEntry.reason}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-300">{p.position}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-400">{p.age}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-amber-400">{p.ovr}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-300">{p.spd}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-400">{p.discipline}</td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-white">
                        ${p.askingPrice.toFixed(1)}M
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {blacklistEntry ? (
                          <button
                            disabled
                            title={blacklistEntry.reason}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-950/40 border border-red-500/30 text-red-300 cursor-not-allowed whitespace-nowrap"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Blacklisted
                          </button>
                        ) : (
                          <button
                            onClick={() => openNegotiation(p)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                            }`}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Offer Contract
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Contract Offer Modal */}
      {offerPlayer && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-[#131A26] border border-white/15 p-6 space-y-4">
            <div className="border-b border-white/10 pb-3">
              <div className="text-xs text-amber-400 font-semibold">
                {offerPlayer.position} · {offerPlayer.ovr} OVR · Age {offerPlayer.age}
              </div>
              <h3 className="font-display font-bold text-2xl text-white mt-0.5">
                Contract Offer: {offerPlayer.name}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Asking Market Value: ${offerPlayer.askingPrice.toFixed(1)}M / year · Your Cap Space: ${payroll.capSpace.toFixed(1)}M
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Annual Salary (Cap Hit)</span>
                  <span className="font-mono-tabular font-bold text-white">${offerSalary.toFixed(1)}M / yr</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={Math.max(25, Math.round(offerPlayer.askingPrice * 1.6))}
                  step={0.5}
                  value={offerSalary}
                  onChange={(e) => setOfferSalary(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Contract Length</span>
                  <span className="font-mono-tabular font-bold text-white">{offerYears} Years</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((yr) => (
                    <button
                      key={yr}
                      onClick={() => setOfferYears(yr)}
                      className={`py-1.5 rounded text-xs font-mono-tabular border ${
                        offerYears === yr
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                          : 'bg-[#0B0F17] border-white/10 text-slate-300'
                      }`}
                    >
                      {yr}Y
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-[#0B0F17] border border-white/10 p-3 flex items-center justify-between text-xs">
                <span className="text-slate-400">Player Interest Likelihood</span>
                <span
                  className={`font-mono-tabular font-bold ${
                    acceptanceChance >= 75 ? 'text-emerald-400' : acceptanceChance >= 45 ? 'text-amber-400' : 'text-red-400'
                  }`}
                >
                  {acceptanceChance}%
                </span>
              </div>

              {offerSalary > payroll.capSpace && (
                <div className="text-xs text-red-400">
                  Offer exceeds remaining salary cap (${payroll.capSpace.toFixed(1)}M). Lower offer or release a player.
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setOfferPlayer(null)}
                className="px-4 py-2 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={submitOffer}
                disabled={offerSalary > payroll.capSpace}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold"
              >
                Submit Contract Offer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
