import { describe, expect, it } from "vitest";
import { learningConfig } from "../../src/learning/config";
import { OPEN_TIER, allowedTiers } from "../../src/learning/tiers";

describe("allowedTiers", () => {
  it("opens only the recognise tier to a fresh learner", () => {
    expect(allowedTiers(0)).toEqual([OPEN_TIER]);
    expect(OPEN_TIER).toBe("recognise");
  });
  it("opens recall and judge at their configured mastery thresholds", () => {
    const { recall, judge } = learningConfig.tiers;
    expect(allowedTiers(recall - 0.01)).toEqual(["recognise"]);
    expect(allowedTiers(recall)).toEqual(["recognise", "recall"]);
    expect(allowedTiers(judge - 0.01)).toEqual(["recognise", "recall"]);
    expect(allowedTiers(judge)).toEqual(["recognise", "recall", "judge"]);
    expect(allowedTiers(1)).toEqual(["recognise", "recall", "judge"]);
  });
  it("uses the thresholds it is given", () => {
    const cfg = { ...learningConfig, tiers: { recall: 0.5, judge: 0.9 } };
    expect(allowedTiers(0.5, cfg)).toEqual(["recognise", "recall"]);
    expect(allowedTiers(0.9, cfg)).toEqual(["recognise", "recall", "judge"]);
  });
  it("keeps the shipped thresholds ordered and within 0..1", () => {
    const { recall, judge } = learningConfig.tiers;
    expect(recall).toBeGreaterThan(0);
    expect(recall).toBeLessThanOrEqual(judge);
    expect(judge).toBeLessThanOrEqual(1);
  });
});
