import { describe, expect, it } from "vitest";
import { formatBall, getNextBall, isFinalPredictionBall } from "@/lib/cricket/balls";

describe("ball numbering", () => {
  it("advances 0.6 to 1.1", () => {
    expect(getNextBall(0, 6)).toEqual({ overNumber: 1, ballNumber: 1 });
  });

  it("keeps normal balls in the same over", () => {
    expect(getNextBall(4, 2)).toEqual({ overNumber: 4, ballNumber: 3 });
  });

  it("treats 9.6 as the final ball for a 10-over limit", () => {
    expect(formatBall(9, 6)).toBe("9.6");
    expect(isFinalPredictionBall(9, 6, 10)).toBe(true);
    expect(isFinalPredictionBall(10, 1, 10)).toBe(false);
  });
});
