"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getNextBall, isFinalPredictionBall, isInsidePredictionWindow } from "@/lib/cricket/balls";
import { DEFAULT_POINTS, OUTCOME_LABELS } from "@/lib/cricket/constants";
import { initialDemoState } from "@/lib/demo-data";
import { scorePredictionsForBall, upsertPredictionWhileOpen } from "@/lib/scoring/scoring";
import {
  getActiveInnings,
  getBallsForInnings,
  getCurrentBall,
  getCurrentProfile,
  getLeaderboard,
  getMatch,
  getPointsMap
} from "@/lib/state/selectors";
import { applyDeletionMarkers, mergeDeletionMarkers } from "@/lib/state/deletions";
import { repairScoredPredictionPoints } from "@/lib/state/scored-points";
import { assertAdmin } from "@/lib/validation/auth";
import type {
  AppState,
  Ball,
  BallResultType,
  JoinSource,
  Match,
  MatchParticipant,
  Outcome,
  PointsRule,
  Prediction,
  PresenceSurface,
  Profile
} from "@/types/domain";

type TournamentMatchInput = {
  teamA: string;
  teamB: string;
  tournamentName?: string;
  predictionOversLimit: number;
};

type SpecialBallEvent = Exclude<BallResultType, "legal">;

type AppStateContextValue = {
  state: AppState;
  hydrated: boolean;
  currentProfile: ReturnType<typeof getCurrentProfile>;
  setCurrentUser: (userId: string) => void;
  restorePlayerSession: () => boolean;
  joinMatch: (matchId: string, displayName: string, joinSource?: JoinSource) => void;
  updateCurrentDisplayName: (displayName: string) => void;
  createTournamentMatch: (input: TournamentMatchInput) => string;
  deleteTournamentMatch: (matchId: string) => string;
  setActiveMatch: (matchId: string) => void;
  updateMatchDetails: (matchId: string, input: TournamentMatchInput) => void;
  recordPresence: (matchId: string, surface: PresenceSurface) => void;
  createMatchSnapshot: (matchId: string, reason: string) => void;
  submitPrediction: (matchId: string, outcome: Outcome) => void;
  openCurrentBall: (matchId: string) => void;
  lockCurrentBall: (matchId: string) => void;
  scoreCurrentBall: (matchId: string, outcome: Outcome) => void;
  scoreSpecialBall: (matchId: string, event: SpecialBallEvent) => void;
  correctOutcome: (matchId: string, ballId: string, outcome: Outcome) => void;
  setActiveInnings: (matchId: string, inningsNumber: 1 | 2) => void;
  undoLastAction: (matchId: string) => void;
  reopenCurrentBall: (matchId: string) => void;
  markCurrentBallFreeHit: (matchId: string) => void;
  pauseMatch: (matchId: string) => void;
  resumeMatch: (matchId: string) => void;
  correctCurrentBallNumber: (matchId: string, overNumber: number, ballNumber: number) => void;
  endInningsEarly: (matchId: string) => void;
  abandonMatch: (matchId: string) => void;
  clearMatchData: (matchId: string, options?: { clearParticipants?: boolean }) => void;
  removeParticipant: (matchId: string, userId: string) => void;
  resetDemo: () => void;
  toggleConnection: () => void;
};

const LEGACY_STORAGE_KEY = "boundary-battle-demo-state-v1";
const CURRENT_USER_KEY = "boundary-battle-current-user-v1";
const CURRENT_SESSION_KEY = "boundary-battle-current-session-v1";
const PLAYER_USER_KEY = "boundary-battle-player-user-v1";
const SYNC_INTERVAL_MS = 3000;
const SYNC_TIMEOUT_MS = 5000;
type SyncMode = "replace" | "merge";
type LocalUserSession = {
  profile?: Profile;
  participants?: MatchParticipant[];
  predictions?: Prediction[];
  savedAt?: string;
};

const AppStateContext = createContext<AppStateContextValue | undefined>(undefined);

function createPendingBall(
  inningsId: string,
  overNumber: number,
  ballNumber: number,
  now: string,
  extra?: Partial<Ball>
): Ball {
  return {
    id: `ball-${inningsId}-${overNumber}-${ballNumber}`,
    inningsId,
    overNumber,
    ballNumber,
    status: "pending",
    actualOutcome: null,
    resultType: "legal",
    updatedAt: now,
    ...extra
  };
}

function openBallForPrediction(ball: Ball, now: string): Ball {
  return {
    ...ball,
    status: "open",
    actualOutcome: null,
    openedAt: ball.openedAt ?? now,
    lockedAt: undefined,
    scoredAt: undefined,
    scoredBy: undefined,
    updatedAt: now
  };
}

function createOpenBall(
  inningsId: string,
  overNumber: number,
  ballNumber: number,
  now: string,
  extra?: Partial<Ball>
): Ball {
  return openBallForPrediction(createPendingBall(inningsId, overNumber, ballNumber, now, extra), now);
}

function createRepeatedBallId(ball: Ball, now: string) {
  return `ball-${ball.inningsId}-${ball.overNumber}-${ball.ballNumber}-repeat-${Date.parse(now) || Date.now()}`;
}

function cleanDisplayName(displayName: string) {
  return displayName.trim().replace(/\s+/g, " ").slice(0, 40);
}

function cleanTeamName(teamName: string) {
  const cleaned = teamName.trim().replace(/\s+/g, " ").slice(0, 36);
  if (!cleaned) {
    throw new Error("Team name cannot be empty.");
  }

  return cleaned;
}

function cleanTournamentName(tournamentName: string | undefined) {
  return (tournamentName?.trim().replace(/\s+/g, " ").slice(0, 52) || "Boundary Battle Tournament");
}

function cleanOversLimit(limit: number) {
  const parsed = Math.round(Number(limit));
  if (!Number.isFinite(parsed)) {
    throw new Error("Prediction overs must be a number.");
  }

  return Math.max(1, Math.min(20, parsed));
}

function cleanBallNumberInput(value: number, fallback: number, min: number, max: number) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, parsed));
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 52) || "match"
  );
}

function randomIdPart() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().slice(0, 8);
  }

  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function createMatchId(teamA: string, teamB: string) {
  return `match-${slugify(`${teamA}-${teamB}`)}-${randomIdPart()}`;
}

function createParticipantProfile(displayName: string, now: string): Profile {
  return {
    id: `guest-${randomIdPart()}`,
    displayName,
    role: "user",
    createdAt: now,
    updatedAt: now
  };
}

function createTournamentMatchRecords(input: TournamentMatchInput, now: string, adminUserId: string) {
  const teamA = cleanTeamName(input.teamA);
  const teamB = cleanTeamName(input.teamB);
  const predictionOversLimit = cleanOversLimit(input.predictionOversLimit);
  const id = createMatchId(teamA, teamB);
  const inningsOneId = `innings-${id}-1`;
  const inningsTwoId = `innings-${id}-2`;
  const match: Match = {
    id,
    teamA,
    teamB,
    tournamentName: cleanTournamentName(input.tournamentName),
    status: "live",
    activeInningsNumber: 1,
    predictionOversLimit,
    createdAt: now,
    updatedAt: now,
    createdBy: adminUserId
  };
  const pointsRules: PointsRule[] = Object.entries(DEFAULT_POINTS).map(([outcome, points]) => ({
    matchId: id,
    outcome: outcome as Outcome,
    points
  }));

  return {
    match,
    innings: [
      {
        id: inningsOneId,
        matchId: id,
        battingTeam: teamA,
        inningsNumber: 1 as const
      },
      {
        id: inningsTwoId,
        matchId: id,
        battingTeam: teamB,
        inningsNumber: 2 as const
      }
    ],
    balls: [createPendingBall(inningsOneId, 0, 1, now)],
    pointsRules
  };
}

function resolveActiveMatchId(state: Pick<AppState, "activeMatchId" | "matches">) {
  return (
    state.matches.find((match) => match.id === state.activeMatchId)?.id ??
    state.matches.find((match) => match.status === "live")?.id ??
    state.matches[0]?.id ??
    ""
  );
}

function normalizeState(state: AppState): AppState {
  const activeMatchId = resolveActiveMatchId(state);
  const activeMatch = state.matches.find((match) => match.id === activeMatchId);
  return repairScoredPredictionPoints({
    ...state,
    activeMatchId,
    activeMatchUpdatedAt: state.activeMatchUpdatedAt ?? activeMatch?.updatedAt ?? state.matches[0]?.updatedAt ?? "",
    matches: state.matches.map((match) => ({
      ...match,
      status: match.status ?? "live",
      peakConcurrentUsers: match.peakConcurrentUsers ?? 0
    })),
    balls: state.balls.map((ball) => ({
      ...ball,
      resultType: ball.resultType ?? "legal"
    })),
    auditLog: state.auditLog ?? [],
    undoStack: state.undoStack ?? [],
    presence: state.presence ?? [],
    commentaryFeed: state.commentaryFeed ?? [],
    matchSnapshots: state.matchSnapshots ?? [],
    deletedMatches: state.deletedMatches ?? [],
    removedParticipants: state.removedParticipants ?? [],
    currentUserId: state.currentUserId ?? "",
    connectionHealthy: state.connectionHealthy ?? true
  });
}

function toSharedState(state: AppState): AppState {
  const normalized = normalizeState(state);
  return applyDeletionMarkers({
    ...normalized,
    currentUserId: "",
    connectionHealthy: true
  });
}

function timestamp(value: string | undefined) {
  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function statesAreEqual(left: AppState, right: AppState) {
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
}

function readSavedUserSession(): LocalUserSession | null {
  const saved = window.localStorage.getItem(CURRENT_SESSION_KEY);
  if (!saved) {
    return null;
  }

  try {
    const parsed = JSON.parse(saved) as LocalUserSession;
    return parsed.profile?.id ? parsed : null;
  } catch {
    window.localStorage.removeItem(CURRENT_SESSION_KEY);
    return null;
  }
}

function readAnyLocalUserSession(): LocalUserSession | null {
  const session = readSavedUserSession();
  return session?.profile?.role === "user" ? session : null;
}

function readLocalUserSession(userId: string): LocalUserSession | null {
  if (!userId) {
    return null;
  }

  const session = readSavedUserSession();
  return session?.profile?.id === userId ? session : null;
}

function rememberCurrentUser(state: AppState, userId = state.currentUserId) {
  window.localStorage.setItem(CURRENT_USER_KEY, userId);
  const profile = state.profiles.find((candidate) => candidate.id === userId);
  if (profile?.role === "user") {
    window.localStorage.setItem(PLAYER_USER_KEY, profile.id);
  }
}

function withLocalUserSession(state: AppState, userId: string, session: LocalUserSession | null): AppState {
  if (!userId || !session?.profile || session.profile.id !== userId) {
    return {
      ...state,
      currentUserId: userId
    };
  }

  const matchIds = new Set(state.matches.map((match) => match.id));
  const removedParticipantKeys = new Set(
    (state.removedParticipants ?? []).map((participant) => `${participant.matchId}:${participant.userId}`)
  );
  const participantMap = new Map(state.participants.map((participant) => [`${participant.matchId}:${participant.userId}`, participant]));
  const sessionParticipants = session.participants ?? [];
  for (const participant of session.participants ?? []) {
    const participantKey = `${participant.matchId}:${participant.userId}`;
    if (participant.userId === userId && matchIds.has(participant.matchId) && !removedParticipantKeys.has(participantKey)) {
      participantMap.set(`${participant.matchId}:${participant.userId}`, participant);
    }
  }
  const hasTournamentMembership =
    sessionParticipants.some(
      (participant) =>
        participant.userId === userId &&
        matchIds.has(participant.matchId) &&
        !removedParticipantKeys.has(`${participant.matchId}:${participant.userId}`)
    ) ||
    state.participants.some(
      (participant) => participant.userId === userId && !removedParticipantKeys.has(`${participant.matchId}:${participant.userId}`)
    );
  if (session.profile.role === "user" && state.activeMatchId && matchIds.has(state.activeMatchId) && hasTournamentMembership) {
    const activeKey = `${state.activeMatchId}:${userId}`;
    if (!participantMap.has(activeKey) && !removedParticipantKeys.has(activeKey)) {
      participantMap.set(activeKey, {
        matchId: state.activeMatchId,
        userId,
        joinedAt: new Date().toISOString(),
        joinSource: "direct"
      });
    }
  }

  const predictionMap = new Map(state.predictions.map((prediction) => [prediction.id, prediction]));
  for (const prediction of session.predictions ?? []) {
    if (prediction.userId !== userId) {
      continue;
    }

    const existing = predictionMap.get(prediction.id);
    if (!existing || timestamp(prediction.updatedAt) > timestamp(existing.updatedAt)) {
      predictionMap.set(prediction.id, prediction);
    }
  }

  const remoteProfile = state.profiles.find((profile) => profile.id === userId);
  const sessionProfile =
    remoteProfile && timestamp(remoteProfile.updatedAt) >= timestamp(session.profile.updatedAt)
      ? remoteProfile
      : session.profile;
  const profiles = remoteProfile
    ? state.profiles.map((profile) => (profile.id === userId ? sessionProfile : profile))
    : [...state.profiles, sessionProfile];

  return applyDeletionMarkers(normalizeState({
    ...state,
    profiles,
    participants: Array.from(participantMap.values()),
    predictions: Array.from(predictionMap.values()),
    currentUserId: userId
  }));
}

function mergeRemoteState(remote: AppState, current: AppState): AppState {
  const currentUserId = current.currentUserId;
  const currentProfile = current.profiles.find((profile) => profile.id === currentUserId);
  const currentParticipants = current.participants.filter((participant) => participant.userId === currentUserId);
  const currentPredictions = current.predictions.filter((prediction) => prediction.userId === currentUserId);
  const currentPresence = (current.presence ?? []).filter((entry) => entry.userId === currentUserId);
  const localSession: LocalUserSession | null = currentProfile
    ? {
        profile: currentProfile,
        participants: currentParticipants,
        predictions: currentPredictions
      }
    : null;

  const deletionMarkers = mergeDeletionMarkers(current, remote);
  const nextState = applyDeletionMarkers({
    ...withLocalUserSession(
      {
        ...normalizeState(remote),
        presence: [
          ...(remote.presence ?? []),
          ...currentPresence.filter(
            (entry) =>
              !(remote.presence ?? []).some(
                (candidate) =>
                  candidate.matchId === entry.matchId &&
                  candidate.userId === entry.userId &&
                  candidate.surface === entry.surface &&
                  timestamp(candidate.lastSeenAt) >= timestamp(entry.lastSeenAt)
              )
          )
        ]
      },
      currentUserId,
      localSession
    ),
    connectionHealthy: true
  }, deletionMarkers);

  return statesAreEqual(nextState, current) ? current : nextState;
}

function snapshotForUndo(state: AppState) {
  return JSON.stringify({
    ...toSharedState(state),
    undoStack: []
  });
}

function snapshotForBackup(state: AppState) {
  return JSON.stringify(toSharedState(state));
}

function createSnapshotEntry(state: AppState, matchId: string, reason: string, now: string) {
  return {
    id: `snapshot-${randomIdPart()}-${Date.now().toString(36)}`,
    matchId,
    reason,
    createdAt: now,
    state: snapshotForBackup(state)
  };
}

function withAdminAudit(current: AppState, next: AppState, matchId: string, action: string, details?: string) {
  if (next === current) {
    return current;
  }

  const now = new Date().toISOString();
  const actor = getCurrentProfile(current);
  const undoEntry = {
    id: `undo-${randomIdPart()}-${Date.now().toString(36)}`,
    matchId,
    actorId: current.currentUserId,
    action,
    createdAt: now,
    snapshot: snapshotForUndo(current)
  };
  const auditEntry = {
    id: `audit-${randomIdPart()}-${Date.now().toString(36)}`,
    matchId,
    actorId: current.currentUserId,
    actorName: actor?.displayName ?? "Admin",
    action,
    details,
    createdAt: now
  };

  return normalizeState({
    ...next,
    auditLog: [...(current.auditLog ?? []), auditEntry],
    undoStack: [undoEntry, ...(current.undoStack ?? [])].slice(0, 12)
  });
}

function specialEventDetails(event: SpecialBallEvent) {
  if (event === "three") return "3 runs recorded with no prediction points.";
  if (event === "wide") return "Wide recorded. Legal ball repeated.";
  if (event === "no_ball") return "No-ball recorded. Legal ball repeated and next ball marked free hit.";
  if (event === "dead_ball") return "Dead ball recorded. Legal ball repeated.";
  if (event === "cancelled") return "Ball cancelled. Legal ball repeated.";
  return "No result recorded. Legal ball repeated.";
}

function eventLabel(event: SpecialBallEvent) {
  if (event === "three") return "3 RUNS";
  if (event === "wide") return "WIDE";
  if (event === "no_ball") return "NO-BALL";
  if (event === "dead_ball") return "DEAD BALL";
  if (event === "cancelled") return "CANCELLED BALL";
  return "NO RESULT";
}

function withCommentary(
  state: AppState,
  matchId: string,
  ballId: string,
  messages: Array<{ message: string; tone: "info" | "result" | "milestone" | "warning" }>,
  now: string
) {
  return {
    ...state,
    commentaryFeed: [
      ...(state.commentaryFeed ?? []),
      ...messages.map((item) => ({
        id: `commentary-${randomIdPart()}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        matchId,
        ballId,
        message: item.message,
        tone: item.tone,
        createdAt: now
      }))
    ].slice(-80)
  };
}

function addLegalBallCommentary(current: AppState, next: AppState, matchId: string, ball: Ball, outcome: Outcome, now: string) {
  const beforeLeaderboard = getLeaderboard(current, matchId);
  const afterLeaderboard = getLeaderboard(next, matchId);
  const ballPredictions = next.predictions.filter((prediction) => prediction.ballId === ball.id);
  const incorrect = ballPredictions.filter((prediction) => prediction.isCorrect === false).length;
  const incorrectPercent = ballPredictions.length === 0 ? 0 : Math.round((incorrect / ballPredictions.length) * 100);
  const topFiveMover = afterLeaderboard.find((entry) => {
    const beforeRank = beforeLeaderboard.find((candidate) => candidate.userId === entry.userId)?.rank ?? 999;
    return entry.rank <= 5 && beforeRank > 5;
  });
  const streakMover = afterLeaderboard.find((entry) => (entry.currentStreak ?? 0) >= 4);
  const messages: Array<{ message: string; tone: "info" | "result" | "milestone" | "warning" }> = [
    {
      message: `Over ${ball.overNumber}.${ball.ballNumber} - ${OUTCOME_LABELS[outcome].toUpperCase()}!`,
      tone: "result" as const
    }
  ];

  if (ballPredictions.length > 0) {
    messages.push({
      message: `${incorrectPercent}% of players predicted incorrectly.`,
      tone: "info" as const
    });
  }

  if (topFiveMover) {
    messages.push({
      message: `${topFiveMover.name} moves into the Top 5.`,
      tone: "milestone" as const
    });
  }

  if (streakMover) {
    messages.push({
      message: `${streakMover.name} reaches a ${streakMover.currentStreak}-prediction streak.`,
      tone: "milestone" as const
    });
  }

  return withCommentary(next, matchId, ball.id, messages, now);
}

function isRepeatEvent(event: SpecialBallEvent) {
  return event !== "three";
}

async function fetchSharedState() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);

  try {
    const response = await fetch("/api/state", { cache: "no-store", signal: controller.signal });
    if (!response.ok) {
      throw new Error("Shared match state is unavailable.");
    }

    const payload = (await response.json()) as { state?: AppState };
    if (!payload.state) {
      throw new Error("Shared match state response was invalid.");
    }

    return normalizeState(payload.state);
  } finally {
    window.clearTimeout(timeout);
  }
}

function readFallbackState(localUserId: string) {
  const playerSession = readAnyLocalUserSession();
  const fallbackPlayerId = window.localStorage.getItem(PLAYER_USER_KEY) ?? playerSession?.profile?.id ?? "";
  const effectiveUserId = localUserId || fallbackPlayerId;
  const localSession =
    readLocalUserSession(effectiveUserId) ??
    (playerSession?.profile?.id === effectiveUserId ? playerSession : null);
  const saved = window.localStorage.getItem(LEGACY_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = normalizeState(JSON.parse(saved) as AppState);
      return withLocalUserSession(parsed, effectiveUserId || parsed.currentUserId || "", localSession);
    } catch {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  }

  return withLocalUserSession(normalizeState(initialDemoState), effectiveUserId, localSession);
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(normalizeState(initialDemoState));
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const localUserId = window.localStorage.getItem(CURRENT_USER_KEY) ?? "";
      const playerSession = readAnyLocalUserSession();
      const fallbackPlayerId = window.localStorage.getItem(PLAYER_USER_KEY) ?? playerSession?.profile?.id ?? "";
      const effectiveUserId = localUserId || fallbackPlayerId;
      const localSession =
        readLocalUserSession(effectiveUserId) ??
        (playerSession?.profile?.id === effectiveUserId ? playerSession : null);
      try {
        const remote = await fetchSharedState();
        if (!cancelled) {
          setState({
            ...withLocalUserSession(remote, effectiveUserId, localSession),
            connectionHealthy: true
          });
        }
      } catch {
        if (!cancelled) {
          setState(readFallbackState(localUserId));
        }
      } finally {
        if (!cancelled) {
          setHydrated(true);
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hydrated) {
      rememberCurrentUser(state);
      const profile = state.profiles.find((candidate) => candidate.id === state.currentUserId);
      if (profile?.role === "user") {
        const userParticipants = state.participants.filter((participant) => participant.userId === profile.id);
        const userPredictions = state.predictions.filter((prediction) => prediction.userId === profile.id);
        const session: LocalUserSession = {
          profile,
          participants: userParticipants,
          predictions: userPredictions,
          savedAt: new Date().toISOString()
        };
        window.localStorage.setItem(PLAYER_USER_KEY, profile.id);
        window.localStorage.setItem(CURRENT_SESSION_KEY, JSON.stringify(session));
      } else if (!state.currentUserId) {
        window.localStorage.removeItem(CURRENT_SESSION_KEY);
        window.localStorage.removeItem(PLAYER_USER_KEY);
      }
    }
  }, [hydrated, state.currentUserId, state.participants, state.predictions, state.profiles]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    let cancelled = false;
    const pull = async () => {
      try {
        const remote = await fetchSharedState();
        if (!cancelled) {
          setState((current) => mergeRemoteState(remote, current));
        }
      } catch {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            connectionHealthy: false
          }));
        }
      }
    };

    const interval = window.setInterval(pull, SYNC_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [hydrated]);

  const value = useMemo<AppStateContextValue>(() => {
    const syncSharedState = (nextState: AppState, mode: SyncMode = "merge") => {
      rememberCurrentUser(nextState);
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
      void fetch("/api/state", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ state: toSharedState(nextState), mode }),
        signal: controller.signal
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error("Shared state sync failed.");
          }

          const payload = (await response.json()) as { state?: AppState };
          if (payload.state) {
            setState((current) => mergeRemoteState(payload.state as AppState, current));
          }
        })
        .catch(() => {
          setState((current) => ({
            ...current,
            connectionHealthy: false
          }));
        })
        .finally(() => {
          window.clearTimeout(timeout);
        });
    };

    const updateShared = (producer: (current: AppState) => AppState, mode: SyncMode = "merge") => {
      setState((current) => {
        const next = producer(current);
        if (next !== current) {
          syncSharedState(next, mode);
        }
        return next;
      });
    };

    const updateLocal = (producer: (current: AppState) => AppState) => {
      setState((current) => producer(current));
    };

    const updateAdmin = (
      matchId: string,
      action: string,
      details: string | undefined,
      producer: (current: AppState) => AppState
    ) => {
      updateShared((current) => {
        assertAdmin(getCurrentProfile(current));
        return withAdminAudit(current, producer(current), matchId, action, details);
      }, "replace");
    };

    const createLocalSessionFromState = (userId: string): LocalUserSession | null => {
      const profile = state.profiles.find((candidate) => candidate.id === userId);
      if (profile?.role !== "user") {
        return null;
      }

      return {
        profile,
        participants: state.participants.filter((participant) => participant.userId === userId),
        predictions: state.predictions.filter((prediction) => prediction.userId === userId),
        savedAt: new Date().toISOString()
      };
    };

    return {
      state,
      hydrated,
      currentProfile: getCurrentProfile(state),
      setCurrentUser(userId) {
        if (!userId) {
          window.localStorage.removeItem(CURRENT_USER_KEY);
          window.localStorage.removeItem(CURRENT_SESSION_KEY);
          window.localStorage.removeItem(PLAYER_USER_KEY);
          updateLocal((current) => ({
            ...current,
            currentUserId: ""
          }));
          return;
        }

        window.localStorage.setItem(CURRENT_USER_KEY, userId);
        const profile = state.profiles.find((candidate) => candidate.id === userId);
        if (profile?.role === "user") {
          window.localStorage.setItem(PLAYER_USER_KEY, profile.id);
        }
        updateLocal((current) => ({
          ...current,
          currentUserId: userId
        }));
      },
      restorePlayerSession() {
        const storedPlayerId = window.localStorage.getItem(PLAYER_USER_KEY) ?? "";
        const savedSession = readAnyLocalUserSession();
        const preferredUserId = storedPlayerId || savedSession?.profile?.id || "";
        const session =
          (preferredUserId ? readLocalUserSession(preferredUserId) : null) ??
          (savedSession?.profile?.id === preferredUserId ? savedSession : null) ??
          (preferredUserId ? createLocalSessionFromState(preferredUserId) : null) ??
          savedSession;
        const playerId = session?.profile?.id ?? preferredUserId;

        if (!playerId || !session?.profile || session.profile.role !== "user") {
          return false;
        }

        window.localStorage.setItem(CURRENT_USER_KEY, playerId);
        window.localStorage.setItem(PLAYER_USER_KEY, playerId);
        updateLocal((current) => withLocalUserSession(current, playerId, session));
        return true;
      },
      joinMatch(matchId, displayName, joinSource = "direct") {
        const cleanedName = cleanDisplayName(displayName);
        if (!cleanedName) {
          throw new Error("Enter a name to join.");
        }

        updateShared((current) => {
          if (!getMatch(current, matchId)) {
            throw new Error("This match is not available.");
          }

          const now = new Date().toISOString();
          const existingProfile = getCurrentProfile(current);
          const profile =
            existingProfile?.role === "user"
              ? {
                  ...existingProfile,
                  displayName: cleanedName,
                  updatedAt: now
                }
              : createParticipantProfile(cleanedName, now);

          const profiles =
            existingProfile?.role === "user"
              ? current.profiles.map((candidate) => (candidate.id === profile.id ? profile : candidate))
              : [...current.profiles, profile];

          return {
            ...current,
            profiles,
            removedParticipants: (current.removedParticipants ?? []).filter(
              (marker) => !(marker.matchId === matchId && marker.userId === profile.id)
            ),
            participants: current.participants.some(
              (participant) => participant.matchId === matchId && participant.userId === profile.id
            )
              ? current.participants
              : [
                  ...current.participants,
                  {
                    matchId,
                    userId: profile.id,
                    joinedAt: now,
                    joinSource
                  }
                ],
            currentUserId: profile.id
          };
        });
      },
      updateCurrentDisplayName(displayName) {
        const cleanedName = cleanDisplayName(displayName);
        if (!cleanedName) {
          throw new Error("Name cannot be empty.");
        }

        updateShared((current) => {
          const profile = getCurrentProfile(current);
          if (!profile || profile.role !== "user") {
            throw new Error("Join as a participant before changing your name.");
          }

          const now = new Date().toISOString();
          return {
            ...current,
            profiles: current.profiles.map((candidate) =>
              candidate.id === profile.id
                ? {
                    ...candidate,
                    displayName: cleanedName,
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      createTournamentMatch(input) {
        assertAdmin(getCurrentProfile(state));
        const now = new Date().toISOString();
        const records = createTournamentMatchRecords(input, now, state.currentUserId);
        const createdMatchId = records.match.id;

        updateAdmin(createdMatchId, "Create match", `${records.match.teamA} vs ${records.match.teamB}`, (current) => ({
            ...current,
            activeMatchId: createdMatchId,
            activeMatchUpdatedAt: now,
            matches: [...current.matches, records.match],
            innings: [...current.innings, ...records.innings],
            balls: [...current.balls, ...records.balls],
            pointsRules: [...current.pointsRules, ...records.pointsRules],
            participants: [
              ...current.participants,
              ...current.profiles
                .filter((profile) => profile.role === "user")
                .filter(
                  (profile) =>
                    !current.participants.some(
                      (participant) => participant.matchId === createdMatchId && participant.userId === profile.id
                    )
                )
                .map((profile) => ({
                  matchId: createdMatchId,
                  userId: profile.id,
                  joinedAt: now,
                  joinSource: "direct" as const
                }))
            ]
        }));

        return createdMatchId;
      },
      deleteTournamentMatch(matchId) {
        const fallbackMatchId =
          state.activeMatchId && state.activeMatchId !== matchId
            ? state.activeMatchId
            : state.matches.find((candidate) => candidate.id !== matchId)?.id ?? matchId;
        if (fallbackMatchId === matchId) {
          throw new Error("Create another match before deleting this one.");
        }

        updateAdmin(matchId, "Delete match", "Match, balls, predictions and participants deleted.", (current) => {
          const now = new Date().toISOString();
          const inningsIds = new Set(
            current.innings.filter((candidate) => candidate.matchId === matchId).map((innings) => innings.id)
          );
          const ballIds = new Set(current.balls.filter((ball) => inningsIds.has(ball.inningsId)).map((ball) => ball.id));

          return {
            ...current,
            activeMatchId: current.activeMatchId === matchId ? fallbackMatchId : current.activeMatchId,
            activeMatchUpdatedAt: current.activeMatchId === matchId ? now : current.activeMatchUpdatedAt,
            deletedMatches: [
              ...(current.deletedMatches ?? []).filter((marker) => marker.matchId !== matchId),
              {
                matchId,
                deletedAt: now,
                deletedBy: current.currentUserId
              }
            ],
            removedParticipants: (current.removedParticipants ?? []).filter((marker) => marker.matchId !== matchId),
            matches: current.matches.filter((candidate) => candidate.id !== matchId),
            innings: current.innings.filter((candidate) => candidate.matchId !== matchId),
            balls: current.balls.filter((ball) => !inningsIds.has(ball.inningsId)),
            predictions: current.predictions.filter((prediction) => !ballIds.has(prediction.ballId)),
            pointsRules: current.pointsRules.filter((rule) => rule.matchId !== matchId),
            participants: current.participants.filter((participant) => participant.matchId !== matchId),
            presence: (current.presence ?? []).filter((entry) => entry.matchId !== matchId),
            commentaryFeed: (current.commentaryFeed ?? []).filter((entry) => entry.matchId !== matchId),
            matchSnapshots: (current.matchSnapshots ?? []).filter((snapshot) => snapshot.matchId !== matchId)
          };
        });

        return fallbackMatchId;
      },
      setActiveMatch(matchId) {
        updateAdmin(matchId, "Switch active match", "All participant screens moved to this match.", (current) => {
          const match = getMatch(current, matchId);
          if (!match) {
            throw new Error("This match is not available.");
          }

          const now = new Date().toISOString();
          const existingParticipants = new Set(
            current.participants
              .filter((participant) => participant.matchId === matchId)
              .map((participant) => participant.userId)
          );
          const carriedParticipants = current.profiles
            .filter((profile) => profile.role === "user" && !existingParticipants.has(profile.id))
            .map((profile) => ({
              matchId,
              userId: profile.id,
              joinedAt: now,
              joinSource: "direct" as const
            }));

          return {
            ...current,
            activeMatchId: matchId,
            activeMatchUpdatedAt: now,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    status: candidate.status === "upcoming" ? "live" : candidate.status,
                    updatedAt: now
                  }
                : candidate
            ),
            participants: [...current.participants, ...carriedParticipants]
          };
        });
      },
      updateMatchDetails(matchId, input) {
        updateAdmin(matchId, "Update match details", "Teams or tournament settings changed.", (current) => {
          const match = getMatch(current, matchId);
          if (!match) {
            throw new Error("This match is not available.");
          }

          const teamA = cleanTeamName(input.teamA);
          const teamB = cleanTeamName(input.teamB);
          const now = new Date().toISOString();

          const nextState = {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    teamA,
                    teamB,
                    tournamentName: cleanTournamentName(input.tournamentName),
                    predictionOversLimit: cleanOversLimit(input.predictionOversLimit),
                    updatedAt: now
                  }
                : candidate
            ),
            innings: current.innings.map((candidate) =>
              candidate.matchId !== matchId
                ? candidate
                : {
                    ...candidate,
                    battingTeam: candidate.inningsNumber === 1 ? teamA : teamB
                  }
            )
          };
          return nextState;
        });
      },
      recordPresence(matchId, surface) {
        updateShared((current) => {
          const profile = getCurrentProfile(current);
          if (!profile || !getMatch(current, matchId)) {
            return current;
          }

          const now = new Date().toISOString();
          const cutoff = Date.now() - 30000;
          const withoutCurrent = (current.presence ?? []).filter(
            (entry) =>
              new Date(entry.lastSeenAt).getTime() >= cutoff &&
              !(entry.matchId === matchId && entry.userId === profile.id && entry.surface === surface)
          );
          const nextPresence = [
            ...withoutCurrent,
            {
              matchId,
              userId: profile.id,
              role: profile.role,
              surface,
              lastSeenAt: now
            }
          ];
          const liveUsers = new Set(nextPresence.filter((entry) => entry.matchId === matchId).map((entry) => entry.userId)).size;

          return {
            ...current,
            presence: nextPresence,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    peakConcurrentUsers: Math.max(candidate.peakConcurrentUsers ?? 0, liveUsers),
                    updatedAt: candidate.updatedAt
                  }
                : candidate
            )
          };
        });
      },
      createMatchSnapshot(matchId, reason) {
        updateAdmin(matchId, "Create snapshot", reason, (current) => {
          const now = new Date().toISOString();
          return {
            ...current,
            matchSnapshots: [
              ...(current.matchSnapshots ?? []),
              createSnapshotEntry(current, matchId, reason, now)
            ].slice(-30)
          };
        });
      },
      submitPrediction(matchId, outcome) {
        updateShared((current) => {
          if (!current.connectionHealthy) {
            throw new Error("Connection lost. Retry after reconnecting.");
          }

          const match = getMatch(current, matchId);
          const ball = getCurrentBall(current, matchId);
          const profile = getCurrentProfile(current);
          const isParticipant = current.participants.some(
            (participant) => participant.matchId === matchId && participant.userId === profile?.id
          );
          if (match?.status !== "live") {
            throw new Error("Predictions are not open while the match is paused or closed.");
          }

          if (!ball || !profile || profile.role !== "user" || !isParticipant) {
            throw new Error("Join this match before predicting.");
          }

          return {
            ...current,
            predictions: upsertPredictionWhileOpen(current.predictions, ball, {
              ballId: ball.id,
              userId: profile.id,
              outcome
            })
          };
        });
      },
      openCurrentBall(matchId) {
        updateAdmin(matchId, "Open predictions", undefined, (current) => {
          const match = getMatch(current, matchId);
          if (match?.status !== "live") {
            throw new Error("Resume the match before opening predictions.");
          }

          const ball = getCurrentBall(current, matchId);
          if (!ball || ball.status !== "pending") {
            return current;
          }

          const now = new Date().toISOString();
          return {
            ...current,
            balls: current.balls.map((candidate) =>
              candidate.id === ball.id
                ? {
                    ...candidate,
                    status: "open",
                    actualOutcome: null,
                    openedAt: now,
                    lockedAt: undefined,
                    scoredAt: undefined,
                    updatedAt: now
              }
                : candidate
            )
          };
        });
      },
      lockCurrentBall(matchId) {
        updateAdmin(matchId, "Lock predictions", undefined, (current) => {
          const match = getMatch(current, matchId);
          if (match?.status !== "live") {
            throw new Error("Resume the match before locking predictions.");
          }

          const ball = getCurrentBall(current, matchId);
          if (!ball || ball.status !== "open") {
            return current;
          }

          const now = new Date().toISOString();
          return {
            ...current,
            balls: current.balls.map((candidate) =>
              candidate.id === ball.id
                ? {
                    ...candidate,
                    status: "locked",
                    lockedAt: now,
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      scoreCurrentBall(matchId, outcome) {
        updateAdmin(matchId, "Score ball", `Legal result: ${outcome}`, (current) => {
          const match = getMatch(current, matchId);
          if (match?.status !== "live") {
            throw new Error("Resume the match before scoring.");
          }

          const activeInnings = getActiveInnings(current, match);
          const ball = getCurrentBall(current, matchId);
          if (!match || !activeInnings || !ball || ball.status !== "locked") {
            return current;
          }

          const scored = scorePredictionsForBall({
            ball,
            predictions: current.predictions,
            actualOutcome: outcome,
            pointsRules: getPointsMap(current, matchId),
            scoredBy: current.currentUserId
          });
          const now = scored.ball.updatedAt;
          const next = getNextBall(ball.overNumber, ball.ballNumber);
          const shouldOpenNext =
            !isFinalPredictionBall(ball.overNumber, ball.ballNumber, match.predictionOversLimit) &&
            isInsidePredictionWindow(next.overNumber, match.predictionOversLimit);
          const existingNextBall = shouldOpenNext
            ? current.balls.find(
              (candidate) =>
                candidate.id !== ball.id &&
                candidate.inningsId === activeInnings.id &&
                candidate.overNumber === next.overNumber &&
                candidate.ballNumber === next.ballNumber &&
                candidate.status !== "scored"
              )
            : undefined;

          const nextState = {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    lastScoredBallId: ball.id,
                    updatedAt: now
                  }
                : candidate
            ),
            balls: [
              ...current.balls.map((candidate) =>
                candidate.id === ball.id
                  ? {
                      ...scored.ball,
                      resultType: "legal" as const,
                      isFreeHit: ball.isFreeHit
                    }
                  : existingNextBall?.id === candidate.id
                    ? openBallForPrediction(candidate, now)
                  : candidate
              ),
              ...(shouldOpenNext && !existingNextBall
                ? [createOpenBall(activeInnings.id, next.overNumber, next.ballNumber, now)]
                : [])
            ],
            predictions: scored.predictions
          };

          return addLegalBallCommentary(current, nextState, matchId, ball, outcome, now);
        });
      },
      scoreSpecialBall(matchId, event) {
        updateAdmin(matchId, "Score special ball", specialEventDetails(event), (current) => {
          const match = getMatch(current, matchId);
          if (match?.status !== "live") {
            throw new Error("Resume the match before scoring.");
          }

          const activeInnings = getActiveInnings(current, match);
          const ball = getCurrentBall(current, matchId);
          if (!match || !activeInnings || !ball || ball.status === "scored") {
            return current;
          }

          const now = new Date().toISOString();
          const repeatBall = isRepeatEvent(event);
          const next = repeatBall ? { overNumber: ball.overNumber, ballNumber: ball.ballNumber } : getNextBall(ball.overNumber, ball.ballNumber);
          const shouldOpenNext =
            (repeatBall || !isFinalPredictionBall(ball.overNumber, ball.ballNumber, match.predictionOversLimit)) &&
            isInsidePredictionWindow(next.overNumber, match.predictionOversLimit);
          const existingNextBall = shouldOpenNext
            ? current.balls.find(
              (candidate) =>
                candidate.id !== ball.id &&
                candidate.inningsId === activeInnings.id &&
                candidate.overNumber === next.overNumber &&
                candidate.ballNumber === next.ballNumber &&
                candidate.status !== "scored"
              )
            : undefined;
          const completedBall: Ball = {
            ...ball,
            status: "scored",
            actualOutcome: null,
            resultType: event,
            scoredAt: now,
            updatedAt: now,
            scoredBy: current.currentUserId
          };
          const nextBall = repeatBall
            ? createOpenBall(activeInnings.id, next.overNumber, next.ballNumber, now, {
                id: createRepeatedBallId(ball, now),
                repeatOfBallId: ball.id,
                isFreeHit: event === "no_ball"
              })
            : createOpenBall(activeInnings.id, next.overNumber, next.ballNumber, now);

          const nextState = {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    lastScoredBallId: ball.id,
                    updatedAt: now
                  }
                : candidate
            ),
            balls: [
              ...current.balls.map((candidate) => {
                if (candidate.id === ball.id) {
                  return completedBall;
                }

                if (existingNextBall?.id === candidate.id) {
                  return openBallForPrediction(
                    {
                      ...candidate,
                      repeatOfBallId: repeatBall ? candidate.repeatOfBallId ?? ball.id : candidate.repeatOfBallId,
                      isFreeHit: repeatBall ? candidate.isFreeHit || event === "no_ball" : candidate.isFreeHit
                    },
                    now
                  );
                }

                return candidate;
              }),
              ...(shouldOpenNext && !existingNextBall ? [nextBall] : [])
            ],
            predictions: current.predictions.map((prediction) =>
              prediction.ballId === ball.id
                ? {
                    ...prediction,
                    isCorrect: null,
                    pointsAwarded: 0,
                    updatedAt: now
                  }
                : prediction
            )
          };

          return withCommentary(
            nextState,
            matchId,
            ball.id,
            [
              {
                message: `Over ${ball.overNumber}.${ball.ballNumber} - ${eventLabel(event)}.`,
                tone: event === "three" ? "result" : "warning"
              },
              {
                message: repeatBall ? "No prediction points awarded. Ball will be repeated." : "No prediction points awarded for this event.",
                tone: "info"
              }
            ],
            now
          );
        });
      },
      correctOutcome(matchId, ballId, outcome) {
        updateAdmin(matchId, "Correct result", `Corrected to ${outcome}`, (current) => {
          const ball = current.balls.find((candidate) => candidate.id === ballId);
          if (!ball || ball.status !== "scored") {
            return current;
          }

          const scored = scorePredictionsForBall({
            ball,
            predictions: current.predictions,
            actualOutcome: outcome,
            pointsRules: getPointsMap(current, matchId),
            scoredBy: current.currentUserId
          });
          const now = scored.ball.updatedAt;

          return {
            ...current,
            balls: current.balls.map((candidate) =>
              candidate.id === ballId
                ? {
                    ...scored.ball,
                    resultType: "legal" as const
                  }
                : candidate
            ),
            predictions: scored.predictions,
            matchSnapshots: [
              ...(current.matchSnapshots ?? []),
              createSnapshotEntry(current, matchId, "Before result correction", now)
            ].slice(-30)
          };
        });
      },
      setActiveInnings(matchId, inningsNumber) {
        updateAdmin(matchId, "Set active innings", `Innings ${inningsNumber}`, (current) => {
          const match = getMatch(current, matchId);
          const innings = current.innings.find(
            (candidate) => candidate.matchId === matchId && candidate.inningsNumber === inningsNumber
          );
          if (!match || !innings) {
            return current;
          }

          const balls = getBallsForInnings(current, innings);
          const now = new Date().toISOString();
          return {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    activeInningsNumber: inningsNumber,
                    lastScoredBallId: undefined,
                    updatedAt: now
                  }
                : candidate
            ),
            balls:
              balls.length > 0
                ? current.balls
                : [...current.balls, createPendingBall(innings.id, 0, 1, now)]
          };
        });
      },
      undoLastAction(matchId) {
        updateShared((current) => {
          assertAdmin(getCurrentProfile(current));
          const undoEntry = (current.undoStack ?? []).find((entry) => entry.matchId === matchId);
          if (!undoEntry) {
            return current;
          }

          const restored = normalizeState(JSON.parse(undoEntry.snapshot) as AppState);
          const now = new Date().toISOString();
          const actor = getCurrentProfile(current);
          return normalizeState({
            ...restored,
            currentUserId: current.currentUserId,
            connectionHealthy: true,
            undoStack: (current.undoStack ?? []).filter((entry) => entry.id !== undoEntry.id),
            auditLog: [
              ...(restored.auditLog ?? []),
              {
                id: `audit-${randomIdPart()}-${Date.now().toString(36)}`,
                matchId,
                actorId: current.currentUserId,
                actorName: actor?.displayName ?? "Admin",
                action: "Undo last action",
                details: `Reverted: ${undoEntry.action}`,
                createdAt: now
              }
            ]
          });
        }, "replace");
      },
      reopenCurrentBall(matchId) {
        updateAdmin(matchId, "Reopen predictions", "Accidentally locked predictions reopened.", (current) => {
          const ball = getCurrentBall(current, matchId);
          if (!ball || ball.status !== "locked") {
            return current;
          }

          const now = new Date().toISOString();
          return {
            ...current,
            balls: current.balls.map((candidate) =>
              candidate.id === ball.id
                ? {
                    ...candidate,
                    status: "open",
                    lockedAt: undefined,
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      markCurrentBallFreeHit(matchId) {
        updateAdmin(matchId, "Mark free hit", "Current ball marked as a free hit.", (current) => {
          const ball = getCurrentBall(current, matchId);
          if (!ball || ball.status === "scored") {
            return current;
          }

          const now = new Date().toISOString();
          return {
            ...current,
            balls: current.balls.map((candidate) =>
              candidate.id === ball.id
                ? {
                    ...candidate,
                    isFreeHit: true,
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      pauseMatch(matchId) {
        updateAdmin(matchId, "Pause match", undefined, (current) => {
          const now = new Date().toISOString();
          return {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    status: "paused",
                    pausedAt: now,
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      resumeMatch(matchId) {
        updateAdmin(matchId, "Resume match", undefined, (current) => {
          const now = new Date().toISOString();
          return {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    status: "live",
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      correctCurrentBallNumber(matchId, overNumber, ballNumber) {
        updateAdmin(matchId, "Correct ball number", `${overNumber}.${ballNumber}`, (current) => {
          const match = getMatch(current, matchId);
          const ball = getCurrentBall(current, matchId);
          if (!match || !ball || ball.status === "scored") {
            return current;
          }

          const normalizedOver = cleanBallNumberInput(overNumber, ball.overNumber, 0, match.predictionOversLimit - 1);
          const normalizedBall = cleanBallNumberInput(ballNumber, ball.ballNumber, 1, 6);
          const targetBall = current.balls.find(
            (candidate) =>
              candidate.id !== ball.id &&
              candidate.inningsId === ball.inningsId &&
              candidate.overNumber === normalizedOver &&
              candidate.ballNumber === normalizedBall &&
              candidate.status !== "scored"
          );
          const currentHasPredictions = current.predictions.some((prediction) => prediction.ballId === ball.id);
          const targetHasPredictions = targetBall
            ? current.predictions.some((prediction) => prediction.ballId === targetBall.id)
            : false;

          if (targetBall && currentHasPredictions && targetHasPredictions) {
            throw new Error("Both balls already have predictions. Cancel one ball before switching.");
          }

          const now = new Date().toISOString();
          const useTargetBall = Boolean(targetBall && targetHasPredictions && !currentHasPredictions);
          const activeStatus = ball.status === "locked" || targetBall?.status === "locked" ? "locked" : "open";
          const activateBall = (candidate: Ball, nextOver = candidate.overNumber, nextBallNumber = candidate.ballNumber) => {
            const prepared = {
              ...candidate,
              overNumber: nextOver,
              ballNumber: nextBallNumber,
              actualOutcome: null
            };

            if (activeStatus === "locked") {
              return {
                ...prepared,
                status: "locked" as const,
                updatedAt: now
              };
            }

            return openBallForPrediction(prepared, now);
          };

          return {
            ...current,
            balls: current.balls
              .filter((candidate) => {
                if (useTargetBall && candidate.id === ball.id) {
                  return false;
                }

                if (!useTargetBall && targetBall && candidate.id === targetBall.id && !targetHasPredictions) {
                  return false;
                }

                return true;
              })
              .map((candidate) => {
                if (useTargetBall && candidate.id === targetBall?.id) {
                  return activateBall(candidate);
                }

                if (!useTargetBall && candidate.id === ball.id) {
                  return activateBall(candidate, normalizedOver, normalizedBall);
                }

                return candidate;
              })
          };
        });
      },
      endInningsEarly(matchId) {
        updateAdmin(matchId, "End innings early", undefined, (current) => {
          const match = getMatch(current, matchId);
          if (!match) {
            return current;
          }

          const now = new Date().toISOString();
          const currentBall = getCurrentBall(current, matchId);
          const nextInnings = current.innings.find(
            (candidate) => candidate.matchId === matchId && candidate.inningsNumber === 2
          );
          const nextInningsHasBall = current.balls.some((ball) => ball.inningsId === nextInnings?.id);

          return {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    status: match.activeInningsNumber === 2 ? "completed" : "live",
                    activeInningsNumber: match.activeInningsNumber === 1 ? 2 : candidate.activeInningsNumber,
                    completedAt: match.activeInningsNumber === 2 ? now : candidate.completedAt,
                    lastScoredBallId: currentBall?.status === "scored" ? currentBall.id : candidate.lastScoredBallId,
                    updatedAt: now
                  }
                : candidate
            ),
            balls: [
              ...current.balls.map((ball) =>
                currentBall && ball.id === currentBall.id && ball.status !== "scored"
                  ? {
                      ...ball,
                      status: "scored" as const,
                      actualOutcome: null,
                      resultType: "cancelled" as const,
                      scoredAt: now,
                      updatedAt: now,
                      scoredBy: current.currentUserId
                    }
                  : ball
              ),
              ...(match.activeInningsNumber === 1 && nextInnings && !nextInningsHasBall
                ? [createPendingBall(nextInnings.id, 0, 1, now)]
                : [])
            ]
          };
        });
      },
      abandonMatch(matchId) {
        updateAdmin(matchId, "Abandon match", undefined, (current) => {
          const now = new Date().toISOString();
          return {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    status: "abandoned",
                    abandonedAt: now,
                    updatedAt: now
                  }
                : candidate
            )
          };
        });
      },
      clearMatchData(matchId, options) {
        updateAdmin(matchId, "Clear match data", options?.clearParticipants ? "Cleared balls, scores and participants." : "Cleared balls and scores.", (current) => {
          const match = getMatch(current, matchId);
          const inningsForMatch = current.innings.filter((candidate) => candidate.matchId === matchId);
          const firstInnings = inningsForMatch.find((candidate) => candidate.inningsNumber === 1);
          if (!match || !firstInnings) {
            return current;
          }

          const now = new Date().toISOString();
          const inningsIds = new Set(inningsForMatch.map((candidate) => candidate.id));
          const matchBallIds = new Set(
            current.balls.filter((ball) => inningsIds.has(ball.inningsId)).map((ball) => ball.id)
          );
          const removedParticipants = options?.clearParticipants
            ? [
                ...(current.removedParticipants ?? []).filter((marker) => marker.matchId !== matchId),
                ...current.participants
                  .filter((participant) => participant.matchId === matchId)
                  .map((participant) => ({
                    matchId,
                    userId: participant.userId,
                    removedAt: now,
                    removedBy: current.currentUserId
                  }))
              ]
            : current.removedParticipants ?? [];

          return {
            ...current,
            matches: current.matches.map((candidate) =>
              candidate.id === matchId
                ? {
                    ...candidate,
                    status: "live",
                    activeInningsNumber: 1,
                    lastScoredBallId: undefined,
                    updatedAt: now
                  }
                : candidate
            ),
            balls: [
              ...current.balls.filter((ball) => !inningsIds.has(ball.inningsId)),
              createPendingBall(firstInnings.id, 0, 1, now)
            ],
            predictions: current.predictions.filter((prediction) => !matchBallIds.has(prediction.ballId)),
            participants: options?.clearParticipants
              ? current.participants.filter((participant) => participant.matchId !== matchId)
              : current.participants,
            removedParticipants
          };
        });
      },
      removeParticipant(matchId, userId) {
        updateAdmin(matchId, "Remove participant", userId, (current) => {
          const inningsIds = new Set(
            current.innings.filter((candidate) => candidate.matchId === matchId).map((candidate) => candidate.id)
          );
          const matchBallIds = new Set(
            current.balls.filter((ball) => inningsIds.has(ball.inningsId)).map((ball) => ball.id)
          );

          return {
            ...current,
            removedParticipants: [
              ...(current.removedParticipants ?? []).filter(
                (marker) => !(marker.matchId === matchId && marker.userId === userId)
              ),
              {
                matchId,
                userId,
                removedAt: new Date().toISOString(),
                removedBy: current.currentUserId
              }
            ],
            participants: current.participants.filter(
              (participant) => !(participant.matchId === matchId && participant.userId === userId)
            ),
            predictions: current.predictions.filter(
              (prediction) => !(prediction.userId === userId && matchBallIds.has(prediction.ballId))
            )
          };
        });
      },
      resetDemo() {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
        window.localStorage.removeItem(CURRENT_USER_KEY);
        window.localStorage.removeItem(CURRENT_SESSION_KEY);
        window.localStorage.removeItem(PLAYER_USER_KEY);
        const normalizedDemo = normalizeState(initialDemoState);
        setState(normalizedDemo);
        syncSharedState(normalizedDemo, "replace");
      },
      toggleConnection() {
        updateLocal((current) => ({
          ...current,
          connectionHealthy: !current.connectionHealthy
        }));
      }
    };
  }, [hydrated, state]);

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState must be used inside AppStateProvider.");
  }

  return context;
}
