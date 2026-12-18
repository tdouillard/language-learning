import { describe, expect, it } from "vitest";
import { eligibleGames, pickNextGame, pickSessionGames, rankGames } from "../../src/learning/recommender";
import type { GamePrefs, RecommendInput } from "../../src/learning/recommender";
import { seededRng } from "../../src/learning/rng";
import type { GameMeta } from "../../src/learning/types";

const games: GameMeta[] = [
  { id: "g1", theme: "arcade", mechanic: "shooter", skills: ["vocab"], durationSec: 90 },
  { id: "g2", theme: "arcade", mechanic: "runner", skills: ["gender"], durationSec: 90 },
  { id: "g3", theme: "kitchen", mechanic: "sort-bins", skills: ["gender"], durationSec: [60, 120] },
  { id: "g4", theme: "thriller", mechanic: "dials", skills: ["spelling"], durationSec: 60 },
  { id: "g5", theme: "comics", mechanic: "builder", skills: ["conjugation", "spelling"], durationSec: 60 },
];
const basePrefs: GamePrefs = {
  mode: "recommended",
  preferredMechanics: [],
  preferredSkills: [],
  disabledThemes: [],
  disabledGames: [],
};
const input = (over: Partial<RecommendInput> = {}): RecommendInput => ({
  games,
  weakness: {},
  prefs: basePrefs,
  ...over,
});
const ids = (gs: GameMeta[]) => gs.map((g) => g.id);

describe("eligibleGames", () => {
  it("respects user disabled themes and games", () => {
    const prefs = { ...basePrefs, disabledThemes: ["arcade"], disabledGames: ["g4"] };
    expect(ids(eligibleGames(input({ prefs })))).toEqual(["g3", "g5"]);
  });
  it("respects admin flags", () => {
    const admin = { disabledGames: ["g3"], disabledThemes: ["comics"] };
    expect(ids(eligibleGames(input({ admin })))).toEqual(["g1", "g2", "g4"]);
  });
  it("requires every game skill to be supported by the course", () => {
    const supportedSkills = ["vocab", "spelling"];
    expect(ids(eligibleGames(input({ supportedSkills })))).toEqual(["g1", "g4"]);
  });
});

describe("rankGames (recommended)", () => {
  it("ranks weaker skills first", () => {
    const ranked = rankGames(input({ weakness: { vocab: 0.1, gender: 0.9, spelling: 0.2, conjugation: 0.2 } }));
    expect(ids(ranked.map((r) => r.game)).slice(0, 2)).toEqual(["g2", "g3"]);
    expect(ranked[0].weight).toBeGreaterThan(ranked[ranked.length - 1].weight);
  });
  it("averages weakness over a multi-skill game", () => {
    const ranked = rankGames(input({ weakness: { conjugation: 1, spelling: 0 } }));
    const g5 = ranked.find((r) => r.game.id === "g5")!;
    const g4 = ranked.find((r) => r.game.id === "g4")!;
    expect(g5.weight).toBeGreaterThan(g4.weight);
  });
  it("boosts preferred mechanics without excluding the rest", () => {
    const prefs = { ...basePrefs, preferredMechanics: ["dials"] };
    const ranked = rankGames(input({ prefs }));
    expect(ranked).toHaveLength(5);
    expect(ranked[0].game.id).toBe("g4");
  });
  it("penalises recently played games", () => {
    const ranked = rankGames(input({ recentGameIds: ["g1"] }));
    expect(ranked[ranked.length - 1].game.id).toBe("g1");
  });
});

describe("manual mode", () => {
  it("restricts to preferred mechanics or skills", () => {
    const prefs: GamePrefs = { ...basePrefs, mode: "manual", preferredMechanics: ["shooter"], preferredSkills: ["gender"] };
    expect(ids(rankGames(input({ prefs })).map((r) => r.game)).sort()).toEqual(["g1", "g2", "g3"]);
  });
  it("ignores weakness for weighting", () => {
    const prefs: GamePrefs = { ...basePrefs, mode: "manual", preferredSkills: ["gender"] };
    const ranked = rankGames(input({ prefs, weakness: { gender: 1 } }));
    expect(new Set(ranked.map((r) => r.weight)).size).toBe(1);
  });
  it("falls back to all eligible games with no preferences", () => {
    expect(rankGames(input({ prefs: { ...basePrefs, mode: "manual" } }))).toHaveLength(5);
  });
  it("still honours disabled flags", () => {
    const prefs: GamePrefs = { ...basePrefs, mode: "manual", preferredSkills: ["gender"], disabledGames: ["g2"] };
    expect(ids(rankGames(input({ prefs, admin: { disabledGames: ["g3"], disabledThemes: [] } })).map((r) => r.game))).toEqual([]);
  });
});

describe("pickNextGame / pickSessionGames", () => {
  it("returns null when nothing is eligible", () => {
    const admin = { disabledGames: games.map((g) => g.id), disabledThemes: [] };
    expect(pickNextGame(input({ admin }), seededRng(1))).toBeNull();
    expect(pickSessionGames(input({ admin }), 3, seededRng(1))).toEqual([]);
  });
  it("is deterministic per seed and never picks excluded games", () => {
    const prefs = { ...basePrefs, disabledThemes: ["arcade"] };
    const a = pickSessionGames(input({ prefs }), 8, seededRng(9));
    const b = pickSessionGames(input({ prefs }), 8, seededRng(9));
    expect(ids(a)).toEqual(ids(b));
    expect(a.every((g) => g.theme !== "arcade")).toBe(true);
  });
  it("favours weak skills statistically", () => {
    const rng = seededRng(3);
    const weakness = { gender: 1, vocab: 0, spelling: 0, conjugation: 0 };
    let gender = 0;
    const runs = 400;
    for (let i = 0; i < runs; i++) if (pickNextGame(input({ weakness }), rng)?.skills.includes("gender")) gender++;
    expect(gender / runs).toBeGreaterThan(0.6);
  });
});
