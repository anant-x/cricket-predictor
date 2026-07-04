import { describe, expect, it } from "vitest";
import { getCurrentBall } from "@/lib/state/selectors";
import type { AppState, Ball, Match } from "@/types/domain";

const match: Match = {
  id: "match-1",
  teamA: "A",
  teamB: "B",
  status: "live",
  activeInningsNumber: 1,
  predictionOversLimit: 10,
  createdAt: "2026-07-04T00:00:00.000Z",
  updatedAt: "2026-07-04T00:00:00.000Z",
  createdBy: "admin"
};

function ball(id: string, overNumber: number, ballNumber: number, status: Ball["status"]): Ball {
  return {
    id,
    inningsId: "innings-1",
    overNumber,
    ballNumber,
    status,
    actualOutcome: null,
    updatedAt: "2026-07-04T00:00:00.000Z"
  };
}

function stateWithBalls(balls: Ball[]): AppState {
  return {
    activeMatchId: "match-1",
    activeMatchUpdatedAt: "2026-07-04T00:00:00.000Z",
    profiles: [],
    matches: [match],
    innings: [{ id: "innings-1", matchId: "match-1", battingTeam: "A", inningsNumber: 1 }],
    balls,
    predictions: [],
    pointsRules: [],
    participants: [],
    auditLog: [],
    undoStack: [],
    presence: [],
    commentaryFeed: [],
    matchSnapshots: [],
    deletedMatches: [],
    removedParticipants: [],
    currentUserId: "",
    connectionHealthy: true
  };
}

describe("current ball selection", () => {
  it("prefers an active open ball over an older pending placeholder", () => {
    const state = stateWithBalls([
      ball("stale-placeholder", 0, 6, "pending"),
      ball("correct-current", 1, 1, "open")
    ]);

    expect(getCurrentBall(state, "match-1")?.id).toBe("correct-current");
  });

  it("falls back to the earliest pending ball when nothing is open or locked", () => {
    const state = stateWithBalls([
      ball("second", 0, 2, "pending"),
      ball("first", 0, 1, "pending")
    ]);

    expect(getCurrentBall(state, "match-1")?.id).toBe("first");
  });
});
