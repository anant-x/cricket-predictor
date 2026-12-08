import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialDemoState } from "@/lib/demo-data";

const mocked = vi.hoisted(() => ({
  createClient: vi.fn(),
  load: vi.fn(),
  write: vi.fn()
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServiceClient: mocked.createClient
}));

import { getSharedState, replaceSharedState } from "./shared-state";

describe("shared state persistence", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocked.createClient.mockReturnValue({
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: mocked.load }) }),
        upsert: mocked.write
      })
    });
    mocked.load.mockResolvedValue({ data: { state: initialDemoState }, error: null });
    mocked.write.mockResolvedValue({ error: null });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("keeps demo state available without using a database when no persistent credentials are set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);
    await expect(getSharedState()).resolves.toMatchObject({ activeMatchId: initialDemoState.activeMatchId });
    expect(mocked.createClient).not.toHaveBeenCalled();
  });

  it("does not serve demo state when the configured service client is unavailable", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://storage.example.test");
    mocked.createClient.mockImplementation(() => { throw new Error("No service-role key configured."); });
    await expect(getSharedState()).rejects.toThrow("No service-role key configured.");
  });

  it("does not report a saved update when persistent storage rejects the write", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://storage.example.test");
    mocked.write.mockResolvedValue({ error: new Error("write rejected") });
    await expect(replaceSharedState(initialDemoState, "merge")).rejects.toThrow("Could not persist shared state.");
  });

  it("seeds a missing snapshot without replacing a concurrent initializer's result", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://storage.example.test");
    mocked.load.mockResolvedValueOnce({ data: null, error: null });
    await expect(getSharedState()).resolves.toMatchObject({ activeMatchId: initialDemoState.activeMatchId });
    expect(mocked.write).toHaveBeenCalledWith(
      expect.objectContaining({ id: "boundary-battle-state" }),
      { onConflict: "id", ignoreDuplicates: true }
    );
    expect(mocked.load).toHaveBeenCalledTimes(2);
  });
});
