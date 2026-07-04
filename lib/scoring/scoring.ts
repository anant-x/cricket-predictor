import { DEFAULT_POINTS } from "@/lib/cricket/constants";
import type { Ball, Outcome, PointsRule, Prediction } from "@/types/domain";

export type PredictionInput = {
  ballId: string;
  userId: string;
  outcome: Outcome;
  now?: string;
};

export type ScoreBallInput = {
  ball: Ball;
  predictions: Prediction[];
  actualOutcome: Outcome;
  pointsRules?: PointsRule[] | Record<Outcome, number>;
  now?: string;
  scoredBy?: string;
};

function rulesToMap(pointsRules?: PointsRule[] | Record<Outcome, number>) {
  if (!pointsRules) {
    return DEFAULT_POINTS;
  }

  if (Array.isArray(pointsRules)) {
    return pointsRules.reduce<Record<Outcome, number>>(
      (map, rule) => ({ ...map, [rule.outcome]: rule.points }),
      { ...DEFAULT_POINTS }
    );
  }

  return { ...DEFAULT_POINTS, ...pointsRules };
}

export function upsertPredictionWhileOpen(
  predictions: Prediction[],
  ball: Ball,
  input: PredictionInput
) {
  if (ball.status !== "open") {
    throw new Error("Predictions are not open for this ball.");
  }

  if (input.ballId !== ball.id) {
    throw new Error("Prediction ball does not match the active ball.");
  }

  const now = input.now ?? new Date().toISOString();
  const existing = predictions.find(
    (prediction) => prediction.ballId === input.ballId && prediction.userId === input.userId
  );

  if (!existing) {
    return [
      ...predictions,
      {
        id: `prediction-${input.ballId}-${input.userId}`,
        ballId: input.ballId,
        userId: input.userId,
        chosenOutcome: input.outcome,
        isCorrect: null,
        pointsAwarded: 0,
        submittedAt: now,
        updatedAt: now
      }
    ];
  }

  return predictions.map((prediction) =>
    prediction.id === existing.id
      ? {
          ...prediction,
          chosenOutcome: input.outcome,
          isCorrect: null,
          pointsAwarded: 0,
          updatedAt: now
        }
      : prediction
  );
}

export function scorePredictionsForBall(input: ScoreBallInput) {
  if (input.ball.status !== "locked" && input.ball.status !== "scored") {
    throw new Error("A ball must be locked before it can be scored.");
  }

  const now = input.now ?? new Date().toISOString();
  const points = rulesToMap(input.pointsRules)[input.actualOutcome];
  const scoredBall: Ball = {
    ...input.ball,
    status: "scored",
    actualOutcome: input.actualOutcome,
    scoredAt: input.ball.scoredAt ?? now,
    updatedAt: now,
    scoredBy: input.scoredBy ?? input.ball.scoredBy
  };

  const scoredPredictions = input.predictions.map((prediction) => {
    if (prediction.ballId !== input.ball.id) {
      return prediction;
    }

    const isCorrect = prediction.chosenOutcome === input.actualOutcome;
    return {
      ...prediction,
      isCorrect,
      pointsAwarded: isCorrect ? points : 0,
      updatedAt: now
    };
  });

  return {
    ball: scoredBall,
    predictions: scoredPredictions,
    summary: {
      responses: input.predictions.filter((prediction) => prediction.ballId === input.ball.id).length,
      correct: scoredPredictions.filter(
        (prediction) => prediction.ballId === input.ball.id && prediction.isCorrect === true
      ).length,
      pointsAwarded: scoredPredictions
        .filter((prediction) => prediction.ballId === input.ball.id)
        .reduce((total, prediction) => total + prediction.pointsAwarded, 0)
    }
  };
}
