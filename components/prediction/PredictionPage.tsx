"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Activity, Award, BarChart3, Check, Download, Radio, Sparkles, Trophy, UserRound, X } from "lucide-react";
import { formatBall } from "@/lib/cricket/balls";
import { OUTCOME_LABELS, OUTCOMES } from "@/lib/cricket/constants";
import {
  getActiveInnings,
  getBallPredictions,
  getBallResultLabel,
  getBallResultShortLabel,
  getBallsForInnings,
  getCommentaryFeed,
  getCurrentBall,
  getLastScoredBall,
  getLeaderboard,
  getLiveActivity,
  getMatch,
  getMatchScore,
  getPredictionDistribution,
  getRankMovement,
  getStatusLabel,
  getUserAchievements,
  getUserPrediction,
  getUserStreakStats
} from "@/lib/state/selectors";
import { useAppState } from "@/components/shared/AppStateProvider";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Ball, Outcome, Profile } from "@/types/domain";

function ParticipantJoinCard({ matchId }: { matchId: string }) {
  const { joinMatch } = useAppState();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      const sourceParam = new URLSearchParams(window.location.search).get("source");
      joinMatch(matchId, name, sourceParam === "qr" ? "qr" : sourceParam === "link" ? "link" : "direct");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not join the match.");
    }
  };

  return (
    <section className="mx-auto grid w-full max-w-md gap-4">
      <div className="panel rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-pitch-orange text-[#08111E]">
            <UserRound size={20} aria-hidden />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-400">Join live match</p>
            <h1 className="text-2xl font-black text-white">Enter Your Name</h1>
          </div>
        </div>

        <form className="mt-5 grid gap-3" onSubmit={submit}>
          <label className="grid gap-2 text-sm font-bold text-slate-200">
            Display name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="min-h-12 rounded-lg border border-white/10 bg-white/5 px-4 text-white outline-none placeholder:text-slate-500"
              placeholder="e.g. Rahul"
              maxLength={40}
            />
          </label>
          {error ? (
            <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm font-semibold text-red-100">
              {error}
            </div>
          ) : null}
          <button
            type="submit"
            className="min-h-12 rounded-lg bg-pitch-orange px-4 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a]"
          >
            Start Predicting
          </button>
        </form>
      </div>
    </section>
  );
}

function ConfettiBurst({ show }: { show: boolean }) {
  if (!show) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {Array.from({ length: 34 }).map((_, index) => {
        const left = 8 + ((index * 11) % 84);
        const delay = (index % 9) * 0.04;
        const color = ["#F5A623", "#35D07F", "#64B5F6", "#FF6B6B", "#FFFFFF"][index % 5];
        return (
          <motion.span
            key={index}
            initial={{ opacity: 0, y: -24, rotate: 0, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: [0, 180 + (index % 7) * 26], rotate: 360 + index * 18 }}
            transition={{ duration: 1.35, delay, ease: "easeOut" }}
            className="absolute top-16 h-3 w-2 rounded-sm"
            style={{ left: `${left}%`, backgroundColor: color }}
          />
        );
      })}
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 16 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1, 0.98], y: [16, 0, 0, -8] }}
        transition={{ duration: 1.7 }}
        className="absolute left-1/2 top-24 flex -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-300/35 bg-[#101A2A]/95 px-4 py-3 text-sm font-black text-emerald-100 shadow-glow"
      >
        <Sparkles size={17} aria-hidden />
        Correct prediction
      </motion.div>
    </div>
  );
}

function PredictionDistribution({ ballId }: { ballId: string | undefined }) {
  const { state } = useAppState();
  const distribution = getPredictionDistribution(state, ballId);
  const total = getBallPredictions(state, ballId).length;

  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-black text-white">Prediction Distribution</p>
        <span className="text-xs font-semibold text-slate-400">{total} total</span>
      </div>
      <div className="grid gap-2">
        {distribution.map((item) => (
          <div key={item.outcome} className="grid grid-cols-[72px_1fr_42px] items-center gap-2 text-xs font-bold">
            <span className="text-slate-200">{item.label}</span>
            <span className="h-2 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-pitch-orange" style={{ width: `${item.percent}%` }} />
            </span>
            <span className="text-right text-white">{item.percent}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StreakPanel({
  currentStreak,
  bestStreak,
  hasThreeInRow,
  hasFiveInRow,
  hasPerfectOver
}: ReturnType<typeof getUserStreakStats>) {
  const badges = [
    { label: "Three-in-a-row", active: hasThreeInRow },
    { label: "Five-in-a-row", active: hasFiveInRow },
    { label: "Perfect over", active: hasPerfectOver }
  ];

  return (
    <section className="panel grid gap-3 rounded-lg p-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-xs font-semibold text-slate-400">Current streak</p>
          <p className="mt-1 text-2xl font-black text-pitch-orange">{currentStreak}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-xs font-semibold text-slate-400">Best streak</p>
          <p className="mt-1 text-2xl font-black text-pitch-green">{bestStreak}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {badges.map((badge) => (
          <span
            key={badge.label}
            className={`rounded-full border px-3 py-1 text-xs font-black ${
              badge.active
                ? "border-pitch-orange bg-pitch-orange text-[#08111E]"
                : "border-white/10 bg-white/5 text-slate-400"
            }`}
          >
            {badge.label}
          </span>
        ))}
      </div>
    </section>
  );
}

const ACHIEVEMENT_LABELS = {
  first_prediction: "First Prediction",
  first_correct_prediction: "First Correct Prediction",
  hat_trick: "Hat-Trick",
  wicket_whisperer: "Wicket Whisperer",
  boundary_expert: "Boundary Expert",
  perfect_over: "Perfect Over",
  ten_correct_predictions: "Ten Correct Predictions",
  top_10_finish: "Top 10 Finish",
  match_winner: "Match Winner"
} as const;

function AchievementPanel({ achievements }: { achievements: ReturnType<typeof getUserAchievements> }) {
  return (
    <section className="panel grid gap-3 rounded-lg p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-400">Achievements</p>
          <h2 className="text-xl font-black text-white">{achievements.length} unlocked</h2>
        </div>
        <Award size={20} className="text-pitch-orange" aria-hidden />
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(ACHIEVEMENT_LABELS) as Array<keyof typeof ACHIEVEMENT_LABELS>).map((id) => {
          const unlocked = achievements.includes(id);
          return (
            <span
              key={id}
              className={`rounded-full border px-3 py-1 text-xs font-black ${
                unlocked
                  ? "border-pitch-orange bg-pitch-orange text-[#08111E]"
                  : "border-white/10 bg-white/5 text-slate-500"
              }`}
            >
              {ACHIEVEMENT_LABELS[id]}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function ActivityPanel({ activity }: { activity: ReturnType<typeof getLiveActivity> }) {
  return (
    <section className="panel grid gap-3 rounded-lg p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-400">Live activity</p>
          <h2 className="text-xl font-black text-white">{activity.usersViewingMatch} viewing</h2>
        </div>
        <Activity size={20} className="text-pitch-green" aria-hidden />
      </div>
      <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-slate-400">Players online</p>
          <p className="text-xl font-black text-white">{activity.playersOnline}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-slate-400">Received</p>
          <p className="text-xl font-black text-pitch-orange">{activity.predictionsReceived}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-slate-400">Response</p>
          <p className="text-xl font-black text-pitch-green">{activity.responseRate}%</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-slate-400">Participants</p>
          <p className="text-xl font-black text-white">{activity.totalParticipants}</p>
        </div>
      </div>
    </section>
  );
}

function RankMovementPanel({ movement }: { movement: ReturnType<typeof getRankMovement> }) {
  if (!movement) {
    return null;
  }

  const movedText =
    movement.rankDelta === 0
      ? `You stayed at #${movement.currentRank}`
      : `You moved from #${movement.previousRank} to #${movement.currentRank} ${movement.rankDelta > 0 ? "▲" : "▼"}${Math.abs(movement.rankDelta)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-pitch-orange/30 bg-pitch-orange/10 p-4"
    >
      <p className="text-sm font-black text-pitch-orange">{movedText}</p>
      <p className="mt-1 text-xs font-semibold text-slate-200">
        {movement.currentRank <= 5
          ? "You are in the Top 5."
          : `${movement.pointsBehindRankFive} points behind Rank #5${movement.rankFiveName ? ` (${movement.rankFiveName})` : ""}.`}
      </p>
    </motion.div>
  );
}

function CommentaryPanel({ entries }: { entries: ReturnType<typeof getCommentaryFeed> }) {
  return (
    <section className="panel grid gap-3 rounded-lg p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-400">Match commentary</p>
          <h2 className="text-xl font-black text-white">Live Feed</h2>
        </div>
        <Radio size={19} className="text-pitch-orange" aria-hidden />
      </div>
      {entries.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-5 text-center text-sm font-semibold text-slate-300">
          Commentary will appear after the next result.
        </div>
      ) : (
        <div className="grid gap-2">
          {entries.map((entry) => (
            <article key={entry.id} className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-sm font-bold text-white">{entry.message}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {new Date(entry.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ShareResultCard({
  matchName,
  rank,
  points,
  accuracy,
  bestStreak
}: {
  matchName: string;
  rank: number;
  points: number;
  accuracy: number;
  bestStreak: number;
}) {
  const download = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.fillStyle = "#07111F";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#F5A623";
    context.fillRect(0, 0, canvas.width, 18);
    context.font = "900 64px Arial";
    context.fillStyle = "#FFFFFF";
    context.fillText("Boundary Battle 2026", 72, 170);
    context.font = "800 38px Arial";
    context.fillStyle = "#94A3B8";
    context.fillText(matchName, 72, 235);
    context.font = "900 96px Arial";
    context.fillStyle = "#F5A623";
    context.fillText(`Final Rank: #${rank}`, 72, 430);
    context.font = "800 56px Arial";
    context.fillStyle = "#FFFFFF";
    context.fillText(`Points: ${points}`, 72, 560);
    context.fillText(`Accuracy: ${accuracy}%`, 72, 660);
    context.fillText(`Best Streak: ${bestStreak}`, 72, 760);
    context.fillStyle = "#35D07F";
    context.fillRect(72, 930, 936, 6);
    context.font = "700 34px Arial";
    context.fillStyle = "#CBD5E1";
    context.fillText("Share your result card", 72, 1040);

    const link = document.createElement("a");
    link.download = "boundary-battle-result-card.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <button
      type="button"
      onClick={download}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-pitch-orange px-4 text-sm font-black text-[#08111E] transition hover:bg-[#ffc15a]"
    >
      <Download size={16} aria-hidden />
      Download Result Card
    </button>
  );
}

function TimelineDetails({
  ball,
  currentProfile
}: {
  ball: Ball | undefined;
  currentProfile: Profile | undefined;
}) {
  const { state } = useAppState();
  if (!ball) {
    return null;
  }

  const userPrediction = getUserPrediction(state, ball.id, currentProfile?.id);
  const predictions = getBallPredictions(state, ball.id);
  const predictionLabel = userPrediction ? OUTCOME_LABELS[userPrediction.chosenOutcome] : "No prediction";
  const points = userPrediction?.pointsAwarded ?? 0;

  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-400">Ball details</p>
          <h3 className="text-xl font-black text-white">{formatBall(ball.overNumber, ball.ballNumber)}</h3>
        </div>
        <span className="rounded-full bg-pitch-orange px-3 py-1 text-sm font-black text-[#08111E]">
          {getBallResultShortLabel(ball)}
        </span>
      </div>

      <div className="grid gap-2 text-sm font-semibold text-slate-200 sm:grid-cols-2">
        <span>User prediction: {predictionLabel}</span>
        <span>Actual result: {getBallResultLabel(ball)}</span>
        <span>Points earned: {points}</span>
        <span>Total predictions: {predictions.length}</span>
      </div>

      <div className="mt-4">
        <PredictionDistribution ballId={ball.id} />
      </div>
    </div>
  );
}

function RecentBallTimeline({
  balls,
  selectedBallId,
  onSelect,
  currentProfile
}: {
  balls: Ball[];
  selectedBallId: string;
  onSelect: (ballId: string) => void;
  currentProfile: Profile | undefined;
}) {
  const selectedBall = balls.find((ball) => ball.id === selectedBallId) ?? balls[balls.length - 1];

  if (balls.length === 0) {
    return null;
  }

  return (
    <section className="panel grid gap-4 rounded-lg p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-400">Recent balls</p>
          <h2 className="text-xl font-black text-white">Timeline</h2>
        </div>
        <span className="text-xs font-semibold text-slate-400">{balls.length} shown</span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {balls.map((ball) => {
          const selected = selectedBall?.id === ball.id;
          return (
            <button
              key={ball.id}
              type="button"
              onClick={() => onSelect(ball.id)}
              className={`rounded-lg border p-3 text-left transition ${
                selected ? "border-pitch-orange bg-pitch-orange/15" : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <span className="block text-xs font-semibold text-slate-400">{formatBall(ball.overNumber, ball.ballNumber)}</span>
              <span className="mt-1 block text-2xl font-black text-white">{getBallResultShortLabel(ball)}</span>
            </button>
          );
        })}
      </div>

      <TimelineDetails ball={selectedBall} currentProfile={currentProfile} />
    </section>
  );
}

export function PredictionPage({ matchId }: { matchId: string }) {
  const router = useRouter();
  const { state, hydrated, currentProfile, recordPresence, restorePlayerSession, submitPrediction } = useAppState();
  const [savingOutcome, setSavingOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [dismissedResultBallId, setDismissedResultBallId] = useState("");
  const [selectedTimelineBallId, setSelectedTimelineBallId] = useState("");
  const [triedPlayerRestore, setTriedPlayerRestore] = useState(false);
  const celebratedPredictionId = useRef<string | null>(null);
  const match = getMatch(state, matchId);
  const activeInnings = getActiveInnings(state, match);
  const inningsBalls = getBallsForInnings(state, activeInnings);
  const currentBall = getCurrentBall(state, matchId);
  const lastScoredBall = getLastScoredBall(state, match);
  const lastScoredAt = lastScoredBall ? Date.parse(lastScoredBall.scoredAt ?? lastScoredBall.updatedAt) : 0;
  const lastResultIsFresh = Number.isFinite(lastScoredAt) && Date.now() - lastScoredAt < 12000;
  const shouldRevealLastResult =
    Boolean(lastScoredBall) &&
    currentBall?.id !== lastScoredBall?.id &&
    (currentBall?.status === "pending" || lastResultIsFresh) &&
    dismissedResultBallId !== lastScoredBall?.id;
  const ball = shouldRevealLastResult ? lastScoredBall : currentBall ?? lastScoredBall;
  const userPrediction = getUserPrediction(state, ball?.id, currentProfile?.id);
  const matchScore = currentProfile && match ? getMatchScore(state, match.id, currentProfile.id) : 0;
  const statusLabel =
    match?.status === "paused"
      ? "Match Paused"
      : match?.status === "abandoned"
        ? "Match Abandoned"
        : match?.status === "completed"
          ? "Match Completed"
          : getStatusLabel(ball);
  const isParticipant =
    currentProfile?.role === "user" &&
    state.participants.some(
      (participant) => participant.matchId === matchId && participant.userId === currentProfile.id
    );
  const timelineBalls = inningsBalls.filter((candidate) => candidate.status === "scored").slice(-6);
  const streakStats = getUserStreakStats(state, matchId, currentProfile?.id);
  const achievements = getUserAchievements(state, matchId, currentProfile?.id);
  const activity = getLiveActivity(state, matchId, currentBall?.id);
  const rankMovement = getRankMovement(state, matchId, currentProfile?.id, lastScoredBall?.id);
  const commentary = getCommentaryFeed(state, matchId);
  const leaderboardEntry = currentProfile
    ? getLeaderboard(state, matchId).find((entry) => entry.userId === currentProfile.id)
    : undefined;
  const activeMatchId = state.activeMatchId;

  useEffect(() => {
    if (currentProfile?.role !== "admin") {
      setTriedPlayerRestore(false);
    }
  }, [currentProfile?.role]);

  useEffect(() => {
    if (!hydrated || currentProfile?.role !== "admin" || triedPlayerRestore) {
      return;
    }

    restorePlayerSession();
    setTriedPlayerRestore(true);
  }, [currentProfile?.role, hydrated, restorePlayerSession, triedPlayerRestore]);

  const pointsText = useMemo(
    () =>
      OUTCOMES.map(
        (outcome) =>
          `${outcome.label.replace(" (4)", "").replace(" (6)", "")} = ${outcome.points} Pt${outcome.points > 1 ? "s" : ""}`
      ),
    []
  );

  const submit = (outcome: Outcome) => {
    setError("");
    setSavingOutcome(outcome);
    try {
      submitPrediction(matchId, outcome);
      window.setTimeout(() => setSavingOutcome(null), 240);
    } catch (caught) {
      setSavingOutcome(null);
      setError(caught instanceof Error ? caught.message : "Prediction could not be saved.");
    }
  };

  const lockedOrScored = ball?.status === "locked" || ball?.status === "scored";
  const canSubmit = match?.status === "live" && state.connectionHealthy && ball?.status === "open" && !savingOutcome;
  const scored = ball?.status === "scored";
  const waitingForAdmin = ball?.status === "pending";
  const noAnswer = scored && (!ball?.resultType || ball.resultType === "legal") && !userPrediction;
  const awarded = scored && userPrediction ? userPrediction.pointsAwarded : 0;
  const canShowDistribution = ball?.status === "locked" || ball?.status === "scored";

  useEffect(() => {
    if (!hydrated || !activeMatchId || activeMatchId === matchId) {
      return;
    }

    router.replace(`/predict/${activeMatchId}`);
  }, [activeMatchId, hydrated, matchId, router]);

  useEffect(() => {
    if (!lastScoredBall?.id) {
      return;
    }

    setDismissedResultBallId("");
    setSelectedTimelineBallId(lastScoredBall.id);
    const timer = window.setTimeout(() => setDismissedResultBallId(lastScoredBall.id), 4200);
    return () => window.clearTimeout(timer);
  }, [lastScoredBall?.id]);

  useEffect(() => {
    if (!hydrated || !currentProfile || !match) {
      return;
    }

    recordPresence(matchId, "predict");
    const interval = window.setInterval(() => recordPresence(matchId, "predict"), 10000);
    return () => window.clearInterval(interval);
  }, [currentProfile?.id, hydrated, match?.id, matchId]);

  useEffect(() => {
    if (!scored || !userPrediction || userPrediction.pointsAwarded <= 0) {
      return;
    }

    const celebrationKey = `${userPrediction.id}:${userPrediction.pointsAwarded}:${ball?.actualOutcome ?? ""}`;
    if (celebratedPredictionId.current === celebrationKey) {
      return;
    }

    celebratedPredictionId.current = celebrationKey;
    setShowConfetti(true);
    const timer = window.setTimeout(() => setShowConfetti(false), 1900);
    return () => window.clearTimeout(timer);
  }, [ball?.actualOutcome, scored, userPrediction]);

  if (!hydrated) {
    return <LoadingSkeleton />;
  }

  if (currentProfile?.role === "admin" && !triedPlayerRestore) {
    return <LoadingSkeleton />;
  }

  if (activeMatchId && activeMatchId !== matchId) {
    return <LoadingSkeleton />;
  }

  if (!match) {
    return (
      <EmptyState
        title="Invalid match"
        body="This tournament match is not available."
        href="/predict/boundary-battle-2026-ind-aus"
        action="Open demo match"
      />
    );
  }

  if (!isParticipant) {
    return <ParticipantJoinCard matchId={matchId} />;
  }

  return (
    <section className="mx-auto grid w-full max-w-md gap-4 sm:max-w-2xl">
      <ConfettiBurst show={showConfetti} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="pill border-blue-300/25 bg-blue-300/10 text-xs font-bold text-blue-200">
          <Trophy size={15} aria-hidden />
          User Screen
        </span>
        <StatusBadge ball={ball} label={statusLabel} />
      </div>

      {!state.connectionHealthy ? (
        <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm font-semibold text-red-100">
          Connection lost
        </div>
      ) : null}

      {match.status === "paused" || match.status === "abandoned" ? (
        <div className="rounded-lg border border-pitch-orange/25 bg-pitch-orange/10 px-4 py-3 text-sm font-bold text-pitch-orange">
          {match.status === "paused" ? "Match paused by admin" : "Match abandoned by admin"}
        </div>
      ) : null}

      <ActivityPanel activity={activity} />
      <StreakPanel {...streakStats} />
      <AchievementPanel achievements={achievements} />

      <div className="panel overflow-hidden rounded-lg">
        <div className="relative p-5 sm:p-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-orange via-pitch-green to-pitch-blue" />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-300">Over</p>
              <h1 className="mt-1 text-5xl font-black leading-none text-pitch-orange sm:text-6xl">
                {ball ? formatBall(ball.overNumber, ball.ballNumber) : "9.6"}
              </h1>
            </div>
            <Link
              href={`/leaderboard/${match.id}`}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-bold text-white transition hover:bg-white/10"
            >
              <BarChart3 size={16} aria-hidden />
              Leaderboard
            </Link>
          </div>

          <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Trophy size={16} className="text-pitch-orange" aria-hidden />
            <span>
              Live: {match.teamA} vs {match.teamB}
            </span>
          </div>
        </div>

        <div className="grid mini-grid gap-3 border-t border-white/10 p-4 sm:p-5">
          {OUTCOMES.map((option) => {
            const selected = userPrediction?.chosenOutcome === option.outcome;
            const correct = scored && ball?.actualOutcome === option.outcome && (!ball.resultType || ball.resultType === "legal");
            const wrongPick = scored && selected && !correct && (!ball?.resultType || ball.resultType === "legal");
            const disabled = !canSubmit || lockedOrScored || !ball || waitingForAdmin;

            return (
              <motion.button
                key={option.outcome}
                type="button"
                whileTap={canSubmit ? { scale: 0.98 } : undefined}
                disabled={disabled}
                onClick={() => submit(option.outcome)}
                className={`relative min-h-24 rounded-lg border p-4 text-left transition ${
                  correct
                    ? "border-emerald-300/60 bg-emerald-400/20"
                    : wrongPick
                      ? "border-red-300/60 bg-red-400/15"
                      : selected
                        ? "border-pitch-orange bg-pitch-orange/20"
                        : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10"
                } ${disabled ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
              >
                <span className="flex items-start justify-between gap-2">
                  <span>
                    <span className="block text-base font-black text-white">{option.label}</span>
                    <span className="mt-1 block text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                      {option.points} pt{option.points > 1 ? "s" : ""}
                    </span>
                  </span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-black text-white">
                    {correct ? <Check size={17} aria-hidden /> : wrongPick ? <X size={17} aria-hidden /> : option.shortLabel}
                  </span>
                </span>
                {savingOutcome === option.outcome ? (
                  <span className="absolute bottom-3 left-4 text-xs font-bold text-pitch-orange">Saving</span>
                ) : null}
              </motion.button>
            );
          })}
        </div>

        <div className="grid gap-3 border-t border-white/10 p-4 sm:p-5">
          {error ? (
            <div className="rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm font-semibold text-red-100">
              {error}
            </div>
          ) : null}

          {ball?.status === "open" && userPrediction ? (
            <div className="rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-sm font-semibold text-emerald-100">
              Prediction saved
            </div>
          ) : null}

          {ball?.status === "locked" ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200">
              Predictions locked
            </div>
          ) : null}

          {waitingForAdmin ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200">
              Waiting for admin
            </div>
          ) : null}

          {scored ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-lg border px-3 py-2 text-sm font-bold ${
                noAnswer
                  ? "border-slate-300/20 bg-slate-300/10 text-slate-200"
                  : awarded > 0
                    ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
                    : "border-red-400/25 bg-red-400/10 text-red-100"
              }`}
            >
              {ball?.resultType && ball.resultType !== "legal"
                ? getBallResultLabel(ball)
                : noAnswer
                  ? "No prediction submitted"
                  : `+${awarded} pt${awarded === 1 ? "" : "s"}`}
            </motion.div>
          ) : null}

          {scored ? <RankMovementPanel movement={rankMovement} /> : null}

          {canShowDistribution ? <PredictionDistribution ballId={ball?.id} /> : null}

          {!ball ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200">
              Prediction window finished
            </div>
          ) : null}

          <details className="group rounded-lg border border-white/10 bg-white/5">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-white">
              Points System
            </summary>
            <div className="border-t border-white/10 px-4 pb-4 pt-3 text-sm leading-6 text-slate-300">
              Single, Double, Six, Dot = 1 Pt | Four, Wicket = 2 Pts
              <div className="mt-2 flex flex-wrap gap-2">
                {pointsText.map((item) => (
                  <span key={item} className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-200">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </details>
        </div>
      </div>

      <RecentBallTimeline
        balls={timelineBalls}
        selectedBallId={selectedTimelineBallId}
        onSelect={setSelectedTimelineBallId}
        currentProfile={currentProfile}
      />

      <CommentaryPanel entries={commentary} />

      {(match.status === "completed" || match.status === "abandoned") && leaderboardEntry ? (
        <div className="panel rounded-lg p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-slate-400">Shareable result</p>
            <h2 className="text-xl font-black text-white">Result Card</h2>
          </div>
          <ShareResultCard
            matchName={`${match.teamA} vs ${match.teamB}`}
            rank={leaderboardEntry.rank}
            points={leaderboardEntry.points}
            accuracy={leaderboardEntry.accuracy}
            bestStreak={leaderboardEntry.bestStreak ?? 0}
          />
        </div>
      ) : null}

      <footer className="sticky bottom-3 z-10 flex items-center justify-between rounded-lg border border-white/10 bg-[#101A2A]/95 px-4 py-3 shadow-glow backdrop-blur">
        <span className="min-w-0 truncate text-sm font-bold text-white">{currentProfile?.displayName ?? "Guest"}</span>
        <span className="rounded-full bg-pitch-orange px-3 py-1 text-sm font-black text-[#08111E]">
          {matchScore} Pts
        </span>
      </footer>
    </section>
  );
}
