"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  LockKeyhole,
  LogOut,
  Pause,
  Plus,
  Play,
  Radio,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Trophy,
  Undo2,
  UsersRound
} from "lucide-react";
import { formatBall } from "@/lib/cricket/balls";
import { OUTCOMES } from "@/lib/cricket/constants";
import {
  getActiveInnings,
  getBallPredictions,
  getBallResultLabel,
  getBallsForInnings,
  getCurrentBall,
  getCurrentProfile,
  getLiveActivity,
  getLeaderboard,
  getMatchAnalytics,
  getLastScoredBall,
  getMatch,
  getMatchInnings,
  getParticipantCount,
  getResponseRate,
  getStatusLabel
} from "@/lib/state/selectors";
import { useAppState } from "@/components/shared/AppStateProvider";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Ball, Outcome } from "@/types/domain";

function OutcomePicker({
  value,
  onChange,
  disabled
}: {
  value: Outcome | "";
  onChange: (outcome: Outcome) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {OUTCOMES.map((option) => (
        <button
          key={option.outcome}
          type="button"
          disabled={disabled}
          onClick={() => onChange(option.outcome)}
          className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-bold transition ${
            value === option.outcome
              ? "border-pitch-orange bg-pitch-orange text-[#08111E]"
              : "border-white/10 bg-white/5 text-slate-100 hover:bg-white/10"
          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function HistoryBall({
  ball,
  matchId,
  isMostRecent
}: {
  ball: Ball;
  matchId: string;
  isMostRecent: boolean;
}) {
  const { state, correctOutcome } = useAppState();
  const [correction, setCorrection] = useState<Outcome | "">(ball.actualOutcome ?? "");
  const predictions = getBallPredictions(state, ball.id);
  const correct = predictions.filter((prediction) => prediction.isCorrect === true).length;
  const points = predictions.reduce((total, prediction) => total + prediction.pointsAwarded, 0);
  const canCorrect = ball.status === "scored" && isMostRecent && correction && correction !== ball.actualOutcome;

  return (
    <article className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-black text-white">
            {formatBall(ball.overNumber, ball.ballNumber)}
          </span>
          <StatusBadge ball={ball} label={getStatusLabel(ball)} />
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 sm:grid-cols-4">
          <span>Responses: {predictions.length}</span>
          <span>Correct: {correct}</span>
          <span>Points: {points}</span>
          <span>Outcome: {getBallResultLabel(ball)}</span>
        </div>
      </div>

      {ball.status === "scored" ? (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <select
            value={correction}
            onChange={(event) => setCorrection(event.target.value as Outcome)}
            className="h-10 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-sm font-semibold text-white"
            aria-label={`Correct result for over ${formatBall(ball.overNumber, ball.ballNumber)}`}
          >
            {OUTCOMES.map((option) => (
              <option key={option.outcome} value={option.outcome}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!canCorrect}
            onClick={() => correction && correctOutcome(matchId, ball.id, correction)}
            className="h-10 rounded-lg bg-pitch-orange px-3 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
          >
            Edit Result
          </button>
        </div>
      ) : null}
    </article>
  );
}

export function AdminPage({ matchId, adminAuthenticated = false }: { matchId: string; adminAuthenticated?: boolean }) {
  const router = useRouter();
  const {
    state,
    hydrated,
    currentProfile,
    setCurrentUser,
    clearMatchData,
    createTournamentMatch,
    createMatchSnapshot,
    abandonMatch,
    correctCurrentBallNumber,
    deleteTournamentMatch,
    endInningsEarly,
    markCurrentBallFreeHit,
    openCurrentBall,
    lockCurrentBall,
    pauseMatch,
    reopenCurrentBall,
    removeParticipant,
    resumeMatch,
    scoreCurrentBall,
    scoreSpecialBall,
    setActiveMatch,
    setActiveInnings,
    undoLastAction,
    updateMatchDetails
  } = useAppState();
  const [selectedOutcome, setSelectedOutcome] = useState<Outcome | "">("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState(false);
  const [clearConfirm, setClearConfirm] = useState("");
  const [pendingDeleteMatchId, setPendingDeleteMatchId] = useState("");
  const [createForm, setCreateForm] = useState({
    teamA: "",
    teamB: "",
    tournamentName: "Boundary Battle 2026",
    predictionOversLimit: "10"
  });
  const [editForm, setEditForm] = useState({
    teamA: "",
    teamB: "",
    tournamentName: "",
    predictionOversLimit: "10"
  });
  const [ballNumberForm, setBallNumberForm] = useState({
    overNumber: "0",
    ballNumber: "1"
  });
  const match = getMatch(state, matchId);
  const innings = getActiveInnings(state, match);
  const inningsList = getMatchInnings(state, matchId);
  const currentBall = getCurrentBall(state, matchId);
  const historyBalls = getBallsForInnings(state, innings);
  const lastScoredBall = getLastScoredBall(state, match);
  const responseRate = getResponseRate(state, matchId, currentBall?.id);
  const participantCount = getParticipantCount(state, matchId);
  const profile = getCurrentProfile(state);

  useEffect(() => {
    if (!hydrated || !adminAuthenticated || currentProfile?.role === "admin") {
      return;
    }

    const adminProfile = state.profiles.find((candidate) => candidate.role === "admin");
    if (adminProfile) {
      setCurrentUser(adminProfile.id);
    }
  }, [adminAuthenticated, currentProfile?.role, hydrated, setCurrentUser, state.profiles]);

  useEffect(() => {
    if (!match) {
      return;
    }

    setEditForm({
      teamA: match.teamA,
      teamB: match.teamB,
      tournamentName: match.tournamentName ?? "",
      predictionOversLimit: String(match.predictionOversLimit)
    });
  }, [match?.id, match?.predictionOversLimit, match?.teamA, match?.teamB, match?.tournamentName]);

  useEffect(() => {
    if (!hydrated || match) {
      return;
    }

    const fallbackMatchId =
      state.matches.find((candidate) => candidate.id === state.activeMatchId)?.id ??
      state.matches.find((candidate) => candidate.status === "live")?.id ??
      state.matches[0]?.id;

    if (fallbackMatchId && fallbackMatchId !== matchId) {
      router.replace(`/admin/${fallbackMatchId}`);
    }
  }, [hydrated, match, matchId, router, state.activeMatchId, state.matches]);

  useEffect(() => {
    if (!currentBall) {
      return;
    }

    setBallNumberForm({
      overNumber: String(currentBall.overNumber),
      ballNumber: String(currentBall.ballNumber)
    });
  }, [currentBall?.ballNumber, currentBall?.id, currentBall?.overNumber]);

  const currentPredictions = getBallPredictions(state, currentBall?.id);
  const leaderboardEntries = getLeaderboard(state, matchId);
  const liveActivity = getLiveActivity(state, matchId, currentBall?.id);
  const analytics = getMatchAnalytics(state, matchId);
  const snapshots = useMemo(
    () =>
      [...(state.matchSnapshots ?? [])]
        .filter((snapshot) => snapshot.matchId === matchId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [matchId, state.matchSnapshots]
  );
  const auditLog = useMemo(
    () => [...(state.auditLog ?? [])].filter((entry) => entry.matchId === matchId).slice(-8).reverse(),
    [matchId, state.auditLog]
  );
  const tournamentMatches = useMemo(
    () =>
      [...state.matches].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [state.matches]
  );
  const currentSummary = useMemo(
    () => ({
      responses: currentPredictions.length,
      correct: currentPredictions.filter((prediction) => prediction.isCorrect === true).length,
      points: currentPredictions.reduce((total, prediction) => total + prediction.pointsAwarded, 0)
    }),
    [currentPredictions]
  );

  if (!hydrated) {
    return <LoadingSkeleton />;
  }

  if (!match) {
    if (state.matches.length > 0) {
      return <LoadingSkeleton />;
    }

    return (
      <EmptyState
        title="Invalid match"
        body="The admin console could not find this match."
        href="/admin/boundary-battle-2026-ind-aus"
        action="Open demo admin"
      />
    );
  }

  if (currentProfile?.role !== "admin") {
    if (adminAuthenticated) {
      return <LoadingSkeleton />;
    }

    return (
      <EmptyState
        title="Admin access required"
        body="Switch to the admin profile in the top bar to operate match controls."
        href={`/predict/${match.id}`}
        action="Back to prediction"
      />
    );
  }

  const perform = (action: () => void, message: string) => {
    if (busyAction) {
      return;
    }

    setError("");
    setBusyAction(true);
    try {
      action();
      setNotice(message);
      window.setTimeout(() => setNotice(""), 1800);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action could not be completed.");
    } finally {
      window.setTimeout(() => setBusyAction(false), 500);
    }
  };

  const activateMatch = (nextMatchId: string) => {
    setPendingDeleteMatchId("");
    if (nextMatchId === state.activeMatchId) {
      router.push(`/admin/${nextMatchId}`);
      return;
    }

    perform(() => {
      setActiveMatch(nextMatchId);
      router.push(`/admin/${nextMatchId}`);
    }, "Active match switched");
  };

  const deleteMatch = (targetMatchId: string) => {
    const targetMatch = getMatch(state, targetMatchId);
    if (!targetMatch) {
      setError("That match is no longer available.");
      return;
    }

    if (pendingDeleteMatchId !== targetMatchId) {
      setError("");
      setNotice(`Click delete again to remove ${targetMatch.teamA} vs ${targetMatch.teamB}`);
      setPendingDeleteMatchId(targetMatchId);
      return;
    }

    perform(() => {
      const fallbackId = deleteTournamentMatch(targetMatchId);
      setPendingDeleteMatchId("");
      router.push(`/admin/${fallbackId}`);
    }, "Match deleted");
  };

  const submitCreateMatch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPendingDeleteMatchId("");
    perform(() => {
      const createdMatchId = createTournamentMatch({
        teamA: createForm.teamA,
        teamB: createForm.teamB,
        tournamentName: createForm.tournamentName,
        predictionOversLimit: Number(createForm.predictionOversLimit)
      });
      setCreateForm({
        teamA: "",
        teamB: "",
        tournamentName: createForm.tournamentName,
        predictionOversLimit: createForm.predictionOversLimit
      });
      router.push(`/admin/${createdMatchId}`);
    }, "Match created");
  };

  const submitMatchDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPendingDeleteMatchId("");
    perform(() => {
      updateMatchDetails(match.id, {
        teamA: editForm.teamA,
        teamB: editForm.teamB,
        tournamentName: editForm.tournamentName,
        predictionOversLimit: Number(editForm.predictionOversLimit)
      });
    }, "Match details updated");
  };

  const downloadMatchSnapshot = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      match,
      innings: state.innings.filter((candidate) => candidate.matchId === match.id),
      balls: state.balls.filter((ball) => state.innings.some((innings) => innings.matchId === match.id && innings.id === ball.inningsId)),
      predictions: state.predictions.filter((prediction) =>
        state.balls.some((ball) =>
          ball.id === prediction.ballId &&
          state.innings.some((innings) => innings.matchId === match.id && innings.id === ball.inningsId)
        )
      ),
      participants: state.participants.filter((participant) => participant.matchId === match.id),
      leaderboard: leaderboardEntries,
      analytics,
      auditLog,
      snapshots
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${match.id}-final-snapshot.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const canOpen = currentBall?.status === "pending";
  const canLock = currentBall?.status === "open";
  const canScore = currentBall?.status === "locked" && Boolean(selectedOutcome);
  const canScoreSpecial = Boolean(currentBall) && currentBall?.status !== "scored";
  const canReopen = currentBall?.status === "locked";
  const canUndo = (state.undoStack ?? []).some((entry) => entry.matchId === matchId);
  const isPaused = match.status === "paused";
  const finished = !currentBall;
  const canClear = clearConfirm.trim().toUpperCase() === "CLEAR";
  const specialEvents = [
    { event: "three", label: "3 Runs", message: "3 runs recorded" },
    { event: "wide", label: "Wide", message: "Wide recorded; ball repeated" },
    { event: "no_ball", label: "No-ball", message: "No-ball recorded; free hit set" },
    { event: "dead_ball", label: "Dead Ball", message: "Dead ball recorded; ball repeated" },
    { event: "cancelled", label: "Cancel Ball", message: "Ball cancelled and repeated" },
    { event: "repeat_ball", label: "No Result - Repeat", message: "No result recorded; ball repeated" }
  ] as const;

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="pill border-pitch-orange/30 bg-pitch-orange/10 text-xs font-bold text-pitch-orange">
          <ShieldCheck size={15} aria-hidden />
          Admin Screen
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge ball={currentBall} label={finished ? "Prediction Window Finished" : getStatusLabel(currentBall)} />
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST" });
              router.refresh();
            }}
            className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
          >
            <LogOut size={15} aria-hidden />
            Log out
          </button>
        </div>
      </div>

      <section className="panel grid gap-5 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-400">Tournament admin</p>
            <h2 className="text-xl font-black text-white">Matches & Teams</h2>
          </div>
          <span className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200">
            <Trophy size={15} aria-hidden />
            {tournamentMatches.length} match{tournamentMatches.length === 1 ? "" : "es"}
          </span>
        </div>

        <div className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="grid gap-2 text-sm font-bold text-slate-200">
            Switch active match
            <select
              value={state.activeMatchId || match.id}
              disabled={busyAction}
              onChange={(event) => activateMatch(event.target.value)}
              className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none"
            >
              {tournamentMatches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.teamA} vs {item.teamB}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busyAction || tournamentMatches.length < 2}
            onClick={() => deleteMatch(match.id)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-4 text-sm font-black text-red-100 transition hover:bg-red-400/15 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/10 disabled:text-slate-400"
          >
            <Trash2 size={16} aria-hidden />
            {pendingDeleteMatchId === match.id ? "Confirm Delete" : "Delete Match"}
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="grid gap-3">
            {tournamentMatches.map((item) => (
              <article
                key={item.id}
                className={`grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_auto] sm:items-center ${
                  item.id === state.activeMatchId ? "border-pitch-orange/60 bg-pitch-orange/10" : "border-white/10 bg-white/5"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-slate-200">
                      {item.status}
                    </span>
                    {item.id === state.activeMatchId ? (
                      <span className="rounded-full bg-pitch-orange px-2.5 py-1 text-xs font-black text-[#08111E]">
                        Active
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-2 truncate text-base font-black text-white">
                    {item.teamA} vs {item.teamB}
                  </h3>
                  <p className="truncate text-xs font-semibold text-slate-400">
                    {item.tournamentName ?? "Tournament"} - {item.predictionOversLimit} overs
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <button
                    type="button"
                    disabled={busyAction || item.id === state.activeMatchId}
                    onClick={() => activateMatch(item.id)}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg bg-pitch-orange px-3 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a] disabled:cursor-default disabled:bg-white/10 disabled:text-slate-400"
                  >
                    {item.id === state.activeMatchId ? "Active" : "Make Active"}
                  </button>
                  <Link
                    href={`/predict/${item.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg bg-pitch-orange px-3 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a]"
                  >
                    Predict
                  </Link>
                  <button
                    type="button"
                    disabled={busyAction || tournamentMatches.length < 2}
                    onClick={() => deleteMatch(item.id)}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg border border-red-400/30 bg-red-400/10 px-3 text-sm font-bold text-red-100 transition hover:bg-red-400/15 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/10 disabled:text-slate-400"
                  >
                    {pendingDeleteMatchId === item.id ? "Confirm" : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="grid gap-4">
            <form className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-4" onSubmit={submitCreateMatch}>
              <div>
                <p className="text-sm font-semibold text-slate-400">New fixture</p>
                <h3 className="text-lg font-black text-white">Create Match</h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-bold text-slate-200">
                  Team A
                  <input
                    value={createForm.teamA}
                    onChange={(event) => setCreateForm((current) => ({ ...current, teamA: event.target.value }))}
                    className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none placeholder:text-slate-500"
                    placeholder="India"
                    maxLength={36}
                    required
                  />
                </label>
                <label className="grid gap-2 text-sm font-bold text-slate-200">
                  Team B
                  <input
                    value={createForm.teamB}
                    onChange={(event) => setCreateForm((current) => ({ ...current, teamB: event.target.value }))}
                    className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none placeholder:text-slate-500"
                    placeholder="Australia"
                    maxLength={36}
                    required
                  />
                </label>
              </div>
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Tournament
                <input
                  value={createForm.tournamentName}
                  onChange={(event) => setCreateForm((current) => ({ ...current, tournamentName: event.target.value }))}
                  className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none placeholder:text-slate-500"
                  placeholder="Boundary Battle 2026"
                  maxLength={52}
                  required
                />
              </label>
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Prediction overs
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={createForm.predictionOversLimit}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, predictionOversLimit: event.target.value }))
                  }
                  className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={busyAction}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-pitch-orange px-4 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a]"
              >
                <Plus size={16} aria-hidden />
                Add Match
              </button>
            </form>

            <form className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-4" onSubmit={submitMatchDetails}>
              <div>
                <p className="text-sm font-semibold text-slate-400">Current fixture</p>
                <h3 className="text-lg font-black text-white">Edit Teams</h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-bold text-slate-200">
                  Team A
                  <input
                    value={editForm.teamA}
                    onChange={(event) => setEditForm((current) => ({ ...current, teamA: event.target.value }))}
                    className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none placeholder:text-slate-500"
                    maxLength={36}
                    required
                  />
                </label>
                <label className="grid gap-2 text-sm font-bold text-slate-200">
                  Team B
                  <input
                    value={editForm.teamB}
                    onChange={(event) => setEditForm((current) => ({ ...current, teamB: event.target.value }))}
                    className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none placeholder:text-slate-500"
                    maxLength={36}
                    required
                  />
                </label>
              </div>
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Tournament
                <input
                  value={editForm.tournamentName}
                  onChange={(event) => setEditForm((current) => ({ ...current, tournamentName: event.target.value }))}
                  className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none placeholder:text-slate-500"
                  maxLength={52}
                  required
                />
              </label>
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Prediction overs
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={editForm.predictionOversLimit}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, predictionOversLimit: event.target.value }))
                  }
                  className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={busyAction}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-200 px-4 text-sm font-black text-[#08111F] transition hover:bg-white"
              >
                <Save size={16} aria-hidden />
                Save Match
              </button>
            </form>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <aside className="panel grid gap-4 rounded-lg p-5">
          <div>
            <p className="text-sm font-semibold text-slate-400">Match</p>
            <h1 className="mt-1 text-2xl font-black text-white">
              {match.teamA} vs {match.teamB}
            </h1>
            <p className="mt-1 text-sm font-semibold text-pitch-orange">{match.tournamentName}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Participants</p>
              <p className="mt-2 text-2xl font-black">{participantCount}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Limit</p>
              <p className="mt-2 text-2xl font-black">{match.predictionOversLimit} overs</p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-bold text-slate-200">Active innings</p>
            <div className="grid grid-cols-2 gap-2">
              {inningsList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => perform(() => setActiveInnings(match.id, item.inningsNumber), `Innings ${item.inningsNumber} active`)}
                  className={`rounded-lg border px-3 py-3 text-sm font-black transition ${
                    item.inningsNumber === match.activeInningsNumber
                      ? "border-pitch-orange bg-pitch-orange text-[#08111E]"
                      : "border-white/10 bg-white/5 text-slate-100 hover:bg-white/10"
                  }`}
                >
                  {item.battingTeam}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-slate-300">
            <div className="flex items-center justify-between gap-3">
              <span>Operator</span>
              <strong className="text-white">{profile?.displayName}</strong>
            </div>
          </div>
        </aside>

        <div className="panel grid gap-5 rounded-lg p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-400">Current ball</p>
              <h2 className="mt-1 text-5xl font-black text-pitch-orange">
                {currentBall ? formatBall(currentBall.overNumber, currentBall.ballNumber) : "9.6"}
              </h2>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-right">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Responses</p>
              <p className="mt-1 text-2xl font-black">
                {responseRate.responses}/{responseRate.total}
              </p>
              <p className="text-xs font-semibold text-pitch-green">{responseRate.percent}%</p>
            </div>
          </div>

          {finished ? (
            <div className="rounded-lg border border-pitch-orange/25 bg-pitch-orange/10 px-4 py-3 text-sm font-bold text-pitch-orange">
              Prediction window finished for this innings.
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              disabled={!canOpen}
              onClick={() => perform(() => openCurrentBall(match.id), "Predictions opened")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-black text-[#07111F] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
            >
              <Radio size={17} aria-hidden />
              Open
            </button>
            <button
              type="button"
              disabled={!canLock}
              onClick={() => perform(() => lockCurrentBall(match.id), "Predictions locked")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-slate-200 px-4 text-sm font-black text-[#07111F] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
            >
              <LockKeyhole size={17} aria-hidden />
              Lock
            </button>
            <button
              type="button"
              disabled={!canScore}
              onClick={() =>
                selectedOutcome &&
                perform(() => {
                  scoreCurrentBall(match.id, selectedOutcome);
                  setSelectedOutcome("");
                }, "Ball scored; next predictions opened")
              }
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-pitch-orange px-4 text-sm font-black text-[#07111F] transition hover:bg-[#ffc15a] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
            >
              <CheckCircle2 size={17} aria-hidden />
              Confirm & Score
            </button>
          </div>

          <div className="grid gap-3">
            <p className="text-sm font-bold text-slate-200">Actual outcome</p>
            <OutcomePicker value={selectedOutcome} onChange={setSelectedOutcome} disabled={currentBall?.status !== "locked"} />
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-slate-400">Responses</p>
              <p className="mt-1 text-xl font-black">{currentSummary.responses}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-slate-400">Correct</p>
              <p className="mt-1 text-xl font-black">{currentSummary.correct}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-slate-400">Points</p>
              <p className="mt-1 text-xl font-black">{currentSummary.points}</p>
            </div>
          </div>

          {notice ? (
            <div className="rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm font-bold text-emerald-100">
              {notice}
            </div>
          ) : null}
          {error ? (
            <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm font-bold text-red-100">
              {error}
            </div>
          ) : null}
        </div>
      </div>

      <section className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
        <div className="panel grid gap-5 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-400">Emergency controls</p>
              <h2 className="text-xl font-black text-white">Safety & Extras</h2>
            </div>
            <span className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200">
              <AlertTriangle size={15} aria-hidden />
              Audited
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => perform(() => undoLastAction(match.id), "Last admin action undone")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-sm font-bold text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Undo2 size={16} aria-hidden />
              Undo Last Action
            </button>
            <button
              type="button"
              disabled={!canReopen}
              onClick={() => perform(() => reopenCurrentBall(match.id), "Predictions reopened")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 text-sm font-bold text-emerald-100 transition hover:bg-emerald-400/15 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/10 disabled:text-slate-400"
            >
              <Radio size={16} aria-hidden />
              Reopen Locked
            </button>
            <button
              type="button"
              onClick={() =>
                perform(() => (isPaused ? resumeMatch(match.id) : pauseMatch(match.id)), isPaused ? "Match resumed" : "Match paused")
              }
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-200 px-3 text-sm font-black text-[#07111F] transition hover:bg-white"
            >
              {isPaused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
              {isPaused ? "Resume Match" : "Pause Match"}
            </button>
          </div>

          <div className="grid gap-3">
            <p className="text-sm font-bold text-slate-200">Ball event</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {specialEvents.map((item) => (
                <button
                  key={item.event}
                  type="button"
                  disabled={!canScoreSpecial}
                  onClick={() => perform(() => scoreSpecialBall(match.id, item.event), item.message)}
                  className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-sm font-bold text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!currentBall || currentBall.status === "scored"}
              onClick={() => perform(() => markCurrentBallFreeHit(match.id), "Current ball marked as free hit")}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-pitch-orange/40 bg-pitch-orange/10 px-3 text-sm font-black text-pitch-orange transition hover:bg-pitch-orange/15 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/10 disabled:text-slate-400"
            >
              Mark Current Ball Free Hit
            </button>
          </div>

          <form
            className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              perform(
                () =>
                  correctCurrentBallNumber(
                    match.id,
                    Number(ballNumberForm.overNumber),
                    Number(ballNumberForm.ballNumber)
                  ),
                "Ball number corrected"
              );
            }}
          >
            <div>
              <p className="text-sm font-semibold text-slate-400">Correct ball number</p>
              <h3 className="text-lg font-black text-white">Current Ball</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Over
                <input
                  type="number"
                  min={0}
                  value={ballNumberForm.overNumber}
                  onChange={(event) => setBallNumberForm((current) => ({ ...current, overNumber: event.target.value }))}
                  className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none"
                />
              </label>
              <label className="grid gap-2 text-sm font-bold text-slate-200">
                Ball
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={ballNumberForm.ballNumber}
                  onChange={(event) => setBallNumberForm((current) => ({ ...current, ballNumber: event.target.value }))}
                  className="min-h-11 rounded-lg border border-white/10 bg-[#101A2A] px-3 text-white outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={!currentBall || currentBall.status === "scored"}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-200 px-4 text-sm font-black text-[#07111F] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
              >
                <Save size={16} aria-hidden />
                Save
              </button>
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => perform(() => endInningsEarly(match.id), "Innings ended early")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-sm font-bold text-slate-100 transition hover:bg-white/10"
            >
              <RotateCcw size={16} aria-hidden />
              End Innings Early
            </button>
            <button
              type="button"
              onClick={() => perform(() => abandonMatch(match.id), "Match abandoned")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-3 text-sm font-black text-red-100 transition hover:bg-red-400/15"
            >
              <Ban size={16} aria-hidden />
              Abandon Match
            </button>
          </div>
        </div>

        <div className="panel rounded-lg p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-400">Admin audit</p>
              <h2 className="text-xl font-black text-white">Recent Actions</h2>
            </div>
            <span className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200">
              <ClipboardList size={15} aria-hidden />
              {auditLog.length}
            </span>
          </div>

          {auditLog.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-6 text-center text-sm font-semibold text-slate-300">
              No admin actions recorded yet.
            </div>
          ) : (
            <div className="grid gap-2">
              {auditLog.map((entry) => (
                <article key={entry.id} className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-black text-white">{entry.action}</p>
                    <span className="text-xs font-semibold text-slate-400">
                      {new Date(entry.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-300">{entry.actorName}</p>
                  {entry.details ? <p className="mt-2 text-xs leading-5 text-slate-400">{entry.details}</p> : null}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="panel grid gap-5 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-400">Admin analytics</p>
            <h2 className="text-xl font-black text-white">Match Dashboard</h2>
          </div>
          <span className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200">
            <BarChart3 size={15} aria-hidden />
            Live
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Total joined users</p>
            <p className="mt-1 text-2xl font-black text-white">{analytics.totalJoinedUsers}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Peak concurrent users</p>
            <p className="mt-1 text-2xl font-black text-pitch-green">{analytics.peakConcurrentUsers}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Players online</p>
            <p className="mt-1 text-2xl font-black text-white">{liveActivity.playersOnline}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Viewing match</p>
            <p className="mt-1 text-2xl font-black text-pitch-orange">{liveActivity.usersViewingMatch}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Average response rate</p>
            <p className="mt-1 text-2xl font-black text-pitch-green">{analytics.averageResponseRate}%</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Most-predicted option</p>
            <p className="mt-1 text-2xl font-black text-white">{analytics.mostPredictedOption}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Retention between innings</p>
            <p className="mt-1 text-2xl font-black text-white">{analytics.inningsRetention}%</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="text-xs font-semibold text-slate-400">Completion rate</p>
            <p className="mt-1 text-2xl font-black text-pitch-orange">{analytics.matchCompletionRate}%</p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-400">Predictions per ball</p>
                <h3 className="text-lg font-black text-white">Recent Balls</h3>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                Difficult:{" "}
                {analytics.mostDifficultBall
                  ? `${formatBall(analytics.mostDifficultBall.ball.overNumber, analytics.mostDifficultBall.ball.ballNumber)} (${analytics.mostDifficultBall.difficulty}%)`
                  : "-"}
              </span>
            </div>
            <div className="grid gap-2">
              {analytics.predictionsPerBall.slice(-8).map((row) => (
                <div
                  key={row.ball.id}
                  className="grid grid-cols-[52px_1fr_68px_72px] items-center gap-2 rounded-lg border border-white/10 bg-[#101A2A] px-3 py-2 text-xs font-bold"
                >
                  <span className="text-white">{formatBall(row.ball.overNumber, row.ball.ballNumber)}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full bg-pitch-orange" style={{ width: `${row.responseRate}%` }} />
                  </span>
                  <span className="text-slate-300">{row.predictions} picks</span>
                  <span className="text-right text-slate-300">{row.responseRate}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold text-slate-400">Join conversions</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#101A2A] p-3">
                  <p className="text-xs text-slate-400">Link</p>
                  <p className="text-2xl font-black text-white">{analytics.linkJoinConversions}</p>
                </div>
                <div className="rounded-lg bg-[#101A2A] p-3">
                  <p className="text-xs text-slate-400">QR</p>
                  <p className="text-2xl font-black text-white">{analytics.qrJoinConversions}</p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 text-xs font-semibold text-slate-300">
                <span>Link URL: /predict/{match.id}?source=link</span>
                <span>QR URL: /predict/{match.id}?source=qr</span>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold text-slate-400">Backups & snapshots</p>
              <h3 className="text-lg font-black text-white">{snapshots.length} saved</h3>
              <div className="mt-3 grid gap-2">
                <button
                  type="button"
                  onClick={() => perform(() => createMatchSnapshot(match.id, "Manual admin backup"), "Snapshot saved")}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-slate-200 px-3 text-sm font-black text-[#07111F] transition hover:bg-white"
                >
                  <Save size={15} aria-hidden />
                  Save Snapshot
                </button>
                <button
                  type="button"
                  onClick={downloadMatchSnapshot}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-pitch-orange px-3 text-sm font-black text-[#07111F] transition hover:bg-[#ffc15a]"
                >
                  <Download size={15} aria-hidden />
                  Download Final Snapshot
                </button>
              </div>
              {snapshots[0] ? (
                <p className="mt-3 text-xs font-semibold text-slate-400">
                  Latest: {snapshots[0].reason} at {new Date(snapshots[0].createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="panel rounded-lg p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-400">Leaderboard access</p>
              <h2 className="text-xl font-black text-white">Participants</h2>
            </div>
            <span className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200">
              <UsersRound size={15} aria-hidden />
              {leaderboardEntries.length} users
            </span>
          </div>

          {leaderboardEntries.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-6 text-center text-sm font-semibold text-slate-300">
              No active participants yet.
            </div>
          ) : (
            <div className="grid gap-2">
              {leaderboardEntries.map((entry) => (
                <article
                  key={entry.userId}
                  className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-3 sm:grid-cols-[1fr_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-pitch-orange text-xs font-black text-[#08111E]">
                        #{entry.rank}
                      </span>
                      <p className="truncate font-black text-white">{entry.name}</p>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-slate-300">
                      <span>{entry.points} pts</span>
                      <span>{entry.correctGuesses} correct</span>
                      <span>{entry.accuracy}% accuracy</span>
                      <span>{entry.answeredBalls} answered</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      perform(() => removeParticipant(match.id, entry.userId), `${entry.name} removed from this match`)
                    }
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-3 text-sm font-bold text-red-100 transition hover:bg-red-400/15"
                  >
                    <Trash2 size={15} aria-hidden />
                    Remove
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="panel rounded-lg p-5">
          <div className="mb-4">
            <p className="text-sm font-semibold text-slate-400">Match reset</p>
            <h2 className="text-xl font-black text-white">Clear Data</h2>
          </div>

          <div className="grid gap-3">
            <label className="grid gap-2 text-sm font-bold text-slate-200">
              Type CLEAR to enable reset
              <input
                value={clearConfirm}
                onChange={(event) => setClearConfirm(event.target.value)}
                className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-white outline-none placeholder:text-slate-500"
                placeholder="CLEAR"
              />
            </label>
            <button
              type="button"
              disabled={!canClear}
              onClick={() =>
                perform(() => {
                  clearMatchData(match.id);
                  setClearConfirm("");
                }, "Balls, scores and leaderboard totals cleared")
              }
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-200 px-4 text-sm font-black text-[#07111F] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400"
            >
              <RotateCcw size={16} aria-hidden />
              Reset Balls & Scores
            </button>
            <button
              type="button"
              disabled={!canClear}
              onClick={() =>
                perform(() => {
                  clearMatchData(match.id, { clearParticipants: true });
                  setClearConfirm("");
                }, "All balls, scores and participants cleared")
              }
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-4 text-sm font-black text-red-100 transition hover:bg-red-400/15 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/10 disabled:text-slate-400"
            >
              <Trash2 size={16} aria-hidden />
              Clear Everything
            </button>
          </div>
        </div>
      </section>

      <section className="panel rounded-lg p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-400">Over history</p>
            <h2 className="text-xl font-black text-white">
              {innings?.battingTeam ?? "Innings"} powerplay
            </h2>
          </div>
          <span className="pill border-white/10 bg-white/5 text-xs font-bold text-slate-200">
            <ClipboardList size={15} aria-hidden />
            {historyBalls.length} balls
          </span>
        </div>

        <div className="grid gap-3">
          {historyBalls.map((ball) => (
            <HistoryBall
              key={ball.id}
              ball={ball}
              matchId={match.id}
              isMostRecent={lastScoredBall?.id === ball.id}
            />
          ))}
        </div>
      </section>
    </section>
  );
}
