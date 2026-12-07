import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { CpuTradeOffer, DraftPick, Player, Position, Team } from '../types/nfl';
import {
  calculateTeamPayroll,
  evaluateTradeProposal,
  generateCpuTradeOffers,
  getPickTradeValue,
  getPlayerTradeValue,
  getTeamRatings,
  getTeamRoster,
} from '../utils/franchiseEngine';

interface TradeCenterViewProps {
  teams: Team[];
  players: Player[];
  draftPicks: DraftPick[];
  userTeam: Team;
  upcomingDraftYear: number;
  onExecuteTrade: (params: {
    partnerTeamId: string;
    userPlayerIds: string[];
    partnerPlayerIds: string[];
    userPickIds: string[];
    partnerPickIds: string[];
  }) => void;
}

export const TradeCenterView: React.FC<TradeCenterViewProps> = ({
  teams,
  players,
  draftPicks,
  userTeam,
  upcomingDraftYear,
  onExecuteTrade,
}) => {
  const otherTeams = useMemo(
    () => teams.filter((t) => t.id !== userTeam.id),
    [teams, userTeam.id]
  );

  const [partnerTeamId, setPartnerTeamId] = useState<string>(otherTeams[0]?.id ?? '');
  const [userPosFilter, setUserPosFilter] = useState<'ALL' | Position>('ALL');
  const [partnerPosFilter, setPartnerPosFilter] = useState<'ALL' | Position>('ALL');

  const [selUserPlayers, setSelUserPlayers] = useState<string[]>([]);
  const [selPartnerPlayers, setSelPartnerPlayers] = useState<string[]>([]);
  const [selUserPicks, setSelUserPicks] = useState<string[]>([]);
  const [selPartnerPicks, setSelPartnerPicks] = useState<string[]>([]);

  const [cpuOffers, setCpuOffers] = useState<CpuTradeOffer[]>(() =>
    generateCpuTradeOffers(userTeam, teams, players, draftPicks, upcomingDraftYear)
  );
  const [tradeToast, setTradeToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const partnerTeam = useMemo(
    () => otherTeams.find((t) => t.id === partnerTeamId) ?? otherTeams[0],
    [otherTeams, partnerTeamId]
  );

  const userRoster = useMemo(
    () =>
      getTeamRoster(userTeam.id, players, true).filter(
        (p) => userPosFilter === 'ALL' || p.position === userPosFilter
      ),
    [userTeam.id, players, userPosFilter]
  );

  const partnerRoster = useMemo(
    () =>
      partnerTeam
        ? getTeamRoster(partnerTeam.id, players, true).filter(
            (p) => partnerPosFilter === 'ALL' || p.position === partnerPosFilter
          )
        : [],
    [partnerTeam, players, partnerPosFilter]
  );

  const userPicks = useMemo(
    () =>
      draftPicks
        .filter((pk) => pk.ownerTeamId === userTeam.id)
        .sort((a, b) => a.year - b.year || a.round - b.round),
    [draftPicks, userTeam.id]
  );

  const partnerPicks = useMemo(
    () =>
      partnerTeam
        ? draftPicks
            .filter((pk) => pk.ownerTeamId === partnerTeam.id)
            .sort((a, b) => a.year - b.year || a.round - b.round)
        : [],
    [draftPicks, partnerTeam]
  );

  const userPay = useMemo(() => calculateTeamPayroll(userTeam, players), [userTeam, players]);
  const partnerPay = useMemo(
    () => (partnerTeam ? calculateTeamPayroll(partnerTeam, players) : null),
    [partnerTeam, players]
  );

  const selectedUserPlayerObjs = useMemo(
    () => players.filter((p) => selUserPlayers.includes(p.id)),
    [players, selUserPlayers]
  );
  const selectedPartnerPlayerObjs = useMemo(
    () => players.filter((p) => selPartnerPlayers.includes(p.id)),
    [players, selPartnerPlayers]
  );
  const selectedUserPickObjs = useMemo(
    () => draftPicks.filter((pk) => selUserPicks.includes(pk.id)),
    [draftPicks, selUserPicks]
  );
  const selectedPartnerPickObjs = useMemo(
    () => draftPicks.filter((pk) => selPartnerPicks.includes(pk.id)),
    [draftPicks, selPartnerPicks]
  );

  const evaluation = useMemo(() => {
    if (!partnerTeam) return null;
    return evaluateTradeProposal({
      userTeam,
      partnerTeam,
      userPlayers: selectedUserPlayerObjs,
      partnerPlayers: selectedPartnerPlayerObjs,
      userPicks: selectedUserPickObjs,
      partnerPicks: selectedPartnerPickObjs,
      allTeams: teams,
      allPlayers: players,
      upcomingDraftYear,
    });
  }, [
    userTeam,
    partnerTeam,
    selectedUserPlayerObjs,
    selectedPartnerPlayerObjs,
    selectedUserPickObjs,
    selectedPartnerPickObjs,
    teams,
    players,
    upcomingDraftYear,
  ]);

  const toggleItem = (id: string, list: string[], setList: (next: string[]) => void, maxTotal: number, currentOtherCount: number) => {
    if (list.includes(id)) {
      setList(list.filter((x) => x !== id));
    } else if (list.length + currentOtherCount < maxTotal) {
      setList([...list, id]);
    }
  };

  const clearSelections = () => {
    setSelUserPlayers([]);
    setSelPartnerPlayers([]);
    setSelUserPicks([]);
    setSelPartnerPicks([]);
  };

  const handlePropose = () => {
    if (!partnerTeam || !evaluation) return;
    if (!evaluation.accepted) {
      setTradeToast({ ok: false, msg: evaluation.reason });
      return;
    }
    onExecuteTrade({
      partnerTeamId: partnerTeam.id,
      userPlayerIds: selUserPlayers,
      partnerPlayerIds: selPartnerPlayers,
      userPickIds: selUserPicks,
      partnerPickIds: selPartnerPicks,
    });
    setTradeToast({
      ok: true,
      msg: `Trade completed with ${partnerTeam.city} ${partnerTeam.name}!`,
    });
    clearSelections();
    setCpuOffers(generateCpuTradeOffers(userTeam, teams, players, draftPicks, upcomingDraftYear));
  };

  const handleAcceptCpuOffer = (offer: CpuTradeOffer) => {
    const partner = teams.find((t) => t.id === offer.partnerTeamId);
    if (!partner) return;
    const uPl = players.filter((p) => offer.userPlayerIds.includes(p.id));
    const pPl = players.filter((p) => offer.partnerPlayerIds.includes(p.id));
    const uPk = draftPicks.filter((pk) => offer.userPickIds.includes(pk.id));
    const pPk = draftPicks.filter((pk) => offer.partnerPickIds.includes(pk.id));

    const check = evaluateTradeProposal({
      userTeam,
      partnerTeam: partner,
      userPlayers: uPl,
      partnerPlayers: pPl,
      userPicks: uPk,
      partnerPicks: pPk,
      allTeams: teams,
      allPlayers: players,
      upcomingDraftYear,
    });
    if (!check.capOkUser || !check.capOkPartner) {
      setTradeToast({ ok: false, msg: check.reason });
      return;
    }

    onExecuteTrade({
      partnerTeamId: offer.partnerTeamId,
      userPlayerIds: offer.userPlayerIds,
      partnerPlayerIds: offer.partnerPlayerIds,
      userPickIds: offer.userPickIds,
      partnerPickIds: offer.partnerPickIds,
    });
    setTradeToast({
      ok: true,
      msg: `Accepted trade offer from ${partner.city} ${partner.name}!`,
    });
    setCpuOffers((prev) => prev.filter((o) => o.id !== offer.id));
  };

  const loadOfferIntoMachine = (offer: CpuTradeOffer) => {
    setPartnerTeamId(offer.partnerTeamId);
    setSelUserPlayers(offer.userPlayerIds);
    setSelUserPicks(offer.userPickIds);
    setSelPartnerPlayers(offer.partnerPlayerIds);
    setSelPartnerPicks(offer.partnerPickIds);
    setTradeToast(null);
  };

  const teamAbbr = (id: string) => teams.find((t) => t.id === id)?.abbr ?? id.toUpperCase();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">
            NFL Trade Center &amp; Asset Desk
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Swap players and {upcomingDraftYear}–{upcomingDraftYear + 1} draft picks under the $301.2M salary cap or review incoming CPU offers.
          </p>
        </div>

        <button
          onClick={() =>
            setCpuOffers(generateCpuTradeOffers(userTeam, teams, players, draftPicks, upcomingDraftYear))
          }
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#131A26] hover:bg-[#1B2536] border border-white/15 text-xs font-semibold text-white"
        >
          <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
          Shop Assets / Refresh CPU Offers
        </button>
      </div>

      {tradeToast && (
        <div
          className={`rounded-lg px-4 py-3 text-sm flex items-center gap-2 border ${
            tradeToast.ok
              ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
              : 'bg-red-950/40 border-red-500/35 text-red-200'
          }`}
        >
          {tradeToast.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{tradeToast.msg}</span>
        </div>
      )}

      {/* INCOMING CPU TRADE OFFERS */}
      {cpuOffers.length > 0 && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h2 className="font-display font-bold text-xl text-white">Incoming CPU GM Trade Offers</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cpuOffers.map((offer) => {
              const pTeam = teams.find((t) => t.id === offer.partnerTeamId);
              if (!pTeam) return null;
              const sendPlayers = players.filter((p) => offer.userPlayerIds.includes(p.id));
              const sendPicks = draftPicks.filter((pk) => offer.userPickIds.includes(pk.id));
              const getPlayers = players.filter((p) => offer.partnerPlayerIds.includes(p.id));
              const getPicks = draftPicks.filter((pk) => offer.partnerPickIds.includes(pk.id));

              return (
                <div
                  key={offer.id}
                  className="rounded-lg bg-[#0B0F17] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-amber-400">
                        {pTeam.city} {pTeam.name} Offer
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-400">
                        {pTeam.wins}-{pTeam.losses}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{offer.pitch}</p>
                    <div className="grid grid-cols-2 gap-2 mt-2 text-[11px]">
                      <div className="bg-[#131A26] rounded p-2 border border-white/5">
                        <div className="text-slate-400 mb-0.5">You Send</div>
                        {sendPlayers.map((p) => (
                          <div key={p.id} className="text-white font-medium truncate">
                            {p.position} {p.name} ({p.ovr})
                          </div>
                        ))}
                        {sendPicks.map((pk) => (
                          <div key={pk.id} className="text-amber-300 font-mono-tabular">
                            {pk.year} Rd {pk.round} ({teamAbbr(pk.originalTeamId)})
                          </div>
                        ))}
                      </div>
                      <div className="bg-[#131A26] rounded p-2 border border-white/5">
                        <div className="text-slate-400 mb-0.5">You Receive</div>
                        {getPlayers.map((p) => (
                          <div key={p.id} className="text-emerald-300 font-medium truncate">
                            {p.position} {p.name} ({p.ovr})
                          </div>
                        ))}
                        {getPicks.map((pk) => (
                          <div key={pk.id} className="text-emerald-300 font-mono-tabular">
                            {pk.year} Rd {pk.round} ({teamAbbr(pk.originalTeamId)})
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAcceptCpuOffer(offer)}
                      className="flex-1 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      Accept Deal
                    </button>
                    <button
                      onClick={() => loadOfferIntoMachine(offer)}
                      className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-slate-200 hover:bg-white/5"
                    >
                      Counter
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TRADE EVALUATION BAR */}
      {evaluation && partnerTeam && (
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-xs text-slate-400">{userTeam.abbr} Package Value</div>
                <div className="font-display font-extrabold text-2xl text-white tabular-nums">
                  {evaluation.userTotalValue.toLocaleString()} pts
                </div>
              </div>
              <ArrowLeftRight className="w-5 h-5 text-amber-400" />
              <div>
                <div className="text-xs text-slate-400">{partnerTeam.abbr} Package Value</div>
                <div className="font-display font-extrabold text-2xl text-amber-400 tabular-nums">
                  {evaluation.partnerTotalValue.toLocaleString()} pts
                </div>
              </div>
              <div className="hidden sm:block pl-3 border-l border-white/10 text-xs">
                <div className="text-slate-400">
                  Post-Trade Cap: {userTeam.abbr}{' '}
                  <span className={evaluation.capOkUser ? 'text-emerald-400 font-mono-tabular' : 'text-red-400 font-mono-tabular'}>
                    ${evaluation.userNewCapSpace.toFixed(1)}M
                  </span>{' '}
                  · {partnerTeam.abbr}{' '}
                  <span className={evaluation.capOkPartner ? 'text-emerald-400 font-mono-tabular' : 'text-red-400 font-mono-tabular'}>
                    ${evaluation.partnerNewCapSpace.toFixed(1)}M
                  </span>
                </div>
                <div className={`mt-0.5 font-medium ${evaluation.accepted ? 'text-emerald-400' : 'text-slate-300'}`}>
                  {evaluation.reason}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={clearSelections}
                className="px-3.5 py-2 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-white"
              >
                Clear
              </button>
              <button
                onClick={handlePropose}
                className={`px-5 py-2 rounded-lg font-bold text-sm transition-colors ${
                  evaluation.accepted
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                Propose Trade
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TWO-COLUMN TRADE BUILDER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT: USER TEAM */}
        <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <div className="text-xs text-amber-400 font-semibold">YOUR FRANCHISE ASSETS</div>
              <h3 className="font-display font-bold text-xl text-white">
                {userTeam.city} {userTeam.name} ({userTeam.wins}-{userTeam.losses})
              </h3>
            </div>
            <div className="text-right text-xs">
              <div className="text-slate-400">Cap Space</div>
              <div className="font-mono-tabular font-bold text-emerald-400">
                ${userPay.capSpace.toFixed(1)}M
              </div>
            </div>
          </div>

          {/* Draft Picks */}
          <div>
            <div className="text-xs text-slate-400 mb-1.5">
              Owned Draft Picks ({userPicks.length}) — click to add (max 5 assets)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {userPicks.map((pk) => {
                const selected = selUserPicks.includes(pk.id);
                return (
                  <button
                    key={pk.id}
                    onClick={() =>
                      toggleItem(pk.id, selUserPicks, setSelUserPicks, 5, selUserPlayers.length)
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular border transition-colors ${
                      selected
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                        : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {pk.year} R{pk.round}
                    {pk.originalTeamId !== userTeam.id ? ` (${teamAbbr(pk.originalTeamId)})` : ''} ·{' '}
                    {getPickTradeValue(pk, teams, upcomingDraftYear)}p
                  </button>
                );
              })}
            </div>
          </div>

          {/* Position Filter + Players */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">Roster ({selUserPlayers.length} selected)</span>
            <select
              value={userPosFilter}
              onChange={(e) => setUserPosFilter(e.target.value as 'ALL' | Position)}
              className="rounded-lg bg-[#0B0F17] border border-white/15 px-2.5 py-1 text-xs text-white"
            >
              <option value="ALL">All Positions</option>
              {(['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'] as Position[]).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-white/5 pr-1">
            {userRoster.map((p) => {
              const selected = selUserPlayers.includes(p.id);
              const val = getPlayerTradeValue(p);
              return (
                <button
                  key={p.id}
                  onClick={() =>
                    toggleItem(p.id, selUserPlayers, setSelUserPlayers, 5, selUserPicks.length)
                  }
                  className={`w-full py-2 px-2.5 flex items-center justify-between text-left transition-colors rounded ${
                    selected ? 'bg-amber-500/15 border border-amber-400/50' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      <span className="font-mono-tabular text-amber-400 mr-1.5">{p.position}</span>
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-tabular">
                      {p.ovr} OVR · Age {p.age} · ${p.salary.toFixed(1)}M/yr
                      {(p.injuryWeeks ?? 0) > 0 || p.onInjuredReserve ? (
                        <span className="ml-1.5 text-orange-300 font-semibold">
                          · {p.onInjuredReserve ? `IR (${p.injuryWeeks ?? 0}w)` : `Inj ${p.injuryWeeks}w`}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <div className="text-xs font-mono-tabular font-bold text-slate-200">{val} pts</div>
                    <div className="text-[10px] text-amber-400">{selected ? 'Selected' : '+ Add'}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: PARTNER TEAM */}
        {partnerTeam && partnerPay && (
          <div className="rounded-xl bg-[#131A26] border border-white/10 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs text-sky-400 font-semibold mb-1">
                  SELECT TRADE PARTNER
                </label>
                <select
                  value={partnerTeam.id}
                  onChange={(e) => {
                    setPartnerTeamId(e.target.value);
                    setSelPartnerPlayers([]);
                    setSelPartnerPicks([]);
                  }}
                  className="w-full rounded-lg bg-[#0B0F17] border border-white/15 px-3 py-1.5 text-sm font-semibold text-white"
                >
                  {otherTeams.map((t) => {
                    const rat = getTeamRatings(t, players);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.city} {t.name} ({t.wins}-{t.losses} · {rat.ovr} OVR)
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="text-right text-xs">
                <div className="text-slate-400">Cap Space</div>
                <div className="font-mono-tabular font-bold text-emerald-400">
                  ${partnerPay.capSpace.toFixed(1)}M
                </div>
              </div>
            </div>

            {/* Partner Draft Picks */}
            <div>
              <div className="text-xs text-slate-400 mb-1.5">
                {partnerTeam.abbr} Draft Picks ({partnerPicks.length}) — click to request
              </div>
              <div className="flex flex-wrap gap-1.5">
                {partnerPicks.map((pk) => {
                  const selected = selPartnerPicks.includes(pk.id);
                  return (
                    <button
                      key={pk.id}
                      onClick={() =>
                        toggleItem(
                          pk.id,
                          selPartnerPicks,
                          setSelPartnerPicks,
                          5,
                          selPartnerPlayers.length
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular border transition-colors ${
                        selected
                          ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold'
                          : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {pk.year} R{pk.round}
                      {pk.originalTeamId !== partnerTeam.id ? ` (${teamAbbr(pk.originalTeamId)})` : ''} ·{' '}
                      {getPickTradeValue(pk, teams, upcomingDraftYear)}p
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Position Filter + Partner Players */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">
                {partnerTeam.abbr} Roster ({selPartnerPlayers.length} requested)
              </span>
              <select
                value={partnerPosFilter}
                onChange={(e) => setPartnerPosFilter(e.target.value as 'ALL' | Position)}
                className="rounded-lg bg-[#0B0F17] border border-white/15 px-2.5 py-1 text-xs text-white"
              >
                <option value="ALL">All Positions</option>
                {(['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'] as Position[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="max-h-[380px] overflow-y-auto divide-y divide-white/5 pr-1">
              {partnerRoster.map((p) => {
                const selected = selPartnerPlayers.includes(p.id);
                const val = getPlayerTradeValue(p);
                return (
                  <button
                    key={p.id}
                    onClick={() =>
                      toggleItem(
                        p.id,
                        selPartnerPlayers,
                        setSelPartnerPlayers,
                        5,
                        selPartnerPicks.length
                      )
                    }
                    className={`w-full py-2 px-2.5 flex items-center justify-between text-left transition-colors rounded ${
                      selected ? 'bg-sky-500/15 border border-sky-400/50' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        <span className="font-mono-tabular text-sky-400 mr-1.5">{p.position}</span>
                        {p.name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular">
                        {p.ovr} OVR · Age {p.age} · ${p.salary.toFixed(1)}M/yr
                        {(p.injuryWeeks ?? 0) > 0 || p.onInjuredReserve ? (
                          <span className="ml-1.5 text-orange-300 font-semibold">
                            · {p.onInjuredReserve ? `IR (${p.injuryWeeks ?? 0}w)` : `Inj ${p.injuryWeeks}w`}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="text-xs font-mono-tabular font-bold text-slate-200">{val} pts</div>
                      <div className="text-[10px] text-sky-400">{selected ? 'Requested' : '+ Request'}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
