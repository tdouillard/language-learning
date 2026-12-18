import { describe, expect, it } from "vitest";
import { fingerprint, planAudio } from "../../tools/audio/plan";
import { readConfig } from "../../tools/audio/piper";

const lx = [
  { concept: "food.apple", lemma: "Apfel", audio: "auto" },
  { concept: "food.bread", lemma: "Brot", audio: "auto" },
  { concept: "food.milk", lemma: "Milch", audio: "milk.ogg" },
  { concept: "food.egg", lemma: "Ei" },
];

describe("planAudio", () => {
  it("plans only 'auto' lexemes that have no file", () => {
    const plan = planAudio(lx, "v", {}, () => false);
    expect(plan.jobs.map((j) => [j.concept, j.reason])).toEqual([
      ["food.apple", "missing"],
      ["food.bread", "missing"],
    ]);
  });
  it("skips clips whose file exists and fingerprint matches", () => {
    const manifest = { "food.apple": fingerprint("v", "Apfel"), "food.bread": fingerprint("v", "Brot") };
    expect(planAudio(lx, "v", manifest, () => true)).toEqual({ jobs: [], upToDate: 2 });
  });
  it("regenerates when the text or the voice changed, or the manifest lacks it", () => {
    const manifest = { "food.apple": fingerprint("old", "Apfel") };
    const plan = planAudio(lx, "v", manifest, () => true);
    expect(plan.jobs.map((j) => [j.concept, j.reason])).toEqual([
      ["food.apple", "changed"],
      ["food.bread", "changed"],
    ]);
  });
  it("treats a manifest entry without a file as missing", () => {
    const manifest = { "food.apple": fingerprint("v", "Apfel") };
    const plan = planAudio(lx, "v", manifest, (c) => c !== "food.apple");
    expect(plan.jobs[0]).toMatchObject({ concept: "food.apple", reason: "missing" });
  });
  it("ignores duplicate concepts", () => {
    expect(planAudio([lx[0]!, lx[0]!], "v", {}, () => false).jobs).toHaveLength(1);
  });
});

describe("readConfig", () => {
  it("reports every missing variable", () => {
    const { config, problems } = readConfig({});
    expect(config).toBeUndefined();
    expect(problems).toHaveLength(2);
  });
});
