import { DEFAULT_POINTS } from "@/lib/cricket/constants";
import type { AppState, Outcome } from "@/types/domain";

function pointsMapForMatch(state: AppState, matchId: string | undefined) {
  if (!matchId) {
    return DEFAULT_POINTS;
  }

  return state.pointsRules
    .filter((rule) => rule.matchId === matchId)
    .reduce<Record<Outcome, number>>(
      (map, rule) => ({
        ...map,
        [rule.outcome]: rule.points
      }),
      { ...DEFAULT_POINTS }
    );
}

export function repairScoredPredictionPoints(state: AppState): AppState {
  const inningsById = new Map(state.innings.map((innings) => [innings.id, innings]));
  const scoredBalls = new Map(
    state.balls
      .filter((ball) => ball.status === "scored" && (!ball.resultType || ball.resultType === "legal") && ball.actualOutcome)
      .map((ball) => [ball.id, ball])
  );

  if (scoredBalls.size === 0) {
    return state;
  }

  let changed = false;
  const predictions = state.predictions.map((prediction) => {
    const ball = scoredBalls.get(prediction.ballId);
    if (!ball?.actualOutcome) {
      return prediction;
    }

    const matchId = inningsById.get(ball.inningsId)?.matchId;
    const points = pointsMapForMatch(state, matchId)[ball.actualOutcome] ?? 0;
    const isCorrect = prediction.chosenOutcome === ball.actualOutcome;
    const pointsAwarded = isCorrect ? points : 0;

    if (prediction.isCorrect === isCorrect && prediction.pointsAwarded === pointsAwarded) {
      return prediction;
    }

    changed = true;
    return {
      ...prediction,
      isCorrect,
      pointsAwarded,
      updatedAt: ball.updatedAt && new Date(ball.updatedAt).getTime() > new Date(prediction.updatedAt).getTime()
        ? ball.updatedAt
        : prediction.updatedAt
    };
  });

  return changed
    ? {
        ...state,
        predictions
      }
    : state;
}
