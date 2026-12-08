import { describe, expect, it } from "vitest";
import { DEFAULT_POINTS } from "@/lib/cricket/constants";
import { scorePredictionsForBall, upsertPredictionWhileOpen } from "@/lib/scoring/scoring";
import { assertAdmin } from "@/lib/validation/auth";
import type { AppState, Ball, Match, Prediction, Profile } from "@/types/domain";
import { getMatchScore } from "@/lib/state/selectors";

const lockedBall: Ball = {
  id: "ball-1",
  inningsId: "innings-1",
  overNumber: 0,
  ballNumber: 1,
  status: "locked",
  actualOutcome: null,
  updatedAt: "2026-07-03T00:00:00.000Z"
};

const openBall: Ball = {
  ...lockedBall,
  status: "open"
};

function prediction(userId: string, chosenOutcome: Prediction["chosenOutcome"]): Prediction {
  return {
    id: `prediction-ball-1-${userId}`,
    ballId: "ball-1",
    userId,
    chosenOutcome,
    isCorrect: null,
    pointsAwarded: 0,
    submittedAt: "2026-07-03T00:00:00.000Z",
    updatedAt: "2026-07-03T00:00:00.000Z"
  };
}

describe("prediction submission", () => {
  it("upserts while the ball is open", () => {
    const first = upsertPredictionWhileOpen([], openBall, {
      ballId: "ball-1",
      userId: "user-1",
      outcome: "single",
      now: "2026-07-03T00:00:01.000Z"
    });

    const second = upsertPredictionWhileOpen(first, openBall, {
      ballId: "ball-1",
      userId: "user-1",
      outcome: "four",
      now: "2026-07-03T00:00:02.000Z"
    });

    expect(second).toHaveLength(1);
    expect(second[0].chosenOutcome).toBe("four");
    expect(second[0].submittedAt).toBe("2026-07-03T00:00:01.000Z");
  });

  it("rejects updates after lock", () => {
    expect(() =>
      upsertPredictionWhileOpen([], lockedBall, {
        ballId: "ball-1",
        userId: "user-1",
        outcome: "single"
      })
    ).toThrow("Predictions are not open");
  });
});

describe("server-side scoring reducer", () => {
  it.each(Object.entries(DEFAULT_POINTS))("scores correct %s predictions", (outcome, points) => {
    const result = scorePredictionsForBall({
      ball: lockedBall,
      predictions: [prediction("user-1", outcome as Prediction["chosenOutcome"])],
      actualOutcome: outcome as Prediction["chosenOutcome"],
      now: "2026-07-03T00:01:00.000Z"
    });

    expect(result.predictions[0].isCorrect).toBe(true);
    expect(result.predictions[0].pointsAwarded).toBe(points);
  });

  it("gives incorrect predictions zero", () => {
    const result = scorePredictionsForBall({
      ball: lockedBall,
      predictions: [prediction("user-1", "dot")],
      actualOutcome: "wicket"
    });

    expect(result.predictions[0].isCorrect).toBe(false);
    expect(result.predictions[0].pointsAwarded).toBe(0);
  });

  it("leaves no-answer users at zero because no prediction row is created", () => {
    const result = scorePredictionsForBall({
      ball: lockedBall,
      predictions: [prediction("user-1", "dot")],
      actualOutcome: "dot"
    });

    expect(result.predictions.find((candidate) => candidate.userId === "user-2")).toBeUndefined();
  });

  it("is idempotent for the same outcome", () => {
    const first = scorePredictionsForBall({
      ball: lockedBall,
      predictions: [prediction("user-1", "four")],
      actualOutcome: "four"
    });
    const second = scorePredictionsForBall({
      ball: first.ball,
      predictions: first.predictions,
      actualOutcome: "four"
    });

    expect(first.predictions[0].pointsAwarded).toBe(2);
    expect(second.predictions[0].pointsAwarded).toBe(2);
    expect(second.summary.pointsAwarded).toBe(2);
  });

  it("replaces previous points when the outcome is corrected", () => {
    const first = scorePredictionsForBall({
      ball: lockedBall,
      predictions: [prediction("user-1", "four")],
      actualOutcome: "four"
    });
    const corrected = scorePredictionsForBall({
      ball: first.ball,
      predictions: first.predictions,
      actualOutcome: "dot"
    });

    expect(corrected.predictions[0].isCorrect).toBe(false);
    expect(corrected.predictions[0].pointsAwarded).toBe(0);
  });
});

describe("match scoping and roles", () => {
  it("keeps match scores scoped to the correct match", () => {
    const profile: Profile = {
      id: "user-1",
      displayName: "User",
      role: "user",
      createdAt: "2026-07-03T00:00:00.000Z",
      updatedAt: "2026-07-03T00:00:00.000Z"
    };
    const matchOne: Match = {
      id: "match-1",
      teamA: "A",
      teamB: "B",
      status: "live",
      activeInningsNumber: 1,
      predictionOversLimit: 10,
      createdAt: "2026-07-03T00:00:00.000Z",
      updatedAt: "2026-07-03T00:00:00.000Z",
      createdBy: "admin"
    };
    const matchTwo: Match = { ...matchOne, id: "match-2" };
    const state: AppState = {
      activeMatchId: "match-1",
      activeMatchUpdatedAt: "2026-07-03T00:00:00.000Z",
      profiles: [profile],
      matches: [matchOne, matchTwo],
      innings: [
        { id: "innings-1", matchId: "match-1", battingTeam: "A", inningsNumber: 1 },
        { id: "innings-2", matchId: "match-2", battingTeam: "C", inningsNumber: 1 }
      ],
      balls: [
        { ...lockedBall, id: "ball-1", inningsId: "innings-1", status: "scored", actualOutcome: "four" },
        { ...lockedBall, id: "ball-2", inningsId: "innings-2", status: "scored", actualOutcome: "wicket" }
      ],
      predictions: [
        { ...prediction("user-1", "four"), ballId: "ball-1", pointsAwarded: 2, isCorrect: true },
        { ...prediction("user-1", "wicket"), id: "prediction-ball-2-user-1", ballId: "ball-2", pointsAwarded: 2, isCorrect: true }
      ],
      pointsRules: [],
      participants: [],
      auditLog: [],
      undoStack: [],
      presence: [],
      commentaryFeed: [],
      matchSnapshots: [],
      deletedMatches: [],
      removedParticipants: [],
      currentUserId: "user-1",
      connectionHealthy: true
    };

    expect(getMatchScore(state, "match-1", "user-1")).toBe(2);
    expect(getMatchScore(state, "match-2", "user-1")).toBe(2);
  });

  it("rejects non-admin admin actions", () => {
    expect(() =>
      assertAdmin({
        id: "user-1",
        displayName: "User",
        role: "user",
        createdAt: "2026-07-03T00:00:00.000Z",
        updatedAt: "2026-07-03T00:00:00.000Z"
      })
    ).toThrow("Admin access is required");
  });
});
