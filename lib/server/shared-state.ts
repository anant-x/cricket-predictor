import "server-only";
import { initialDemoState } from "@/lib/demo-data";
import { createSupabaseStateClient } from "@/lib/supabase/server";
import { applyDeletionMarkers, mergeDeletionMarkers } from "@/lib/state/deletions";
import { repairScoredPredictionPoints } from "@/lib/state/scored-points";
import type {
  AppState,
  AuditLogEntry,
  Ball,
  CommentaryEntry,
  Match,
  MatchSnapshot,
  Prediction,
  PresenceEntry,
  Profile,
  RemovedParticipantMarker,
  UndoSnapshot
} from "@/types/domain";

const globalForState = globalThis as typeof globalThis & {
  boundaryBattleState?: AppState;
  boundaryBattleSupabaseRetryAt?: number;
};
const STATE_ROW_ID = "boundary-battle-state";
const SUPABASE_RETRY_MS = 30000;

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
      status: match.status ?? "live"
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

function latestById<T extends { id: string }>(
  currentItems: T[],
  incomingItems: T[],
  getUpdatedAt: (item: T) => string | undefined
) {
  const map = new Map<string, T>();

  for (const item of currentItems) {
    map.set(item.id, item);
  }

  for (const item of incomingItems) {
    const existing = map.get(item.id);
    if (!existing || timestamp(getUpdatedAt(item)) >= timestamp(getUpdatedAt(existing))) {
      map.set(item.id, item);
    }
  }

  return Array.from(map.values());
}

function uniqueById<T extends { id: string }>(currentItems: T[], incomingItems: T[]) {
  const map = new Map<string, T>();
  for (const item of currentItems) {
    map.set(item.id, item);
  }
  for (const item of incomingItems) {
    map.set(item.id, item);
  }

  return Array.from(map.values());
}

function mergeParticipants(current: AppState, incoming: AppState) {
  const map = new Map<string, AppState["participants"][number]>();
  for (const participant of current.participants) {
    map.set(`${participant.matchId}:${participant.userId}`, participant);
  }

  for (const participant of incoming.participants) {
    const key = `${participant.matchId}:${participant.userId}`;
    const existing = map.get(key);
    map.set(key, {
      ...participant,
      joinedAt:
        existing && timestamp(existing.joinedAt) <= timestamp(participant.joinedAt)
          ? existing.joinedAt
          : participant.joinedAt,
      joinSource: participant.joinSource ?? existing?.joinSource
    });
  }

  return Array.from(map.values());
}

function mergeRemovedParticipantMarkers(current: AppState, incoming: AppState): RemovedParticipantMarker[] {
  return mergeDeletionMarkers(current, incoming).removedParticipants;
}

function mergePresence(current: PresenceEntry[], incoming: PresenceEntry[]) {
  const cutoff = Date.now() - 30000;
  const map = new Map<string, PresenceEntry>();
  for (const entry of [...current, ...incoming]) {
    if (timestamp(entry.lastSeenAt) < cutoff) {
      continue;
    }

    const key = `${entry.matchId}:${entry.userId}:${entry.surface}`;
    const existing = map.get(key);
    if (!existing || timestamp(entry.lastSeenAt) >= timestamp(existing.lastSeenAt)) {
      map.set(key, entry);
    }
  }

  return Array.from(map.values());
}

function mergePointsRules(current: AppState, incoming: AppState) {
  const map = new Map<string, AppState["pointsRules"][number]>();
  for (const rule of current.pointsRules) {
    map.set(`${rule.matchId}:${rule.outcome}`, rule);
  }
  for (const rule of incoming.pointsRules) {
    map.set(`${rule.matchId}:${rule.outcome}`, rule);
  }

  return Array.from(map.values());
}

function keepValidPredictions(predictions: Prediction[], balls: Ball[]) {
  const ballMap = new Map(balls.map((ball) => [ball.id, ball]));

  return predictions.filter((prediction) => {
    const ball = ballMap.get(prediction.ballId);
    if (!ball) {
      return false;
    }

    if ((ball.status === "locked" || ball.status === "scored") && ball.lockedAt) {
      if (prediction.isCorrect !== null) {
        return true;
      }

      return timestamp(prediction.updatedAt) <= timestamp(ball.lockedAt);
    }

    return true;
  });
}

function mergeForSharedStore(currentState: AppState, incomingState: AppState) {
  const current = toSharedState(currentState);
  const incoming = toSharedState(incomingState);
  const deletionMarkers = mergeDeletionMarkers(current, incoming);
  const removedParticipantKeys = new Set(
    mergeRemovedParticipantMarkers(current, incoming).map((item) => `${item.matchId}:${item.userId}`)
  );
  const matches = latestById<Match>(current.matches, incoming.matches, (match) => match.updatedAt);
  const incomingActiveIsNewer =
    incoming.activeMatchId === current.activeMatchId ||
    timestamp(incoming.activeMatchUpdatedAt) > timestamp(current.activeMatchUpdatedAt);
  const activeCandidate = incomingActiveIsNewer ? incoming.activeMatchId : current.activeMatchId;
  const activeMatchId =
    matches.find((match) => match.id === activeCandidate)?.id ??
    matches.find((match) => match.status === "live")?.id ??
    matches[0]?.id ??
    "";
  const balls = latestById<Ball>(current.balls, incoming.balls, (ball) => ball.updatedAt);
  const predictions = keepValidPredictions(
    latestById<Prediction>(current.predictions, incoming.predictions, (prediction) => prediction.updatedAt),
    balls
  );
  const profiles = latestById<Profile>(current.profiles, incoming.profiles, (profile) => profile.updatedAt);
  const auditLog = uniqueById<AuditLogEntry>(current.auditLog, incoming.auditLog)
    .sort((left, right) => timestamp(left.createdAt) - timestamp(right.createdAt))
    .slice(-200);
  const undoStack = uniqueById<UndoSnapshot>(current.undoStack, incoming.undoStack)
    .sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt))
    .slice(0, 12);
  const commentaryFeed = uniqueById<CommentaryEntry>(current.commentaryFeed, incoming.commentaryFeed)
    .sort((left, right) => timestamp(left.createdAt) - timestamp(right.createdAt))
    .slice(-80);
  const matchSnapshots = uniqueById<MatchSnapshot>(current.matchSnapshots, incoming.matchSnapshots)
    .sort((left, right) => timestamp(left.createdAt) - timestamp(right.createdAt))
    .slice(-30);

  return toSharedState(applyDeletionMarkers({
    ...incoming,
    activeMatchId,
    activeMatchUpdatedAt: incomingActiveIsNewer ? incoming.activeMatchUpdatedAt : current.activeMatchUpdatedAt,
    profiles,
    matches,
    innings: uniqueById(current.innings, incoming.innings),
    balls,
    predictions: predictions.filter((prediction) => {
      const ball = balls.find((candidate) => candidate.id === prediction.ballId);
      const innings = ball ? [...current.innings, ...incoming.innings].find((candidate) => candidate.id === ball.inningsId) : undefined;
      return !innings || !removedParticipantKeys.has(`${innings.matchId}:${prediction.userId}`);
    }),
    pointsRules: mergePointsRules(current, incoming),
    participants: mergeParticipants(current, incoming),
    auditLog,
    undoStack,
    presence: mergePresence(current.presence, incoming.presence),
    commentaryFeed,
    matchSnapshots,
    deletedMatches: deletionMarkers.deletedMatches,
    removedParticipants: deletionMarkers.removedParticipants
  }, deletionMarkers));
}

function getMemoryState() {
  if (!globalForState.boundaryBattleState) {
    globalForState.boundaryBattleState = toSharedState(initialDemoState);
  } else {
    globalForState.boundaryBattleState = toSharedState(globalForState.boundaryBattleState);
  }

  return globalForState.boundaryBattleState;
}

function canUseSupabaseStateStore() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  );
}

function canAttemptSupabaseStateStore() {
  return !globalForState.boundaryBattleSupabaseRetryAt || Date.now() >= globalForState.boundaryBattleSupabaseRetryAt;
}

function markSupabaseStateStoreUnavailable() {
  globalForState.boundaryBattleSupabaseRetryAt = Date.now() + SUPABASE_RETRY_MS;
}

export async function getSharedState() {
  const memoryState = getMemoryState();
  if (!canUseSupabaseStateStore() || !canAttemptSupabaseStateStore()) {
    return memoryState;
  }

  try {
    const supabase = createSupabaseStateClient() as any;
    const { data, error } = await supabase
      .from("app_state_snapshots")
      .select("state")
      .eq("id", STATE_ROW_ID)
      .maybeSingle();

    if (error) {
      markSupabaseStateStoreUnavailable();
      return memoryState;
    }

    if (data?.state) {
      globalForState.boundaryBattleState = mergeForSharedStore(memoryState, data.state as AppState);
      return globalForState.boundaryBattleState;
    }

    const { error: upsertError } = await supabase.from("app_state_snapshots").upsert({
      id: STATE_ROW_ID,
      state: memoryState
    });
    if (upsertError) {
      markSupabaseStateStoreUnavailable();
    }
    return memoryState;
  } catch {
    markSupabaseStateStoreUnavailable();
    return memoryState;
  }
}

export async function replaceSharedState(state: AppState, mode: "replace" | "merge" = "replace") {
  const currentState = mode === "merge" ? await getSharedState() : getMemoryState();
  const nextState =
    mode === "merge"
      ? mergeForSharedStore(currentState, state)
      : toSharedState(applyDeletionMarkers(toSharedState(state), mergeDeletionMarkers(currentState, state)));
  globalForState.boundaryBattleState = nextState;
  if (canUseSupabaseStateStore() && canAttemptSupabaseStateStore()) {
    try {
      const supabase = createSupabaseStateClient() as any;
      const { error } = await supabase.from("app_state_snapshots").upsert({
        id: STATE_ROW_ID,
        state: globalForState.boundaryBattleState,
        updated_at: new Date().toISOString()
      });
      if (error) {
        markSupabaseStateStoreUnavailable();
      }
    } catch {
      markSupabaseStateStoreUnavailable();
      return globalForState.boundaryBattleState;
    }
  }

  return globalForState.boundaryBattleState;
}
