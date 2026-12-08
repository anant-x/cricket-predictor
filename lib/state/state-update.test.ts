import { describe, expect, it } from "vitest";
import { initialDemoState } from "@/lib/demo-data";
import { readStateUpdate } from "./state-update";

describe("shared state update parsing", () => {
  it("defaults a well-formed snapshot to merge", () => {
    expect(readStateUpdate({ state: initialDemoState })).toEqual({ state: initialDemoState, mode: "merge" });
  });

  it("preserves an explicit replace mode for the route to authorize", () => {
    expect(readStateUpdate({ state: initialDemoState, mode: "replace" })?.mode).toBe("replace");
  });

  it("rejects invalid modes and collection shapes", () => {
    expect(readStateUpdate({ state: initialDemoState, mode: "other" })).toBeNull();
    expect(readStateUpdate({ state: { ...initialDemoState, matches: null } })).toBeNull();
  });
});
