import { ballSortValue } from "@/lib/cricket/balls";
import { OUTCOME_LABELS, OUTCOMES } from "@/lib/cricket/constants";
import type { AchievementId, AppState, Ball, BallResultType, Innings, LeaderboardEntry, Match, Outcome, Prediction } from "@/types/domain";

const SPECIAL_RESULT_LABELS: Record<Exclude<BallResultType, "legal">, string> = {
  three: "3 Runs",
  wide: "Wide - repeat ball",
  no_ball: "No-ball - repeat ball",
  dead_ball: "Dead ball - repeat ball",
  cancelled: "Ball cancelled",
  repeat_ball: "No result - repeat ball"
};

const SPECIAL_RESULT_SHORT_LABELS: Record<Exclude<BallResultType, "legal">, string> = {
  three: "3",
  wide: "Wd",
  no_ball: "NB",
  dead_ball: "DB",
  cancelled: "C",
  repeat_ball: "R"
};

export function getCurrentProfile(state: AppState) {
  return state.profiles.find((profile) => profile.id === state.currentUserId);
}

export function getMatch(state: AppState, matchId: string) {
  return state.matches.find((match) => match.id === matchId);
}

export function getMatchInnings(state: AppState, matchId: string) {
  return state.innings
    .filter((innings) => innings.matchId === matchId)
    .sort((a, b) => a.inningsNumber - b.inningsNumber);
}

export function getActiveInnings(state: AppState, match: Match | undefined) {
  if (!match) {
    return undefined;
  }

  return state.innings.find(
    (innings) => innings.matchId === match.id && innings.inningsNumber === match.activeInningsNumber
  );
}

export function getBallResultLabel(ball: Ball | undefined) {
  if (!ball) {
    return "-";
  }

  if (ball.status !== "scored") {
    return ball.isFreeHit ? "Free hit" : "-";
  }

  if (ball.resultType && ball.resultType !== "legal") {
    return SPECIAL_RESULT_LABELS[ball.resultType];
  }

  return ball.actualOutcome ? OUTCOME_LABELS[ball.actualOutcome] : "No result";
}

export function getBallResultShortLabel(ball: Ball | undefined) {
  if (!ball) {
    return "-";
  }

  if (ball.status !== "scored") {
    return ball.isFreeHit ? "FH" : "-";
  }

  if (ball.resultType && ball.resultType !== "legal") {
    return SPECIAL_RESULT_SHORT_LABELS[ball.resultType];
  }

  if (ball.actualOutcome === "dot") return ".";
  if (ball.actualOutcome === "single") return "1";
  if (ball.actualOutcome === "double") return "2";
  if (ball.actualOutcome === "four") return "4";
  if (ball.actualOutcome === "six") return "6";
  if (ball.actualOutcome === "wicket") return "W";
  return "-";
}

export function getBallsForInnings(state: AppState, innings: Innings | undefined) {
  if (!innings) {
    return [];
  }

  return state.balls
    .filter((ball) => ball.inningsId === innings.id)
    .sort((a, b) => ballSortValue(a.overNumber, a.ballNumber) - ballSortValue(b.overNumber, b.ballNumber));
}

export function getCurrentBall(state: AppState, matchId: string) {
  const match = getMatch(state, matchId);
  if (match?.status === "completed" || match?.status === "abandoned") {
    return undefined;
  }

  const innings = getActiveInnings(state, match);
  const playableBalls = getBallsForInnings(state, innings).filter((ball) => ball.status !== "scored");
  return playableBalls.find((ball) => ball.status === "open" || ball.status === "locked") ?? playableBalls[0];
}

export function getLastScoredBall(state: AppState, match: Match | undefined) {
  if (!match?.lastScoredBallId) {
    return undefined;
  }

  return state.balls.find((ball) => ball.id === match.lastScoredBallId);
}

export function getBallPredictions(state: AppState, ballId: string | undefined) {
  if (!ballId) {
    return [];
  }

  return state.predictions.filter((prediction) => prediction.ballId === ballId);
}

export function getUserPrediction(state: AppState, ballId: string | undefined, userId: string | undefined) {
  if (!ballId || !userId) {
    return undefined;
  }

  return state.predictions.find((prediction) => prediction.ballId === ballId && prediction.userId === userId);
}

export function getMatchBallIds(state: AppState, matchId: string) {
  const inningsIds = state.innings.filter((innings) => innings.matchId === matchId).map((innings) => innings.id);
  return new Set(state.balls.filter((ball) => inningsIds.includes(ball.inningsId)).map((ball) => ball.id));
}

export function getMatchScore(state: AppState, matchId: string, userId: string) {
  const ballIds = getMatchBallIds(state, matchId);
  return state.predictions
    .filter((prediction) => ballIds.has(prediction.ballId) && prediction.userId === userId)
    .reduce((total, prediction) => total + prediction.pointsAwarded, 0);
}

export function getPointsMap(state: AppState, matchId: string) {
  return state.pointsRules
    .filter((rule) => rule.matchId === matchId)
    .reduce<Record<Outcome, number>>(
      (map, rule) => ({ ...map, [rule.outcome]: rule.points }),
      { dot: 1, single: 1, double: 1, four: 2, six: 1, wicket: 2 }
    );
}

export function getParticipantCount(state: AppState, matchId: string) {
  const participantIds = new Set(
    state.participants.filter((participant) => participant.matchId === matchId).map((participant) => participant.userId)
  );
  return participantIds.size;
}

export function getResponseRate(state: AppState, matchId: string, ballId: string | undefined) {
  const total = getParticipantCount(state, matchId);
  const responses = getBallPredictions(state, ballId).length;
  return {
    responses,
    total,
    percent: total === 0 ? 0 : Math.round((responses / total) * 100)
  };
}

export function getPredictionDistribution(state: AppState, ballId: string | undefined) {
  const predictions = getBallPredictions(state, ballId);
  const total = predictions.length;

  return OUTCOMES.map((outcome) => {
    const count = predictions.filter((prediction) => prediction.chosenOutcome === outcome.outcome).length;
    return {
      outcome: outcome.outcome,
      label: outcome.label.replace(" (4)", "").replace(" (6)", ""),
      count,
      percent: total === 0 ? 0 : Math.round((count / total) * 100)
    };
  }).sort((a, b) => {
    if (b.percent !== a.percent) return b.percent - a.percent;
    return OUTCOMES.findIndex((outcome) => outcome.outcome === a.outcome) - OUTCOMES.findIndex((outcome) => outcome.outcome === b.outcome);
  });
}

export function getPredictionViewBall(state: AppState, matchId: string) {
  const match = getMatch(state, matchId);
  const current = getCurrentBall(state, matchId);
  if (current && current.status !== "pending") {
    return current;
  }

  return getLastScoredBall(state, match) ?? current;
}

export function getStatusLabel(ball: Ball | undefined) {
  if (!ball) {
    return "Prediction Window Finished";
  }

  if (ball.status === "open") {
    return ball.isFreeHit ? "Free Hit Open" : "Predictions Open";
  }

  if (ball.status === "locked") {
    return ball.isFreeHit ? "Free Hit Locked" : "Predictions Locked";
  }

  if (ball.status === "scored") {
    return `Result: ${getBallResultLabel(ball)}`;
  }

  return ball.isFreeHit ? "Waiting for free hit" : "Waiting for next ball";
}

function predictionMatchId(state: AppState, prediction: Prediction) {
  const ball = state.balls.find((candidate) => candidate.id === prediction.ballId);
  const innings = state.innings.find((candidate) => candidate.id === ball?.inningsId);
  return innings?.matchId;
}

function matchBallsInOrder(state: AppState, matchId: string) {
  const inningsById = new Map(state.innings.map((innings) => [innings.id, innings]));
  return state.balls
    .filter((ball) => inningsById.get(ball.inningsId)?.matchId === matchId)
    .sort((a, b) => {
      const inningsA = inningsById.get(a.inningsId)?.inningsNumber ?? 0;
      const inningsB = inningsById.get(b.inningsId)?.inningsNumber ?? 0;
      if (inningsA !== inningsB) return inningsA - inningsB;
      return ballSortValue(a.overNumber, a.ballNumber) - ballSortValue(b.overNumber, b.ballNumber);
    });
}

function isStreakEligibleBall(ball: Ball) {
  return ball.status === "scored" && (!ball.resultType || ball.resultType === "legal") && Boolean(ball.actualOutcome);
}

export function getUserStreakStats(state: AppState, matchId: string, userId: string | undefined) {
  if (!userId) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      hasThreeInRow: false,
      hasFiveInRow: false,
      hasPerfectOver: false
    };
  }

  let currentStreak = 0;
  let bestStreak = 0;
  const userPredictions = new Map(
    state.predictions
      .filter((prediction) => prediction.userId === userId)
      .map((prediction) => [prediction.ballId, prediction])
  );
  const correctByOver = new Map<string, number>();

  matchBallsInOrder(state, matchId)
    .filter(isStreakEligibleBall)
    .forEach((ball) => {
      const prediction = userPredictions.get(ball.id);
      if (prediction?.isCorrect === true) {
        currentStreak += 1;
        bestStreak = Math.max(bestStreak, currentStreak);
        const overKey = `${ball.inningsId}-${ball.overNumber}`;
        correctByOver.set(overKey, (correctByOver.get(overKey) ?? 0) + 1);
        return;
      }

      currentStreak = 0;
    });

  return {
    currentStreak,
    bestStreak,
    hasThreeInRow: bestStreak >= 3,
    hasFiveInRow: bestStreak >= 5,
    hasPerfectOver: [...correctByOver.values()].some((count) => count >= 6)
  };
}

export function getUserAchievements(state: AppState, matchId: string, userId: string | undefined): AchievementId[] {
  if (!userId) {
    return [];
  }

  const ballIds = getMatchBallIds(state, matchId);
  const predictions = state.predictions.filter((prediction) => prediction.userId === userId && ballIds.has(prediction.ballId));
  const correctPredictions = predictions.filter((prediction) => prediction.isCorrect === true);
  const correctOutcomes = correctPredictions
    .map((prediction) => state.balls.find((ball) => ball.id === prediction.ballId)?.actualOutcome)
    .filter(Boolean);
  const streakStats = getUserStreakStats(state, matchId, userId);
  const leaderboard = getLeaderboard(state, matchId);
  const entry = leaderboard.find((candidate) => candidate.userId === userId);
  const match = getMatch(state, matchId);
  const achievements: AchievementId[] = [];

  if (predictions.length > 0) achievements.push("first_prediction");
  if (correctPredictions.length > 0) achievements.push("first_correct_prediction");
  if (streakStats.bestStreak >= 3) achievements.push("hat_trick");
  if (correctOutcomes.filter((outcome) => outcome === "wicket").length >= 2) achievements.push("wicket_whisperer");
  if (correctOutcomes.filter((outcome) => outcome === "four" || outcome === "six").length >= 3) achievements.push("boundary_expert");
  if (streakStats.hasPerfectOver) achievements.push("perfect_over");
  if (correctPredictions.length >= 10) achievements.push("ten_correct_predictions");
  if (entry && entry.rank <= 10) achievements.push("top_10_finish");
  if (entry?.rank === 1 && (match?.status === "completed" || match?.status === "abandoned")) achievements.push("match_winner");

  return achievements;
}

export function getRankMovement(state: AppState, matchId: string, userId: string | undefined, ballId: string | undefined) {
  if (!userId || !ballId) {
    return undefined;
  }

  const currentLeaderboard = getLeaderboard(state, matchId);
  const currentEntry = currentLeaderboard.find((entry) => entry.userId === userId);
  if (!currentEntry) {
    return undefined;
  }

  const previousState: AppState = {
    ...state,
    predictions: state.predictions.map((prediction) =>
      prediction.ballId === ballId
        ? {
            ...prediction,
            isCorrect: null,
            pointsAwarded: 0
          }
        : prediction
    )
  };
  const previousEntry = getLeaderboard(previousState, matchId).find((entry) => entry.userId === userId);
  const previousRank = previousEntry?.rank ?? currentEntry.rank;
  const rankDelta = previousRank - currentEntry.rank;
  const rankFive = currentLeaderboard[4];
  const pointsBehindRankFive = rankFive && currentEntry.rank > 5 ? Math.max(0, rankFive.points - currentEntry.points) : 0;

  return {
    previousRank,
    currentRank: currentEntry.rank,
    rankDelta,
    pointsBehindRankFive,
    rankFiveName: rankFive?.name
  };
}

export function getLiveActivity(state: AppState, matchId: string, ballId: string | undefined) {
  const cutoff = Date.now() - 20000;
  const livePresence = (state.presence ?? []).filter(
    (entry) => entry.matchId === matchId && new Date(entry.lastSeenAt).getTime() >= cutoff
  );
  const usersViewingMatch = new Set(livePresence.map((entry) => entry.userId)).size;
  const playersOnline = new Set(livePresence.filter((entry) => entry.role === "user").map((entry) => entry.userId)).size;
  const responseRate = getResponseRate(state, matchId, ballId);

  return {
    playersOnline,
    usersViewingMatch,
    predictionsReceived: responseRate.responses,
    responseRate: responseRate.percent,
    totalParticipants: responseRate.total
  };
}

export function getCommentaryFeed(state: AppState, matchId: string) {
  return [...(state.commentaryFeed ?? [])]
    .filter((entry) => entry.matchId === matchId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 12);
}

export function getMatchAnalytics(state: AppState, matchId: string) {
  const match = getMatch(state, matchId);
  const balls = matchBallsInOrder(state, matchId);
  const participants = state.participants.filter((participant) => participant.matchId === matchId);
  const predictionRows = balls.map((ball) => {
    const predictions = getBallPredictions(state, ball.id);
    const distribution = getPredictionDistribution(state, ball.id);
    const responseRate = participants.length === 0 ? 0 : Math.round((predictions.length / participants.length) * 100);
    const correct = predictions.filter((prediction) => prediction.isCorrect === true).length;
    const incorrect = predictions.filter((prediction) => prediction.isCorrect === false).length;

    return {
      ball,
      predictions: predictions.length,
      responseRate,
      mostPredicted: distribution[0]?.label ?? "-",
      correct,
      incorrect,
      difficulty: predictions.length === 0 ? 0 : Math.round((incorrect / predictions.length) * 100)
    };
  });
  const averageResponseRate =
    predictionRows.length === 0
      ? 0
      : Math.round(predictionRows.reduce((total, row) => total + row.responseRate, 0) / predictionRows.length);
  const mostDifficultBall = [...predictionRows].sort((a, b) => b.difficulty - a.difficulty)[0];
  const inningsOneBallIds = new Set(
    balls.filter((ball) => state.innings.find((innings) => innings.id === ball.inningsId)?.inningsNumber === 1).map((ball) => ball.id)
  );
  const inningsTwoBallIds = new Set(
    balls.filter((ball) => state.innings.find((innings) => innings.id === ball.inningsId)?.inningsNumber === 2).map((ball) => ball.id)
  );
  const inningsOneUsers = new Set(state.predictions.filter((prediction) => inningsOneBallIds.has(prediction.ballId)).map((prediction) => prediction.userId));
  const inningsTwoUsers = new Set(state.predictions.filter((prediction) => inningsTwoBallIds.has(prediction.ballId)).map((prediction) => prediction.userId));
  const expectedBalls = (match?.predictionOversLimit ?? 10) * 6 * 2;
  const completedBalls = balls.filter((ball) => ball.status === "scored").length;

  return {
    totalJoinedUsers: participants.length,
    peakConcurrentUsers: match?.peakConcurrentUsers ?? 0,
    predictionsPerBall: predictionRows,
    averageResponseRate,
    mostPredictedOption: predictionRows.sort((a, b) => b.predictions - a.predictions)[0]?.mostPredicted ?? "-",
    mostDifficultBall,
    inningsRetention:
      inningsOneUsers.size === 0 ? 0 : Math.round((inningsTwoUsers.size / inningsOneUsers.size) * 100),
    linkJoinConversions: participants.filter((participant) => participant.joinSource === "link" || !participant.joinSource).length,
    qrJoinConversions: participants.filter((participant) => participant.joinSource === "qr").length,
    matchCompletionRate: expectedBalls === 0 ? 0 : Math.min(100, Math.round((completedBalls / expectedBalls) * 100))
  };
}

export function getLeaderboard(state: AppState, matchId?: string): LeaderboardEntry[] {
  const matchPredictionUserIds = matchId
    ? new Set(
        state.predictions
          .filter((prediction) => predictionMatchId(state, prediction) === matchId)
          .map((prediction) => prediction.userId)
      )
    : undefined;
  const matchParticipantIds = matchId
    ? new Set(
        state.participants
          .filter((participant) => participant.matchId === matchId)
          .map((participant) => participant.userId)
      )
    : undefined;
  const userProfiles = state.profiles.filter(
    (profile) =>
      profile.role === "user" &&
      (!matchId || matchParticipantIds?.has(profile.id) || matchPredictionUserIds?.has(profile.id))
  );
  const entries = userProfiles.map((profile) => {
    const scopedPredictions = state.predictions.filter((prediction) => {
      const scopedMatchId = predictionMatchId(state, prediction);
      return prediction.userId === profile.id && (!matchId || scopedMatchId === matchId);
    });
    const settledPredictions = scopedPredictions.filter((prediction) => prediction.isCorrect !== null);
    const answeredBalls = settledPredictions.length;
    const correctGuesses = settledPredictions.filter((prediction) => prediction.isCorrect === true).length;
    const points = scopedPredictions.reduce((total, prediction) => total + prediction.pointsAwarded, 0);
    const matchIds = new Set(scopedPredictions.map((prediction) => predictionMatchId(state, prediction)).filter(Boolean));
    const firstPredictionAt = scopedPredictions
      .map((prediction) => prediction.submittedAt)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];

    return {
      userId: profile.id,
      name: profile.displayName,
      avatarUrl: profile.avatarUrl,
      points,
      correctGuesses,
      answeredBalls,
      accuracy: answeredBalls === 0 ? 0 : Math.round((correctGuesses / answeredBalls) * 100),
      firstPredictionAt,
      matchesPlayed: matchIds.size,
      ...(matchId ? getUserStreakStats(state, matchId, profile.id) : {}),
      rank: 0,
      trend: "same" as const
    };
  });

  return entries
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.correctGuesses !== a.correctGuesses) return b.correctGuesses - a.correctGuesses;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return new Date(a.firstPredictionAt ?? "9999-01-01").getTime() - new Date(b.firstPredictionAt ?? "9999-01-01").getTime();
    })
    .map((entry, index) => ({
      ...entry,
      rank: index + 1,
      trend: index % 4 === 0 ? "up" : index % 5 === 0 ? "down" : "same"
    }));
}
