export type Outcome = "dot" | "single" | "double" | "four" | "six" | "wicket";

export type BallStatus = "pending" | "open" | "locked" | "scored";
export type MatchStatus = "upcoming" | "live" | "paused" | "completed" | "abandoned";
export type UserRole = "user" | "admin";
export type BallResultType = "legal" | "three" | "wide" | "no_ball" | "dead_ball" | "cancelled" | "repeat_ball";
export type PresenceSurface = "predict" | "admin" | "leaderboard";
export type JoinSource = "direct" | "link" | "qr";
export type AchievementId =
  | "first_prediction"
  | "first_correct_prediction"
  | "hat_trick"
  | "wicket_whisperer"
  | "boundary_expert"
  | "perfect_over"
  | "ten_correct_predictions"
  | "top_10_finish"
  | "match_winner";

export type Profile = {
  id: string;
  displayName: string;
  avatarUrl?: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
};

export type Match = {
  id: string;
  teamA: string;
  teamB: string;
  tournamentName?: string;
  status: MatchStatus;
  activeInningsNumber: 1 | 2;
  predictionOversLimit: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  lastScoredBallId?: string;
  peakConcurrentUsers?: number;
  pausedAt?: string;
  abandonedAt?: string;
  completedAt?: string;
};

export type Innings = {
  id: string;
  matchId: string;
  battingTeam: string;
  inningsNumber: 1 | 2;
};

export type Ball = {
  id: string;
  inningsId: string;
  overNumber: number;
  ballNumber: number;
  status: BallStatus;
  actualOutcome: Outcome | null;
  resultType?: BallResultType;
  isFreeHit?: boolean;
  repeatOfBallId?: string;
  openedAt?: string;
  lockedAt?: string;
  scoredAt?: string;
  updatedAt: string;
  scoredBy?: string;
};

export type Prediction = {
  id: string;
  ballId: string;
  userId: string;
  chosenOutcome: Outcome;
  isCorrect: boolean | null;
  pointsAwarded: number;
  submittedAt: string;
  updatedAt: string;
};

export type PointsRule = {
  matchId: string;
  outcome: Outcome;
  points: number;
};

export type MatchParticipant = {
  matchId: string;
  userId: string;
  joinedAt: string;
  joinSource?: JoinSource;
};

export type AuditLogEntry = {
  id: string;
  matchId: string;
  actorId: string;
  actorName: string;
  action: string;
  details?: string;
  createdAt: string;
};

export type UndoSnapshot = {
  id: string;
  matchId: string;
  actorId: string;
  action: string;
  createdAt: string;
  snapshot: string;
};

export type PresenceEntry = {
  matchId: string;
  userId: string;
  role: UserRole;
  surface: PresenceSurface;
  lastSeenAt: string;
};

export type CommentaryEntry = {
  id: string;
  matchId: string;
  ballId?: string;
  message: string;
  tone: "info" | "result" | "milestone" | "warning";
  createdAt: string;
};

export type MatchSnapshot = {
  id: string;
  matchId: string;
  reason: string;
  createdAt: string;
  state: string;
};

export type DeletedMatchMarker = {
  matchId: string;
  deletedAt: string;
  deletedBy?: string;
};

export type RemovedParticipantMarker = {
  matchId: string;
  userId: string;
  removedAt: string;
  removedBy?: string;
};

export type AppState = {
  activeMatchId: string;
  activeMatchUpdatedAt: string;
  profiles: Profile[];
  matches: Match[];
  innings: Innings[];
  balls: Ball[];
  predictions: Prediction[];
  pointsRules: PointsRule[];
  participants: MatchParticipant[];
  auditLog: AuditLogEntry[];
  undoStack: UndoSnapshot[];
  presence: PresenceEntry[];
  commentaryFeed: CommentaryEntry[];
  matchSnapshots: MatchSnapshot[];
  deletedMatches: DeletedMatchMarker[];
  removedParticipants: RemovedParticipantMarker[];
  currentUserId: string;
  connectionHealthy: boolean;
};

export type LeaderboardEntry = {
  userId: string;
  name: string;
  avatarUrl?: string;
  points: number;
  correctGuesses: number;
  answeredBalls: number;
  accuracy: number;
  firstPredictionAt?: string;
  matchesPlayed?: number;
  currentStreak?: number;
  bestStreak?: number;
  achievements?: AchievementId[];
  rank: number;
  trend: "up" | "down" | "same";
};
