import type { AppState, DeletedMatchMarker, RemovedParticipantMarker } from "@/types/domain";

function timestamp(value: string | undefined) {
  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function latestDeletedMatches(
  currentItems: DeletedMatchMarker[] = [],
  incomingItems: DeletedMatchMarker[] = []
) {
  const map = new Map<string, DeletedMatchMarker>();
  for (const item of [...currentItems, ...incomingItems]) {
    const existing = map.get(item.matchId);
    if (!existing || timestamp(item.deletedAt) >= timestamp(existing.deletedAt)) {
      map.set(item.matchId, item);
    }
  }

  return Array.from(map.values());
}

function latestRemovedParticipants(
  currentItems: RemovedParticipantMarker[] = [],
  incomingItems: RemovedParticipantMarker[] = []
) {
  const map = new Map<string, RemovedParticipantMarker>();
  for (const item of [...currentItems, ...incomingItems]) {
    const key = `${item.matchId}:${item.userId}`;
    const existing = map.get(key);
    if (!existing || timestamp(item.removedAt) >= timestamp(existing.removedAt)) {
      map.set(key, item);
    }
  }

  return Array.from(map.values());
}

export function mergeDeletionMarkers(current: Partial<AppState>, incoming: Partial<AppState>) {
  const deletedMatches = latestDeletedMatches(current.deletedMatches, incoming.deletedMatches);
  const deletedMatchIds = new Set(deletedMatches.map((item) => item.matchId));
  const removedParticipants = latestRemovedParticipants(current.removedParticipants, incoming.removedParticipants).filter(
    (item) => !deletedMatchIds.has(item.matchId)
  );

  return {
    deletedMatches,
    removedParticipants
  };
}

function fallbackActiveMatchId(state: AppState, deletedMatchIds: Set<string>) {
  return (
    state.matches.find((match) => match.id === state.activeMatchId && !deletedMatchIds.has(match.id))?.id ??
    state.matches.find((match) => match.status === "live" && !deletedMatchIds.has(match.id))?.id ??
    state.matches.find((match) => !deletedMatchIds.has(match.id))?.id ??
    ""
  );
}

export function applyDeletionMarkers(
  state: AppState,
  markers: Partial<Pick<AppState, "deletedMatches" | "removedParticipants">> = state
): AppState {
  const deletedMatches = markers.deletedMatches ?? state.deletedMatches ?? [];
  const deletedMatchIds = new Set(deletedMatches.map((item) => item.matchId));
  const removedParticipants = (markers.removedParticipants ?? state.removedParticipants ?? []).filter(
    (item) => !deletedMatchIds.has(item.matchId)
  );
  const removedParticipantKeys = new Set(removedParticipants.map((item) => `${item.matchId}:${item.userId}`));
  const matches = state.matches.filter((match) => !deletedMatchIds.has(match.id));
  const innings = state.innings.filter((inningsItem) => !deletedMatchIds.has(inningsItem.matchId));
  const inningsById = new Map(innings.map((inningsItem) => [inningsItem.id, inningsItem]));
  const balls = state.balls.filter((ball) => inningsById.has(ball.inningsId));
  const ballIds = new Set(balls.map((ball) => ball.id));
  const ballMatchIds = new Map(balls.map((ball) => [ball.id, inningsById.get(ball.inningsId)?.matchId ?? ""]));
  const activeMatchId = fallbackActiveMatchId({ ...state, matches }, deletedMatchIds);

  return {
    ...state,
    activeMatchId,
    matches,
    innings,
    balls,
    predictions: state.predictions.filter((prediction) => {
      if (!ballIds.has(prediction.ballId)) {
        return false;
      }

      const matchId = ballMatchIds.get(prediction.ballId);
      return !matchId || !removedParticipantKeys.has(`${matchId}:${prediction.userId}`);
    }),
    pointsRules: state.pointsRules.filter((rule) => !deletedMatchIds.has(rule.matchId)),
    participants: state.participants.filter(
      (participant) =>
        !deletedMatchIds.has(participant.matchId) &&
        !removedParticipantKeys.has(`${participant.matchId}:${participant.userId}`)
    ),
    presence: (state.presence ?? []).filter(
      (entry) => !deletedMatchIds.has(entry.matchId) && !removedParticipantKeys.has(`${entry.matchId}:${entry.userId}`)
    ),
    commentaryFeed: (state.commentaryFeed ?? []).filter((entry) => !deletedMatchIds.has(entry.matchId)),
    matchSnapshots: (state.matchSnapshots ?? []).filter((snapshot) => !deletedMatchIds.has(snapshot.matchId)),
    deletedMatches,
    removedParticipants
  };
}
