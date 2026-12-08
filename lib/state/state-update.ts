import type { AppState } from "@/types/domain";

const requiredCollections = ["profiles", "matches", "innings", "balls", "predictions", "pointsRules", "participants"] as const;
const optionalCollections = [
  "auditLog",
  "undoStack",
  "presence",
  "commentaryFeed",
  "matchSnapshots",
  "deletedMatches",
  "removedParticipants"
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isRecordArray(value: unknown): boolean {
  return Array.isArray(value) && value.every(isRecord);
}

export function readStateUpdate(value: unknown): { state: AppState; mode: "replace" | "merge" } | null {
  if (!isRecord(value) || !isRecord(value.state)) {
    return null;
  }

  const { state, mode = "merge" } = value;
  if (
    (mode !== "replace" && mode !== "merge") ||
    typeof state.activeMatchId !== "string" ||
    !requiredCollections.every((key) => isRecordArray(state[key])) ||
    !optionalCollections.every((key) => state[key] === undefined || isRecordArray(state[key]))
  ) {
    return null;
  }

  return { state: state as AppState, mode };
}
