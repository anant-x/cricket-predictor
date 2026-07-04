import { describe, expect, it } from "vitest";
import { repairScoredPredictionPoints } from "@/lib/state/scored-points";
import { getLeaderboard } from "@/lib/state/selectors";
import type { AppState } from "@/types/domain";

const state: AppState = {
  activeMatchId: "match-1",
  activeMatchUpdatedAt: "2026-07-03T00:00:00.000Z",
  profiles: [
    {
      id: "user-1",
      displayName: "Player One",
      role: "user",
      createdAt: "2026-07-03T00:00:00.000Z",
      updatedAt: "2026-07-03T00:00:00.000Z"
    }
  ],
  matches: [
    {
      id: "match-1",
      teamA: "A",
      teamB: "B",
      status: "live",
      activeInningsNumber: 1,
      predictionOversLimit: 10,
      createdAt: "2026-07-03T00:00:00.000Z",
      updatedAt: "2026-07-03T00:00:00.000Z",
      createdBy: "admin"
    }
  ],
  innings: [{ id: "innings-1", matchId: "match-1", battingTeam: "A", inningsNumber: 1 }],
  balls: [
    {
      id: "ball-1",
      inningsId: "innings-1",
      overNumber: 0,
      ballNumber: 1,
      status: "scored",
      actualOutcome: "four",
      resultType: "legal",
      lockedAt: "2026-07-03T00:00:10.000Z",
      scoredAt: "2026-07-03T00:00:20.000Z",
      updatedAt: "2026-07-03T00:00:20.000Z"
    }
  ],
  predictions: [
    {
      id: "prediction-ball-1-user-1",
      ballId: "ball-1",
      userId: "user-1",
      chosenOutcome: "four",
      isCorrect: null,
      pointsAwarded: 0,
      submittedAt: "2026-07-03T00:00:05.000Z",
      updatedAt: "2026-07-03T00:00:05.000Z"
    }
  ],
  pointsRules: [{ matchId: "match-1", outcome: "four", points: 2 }],
  participants: [{ matchId: "match-1", userId: "user-1", joinedAt: "2026-07-03T00:00:00.000Z" }],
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

describe("scored prediction point repair", () => {
  it("repairs stale scored predictions before leaderboard totals are read", () => {
    const repaired = repairScoredPredictionPoints(state);
    const entry = getLeaderboard(repaired, "match-1")[0];

    expect(repaired.predictions[0].isCorrect).toBe(true);
    expect(repaired.predictions[0].pointsAwarded).toBe(2);
    expect(entry.points).toBe(2);
    expect(entry.correctGuesses).toBe(1);
  });
});
