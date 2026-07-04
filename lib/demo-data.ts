import { DEFAULT_POINTS } from "@/lib/cricket/constants";
import type { AppState, Ball, Innings, Match, MatchParticipant, PointsRule, Prediction, Profile } from "@/types/domain";

const createdAt = "2026-07-03T12:00:00.000Z";
const matchId = "boundary-battle-2026-ind-aus";
const inningsOneId = "innings-india-1";
const inningsTwoId = "innings-australia-2";

export const demoProfiles: Profile[] = [
  {
    id: "admin-arya",
    displayName: "Arya Admin",
    avatarUrl: "/avatars/admin.svg",
    role: "admin",
    createdAt,
    updatedAt: createdAt
  },
  {
    id: "user-anant",
    displayName: "anant",
    avatarUrl: "/avatars/anant.svg",
    role: "user",
    createdAt,
    updatedAt: createdAt
  },
  {
    id: "user-maya",
    displayName: "Maya",
    avatarUrl: "/avatars/maya.svg",
    role: "user",
    createdAt,
    updatedAt: createdAt
  },
  {
    id: "user-dev",
    displayName: "Dev",
    avatarUrl: "/avatars/dev.svg",
    role: "user",
    createdAt,
    updatedAt: createdAt
  },
  {
    id: "user-priya",
    displayName: "Priya",
    avatarUrl: "/avatars/priya.svg",
    role: "user",
    createdAt,
    updatedAt: createdAt
  },
  {
    id: "user-rishi",
    displayName: "Rishi",
    avatarUrl: "/avatars/rishi.svg",
    role: "user",
    createdAt,
    updatedAt: createdAt
  }
];

export const demoMatches: Match[] = [
  {
    id: matchId,
    teamA: "India",
    teamB: "Australia",
    tournamentName: "Boundary Battle 2026",
    status: "live",
    activeInningsNumber: 1,
    predictionOversLimit: 10,
    createdAt,
    updatedAt: createdAt,
    createdBy: "admin-arya",
    lastScoredBallId: "ball-i1-0-4"
  }
];

export const demoInnings: Innings[] = [
  {
    id: inningsOneId,
    matchId,
    battingTeam: "India",
    inningsNumber: 1
  },
  {
    id: inningsTwoId,
    matchId,
    battingTeam: "Australia",
    inningsNumber: 2
  }
];

export const demoBalls: Ball[] = [
  {
    id: "ball-i1-0-1",
    inningsId: inningsOneId,
    overNumber: 0,
    ballNumber: 1,
    status: "scored",
    actualOutcome: "dot",
    openedAt: "2026-07-03T12:01:00.000Z",
    lockedAt: "2026-07-03T12:01:20.000Z",
    scoredAt: "2026-07-03T12:01:44.000Z",
    updatedAt: "2026-07-03T12:01:44.000Z",
    scoredBy: "admin-arya"
  },
  {
    id: "ball-i1-0-2",
    inningsId: inningsOneId,
    overNumber: 0,
    ballNumber: 2,
    status: "scored",
    actualOutcome: "four",
    openedAt: "2026-07-03T12:02:10.000Z",
    lockedAt: "2026-07-03T12:02:32.000Z",
    scoredAt: "2026-07-03T12:02:55.000Z",
    updatedAt: "2026-07-03T12:02:55.000Z",
    scoredBy: "admin-arya"
  },
  {
    id: "ball-i1-0-3",
    inningsId: inningsOneId,
    overNumber: 0,
    ballNumber: 3,
    status: "scored",
    actualOutcome: "single",
    openedAt: "2026-07-03T12:03:16.000Z",
    lockedAt: "2026-07-03T12:03:42.000Z",
    scoredAt: "2026-07-03T12:04:01.000Z",
    updatedAt: "2026-07-03T12:04:01.000Z",
    scoredBy: "admin-arya"
  },
  {
    id: "ball-i1-0-4",
    inningsId: inningsOneId,
    overNumber: 0,
    ballNumber: 4,
    status: "scored",
    actualOutcome: "wicket",
    openedAt: "2026-07-03T12:04:24.000Z",
    lockedAt: "2026-07-03T12:04:46.000Z",
    scoredAt: "2026-07-03T12:05:03.000Z",
    updatedAt: "2026-07-03T12:05:03.000Z",
    scoredBy: "admin-arya"
  },
  {
    id: "ball-i1-0-5",
    inningsId: inningsOneId,
    overNumber: 0,
    ballNumber: 5,
    status: "open",
    actualOutcome: null,
    openedAt: "2026-07-03T12:05:40.000Z",
    updatedAt: "2026-07-03T12:05:40.000Z"
  },
  {
    id: "ball-i1-0-6",
    inningsId: inningsOneId,
    overNumber: 0,
    ballNumber: 6,
    status: "pending",
    actualOutcome: null,
    updatedAt: "2026-07-03T12:05:40.000Z"
  },
  {
    id: "ball-i2-0-1",
    inningsId: inningsTwoId,
    overNumber: 0,
    ballNumber: 1,
    status: "pending",
    actualOutcome: null,
    updatedAt: createdAt
  }
];

export const demoPointsRules: PointsRule[] = Object.entries(DEFAULT_POINTS).map(([outcome, points]) => ({
  matchId,
  outcome: outcome as keyof typeof DEFAULT_POINTS,
  points
}));

const prediction = (
  ballId: string,
  userId: string,
  chosenOutcome: Prediction["chosenOutcome"],
  actualOutcome: Prediction["chosenOutcome"] | null,
  submittedAt: string
): Prediction => ({
  id: `prediction-${ballId}-${userId}`,
  ballId,
  userId,
  chosenOutcome,
  isCorrect: actualOutcome === null ? null : chosenOutcome === actualOutcome,
  pointsAwarded: actualOutcome === null ? 0 : chosenOutcome === actualOutcome ? DEFAULT_POINTS[actualOutcome] : 0,
  submittedAt,
  updatedAt: submittedAt
});

export const demoPredictions: Prediction[] = [
  prediction("ball-i1-0-1", "user-anant", "dot", "dot", "2026-07-03T12:01:06.000Z"),
  prediction("ball-i1-0-1", "user-maya", "single", "dot", "2026-07-03T12:01:07.000Z"),
  prediction("ball-i1-0-1", "user-dev", "dot", "dot", "2026-07-03T12:01:09.000Z"),
  prediction("ball-i1-0-1", "user-priya", "wicket", "dot", "2026-07-03T12:01:13.000Z"),
  prediction("ball-i1-0-1", "user-rishi", "dot", "dot", "2026-07-03T12:01:15.000Z"),
  prediction("ball-i1-0-2", "user-anant", "single", "four", "2026-07-03T12:02:16.000Z"),
  prediction("ball-i1-0-2", "user-maya", "four", "four", "2026-07-03T12:02:17.000Z"),
  prediction("ball-i1-0-2", "user-dev", "four", "four", "2026-07-03T12:02:22.000Z"),
  prediction("ball-i1-0-2", "user-priya", "six", "four", "2026-07-03T12:02:24.000Z"),
  prediction("ball-i1-0-3", "user-anant", "single", "single", "2026-07-03T12:03:22.000Z"),
  prediction("ball-i1-0-3", "user-maya", "double", "single", "2026-07-03T12:03:23.000Z"),
  prediction("ball-i1-0-3", "user-dev", "single", "single", "2026-07-03T12:03:25.000Z"),
  prediction("ball-i1-0-3", "user-priya", "single", "single", "2026-07-03T12:03:29.000Z"),
  prediction("ball-i1-0-3", "user-rishi", "dot", "single", "2026-07-03T12:03:30.000Z"),
  prediction("ball-i1-0-4", "user-anant", "four", "wicket", "2026-07-03T12:04:31.000Z"),
  prediction("ball-i1-0-4", "user-maya", "wicket", "wicket", "2026-07-03T12:04:32.000Z"),
  prediction("ball-i1-0-4", "user-dev", "dot", "wicket", "2026-07-03T12:04:34.000Z"),
  prediction("ball-i1-0-4", "user-rishi", "wicket", "wicket", "2026-07-03T12:04:37.000Z"),
  prediction("ball-i1-0-5", "user-maya", "six", null, "2026-07-03T12:05:48.000Z"),
  prediction("ball-i1-0-5", "user-dev", "four", null, "2026-07-03T12:05:51.000Z")
];

export const demoParticipants: MatchParticipant[] = demoProfiles
  .filter((profile) => profile.role === "user")
  .map((profile) => ({
    matchId,
    userId: profile.id,
    joinedAt: createdAt
  }));

export const initialDemoState: AppState = {
  activeMatchId: matchId,
  activeMatchUpdatedAt: createdAt,
  profiles: demoProfiles,
  matches: demoMatches,
  innings: demoInnings,
  balls: demoBalls,
  predictions: demoPredictions,
  pointsRules: demoPointsRules,
  participants: demoParticipants,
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
