import { beforeEach, describe, expect, it, vi } from "vitest";
import config from "../../src/app/app.config.json";
import { parseCourse, readDemoParams } from "../../src/app/demo/params";
import { lessonsBefore, planMastery, resolveCourse, type ChainLesson } from "../../src/app/demo/lessons";

const KEY = config.demo.storageKey;

describe("demo params", () => {
  beforeEach(() => sessionStorage.clear());

  it("parses <target>-<source> course codes and rejects anything else", () => {
    expect(parseCourse("nl-en")).toEqual({ target: "nl", source: "en" });
    expect(parseCourse("de-fr")).toEqual({ target: "de", source: "fr" });
    expect(parseCourse("de-de")).toBeNull();
    expect(parseCourse("NL-en")).toBeNull();
    expect(parseCourse("nl")).toBeNull();
    expect(parseCourse("nl-english")).toBeNull();
  });

  it("defaults course and lesson to null", () => {
    expect(readDemoParams("?demo=1")).toEqual({ role: "admin", course: null, lesson: null });
  });

  it("reads role, course and lesson from the URL", () => {
    expect(readDemoParams("?demo=1&role=member&course=nl-en&lesson=nl.u3.d1")).toEqual({
      role: "member", course: "nl-en", lesson: "nl.u3.d1",
    });
  });

  it("keeps the values in sessionStorage, so a later visit without them still uses them", () => {
    readDemoParams("?demo=1&role=member&course=nl-en&lesson=nl.u3.d1");
    expect(readDemoParams("")).toEqual({ role: "member", course: "nl-en", lesson: "nl.u3.d1" });
  });

  it("a later URL value replaces the saved one, and an empty value clears it", () => {
    readDemoParams("?demo=1&course=nl-en&lesson=nl.u3.d1");
    expect(readDemoParams("?demo=1&lesson=nl.u4.l1")).toMatchObject({ course: "nl-en", lesson: "nl.u4.l1" });
    expect(readDemoParams("?demo=1&lesson=&course=")).toMatchObject({ course: null, lesson: null });
    expect(readDemoParams("")).toMatchObject({ course: null, lesson: null });
  });

  it("demo=0 clears the saved params; without demo or saved params there is no demo", () => {
    readDemoParams("?demo=1&lesson=nl.u3.d1");
    expect(readDemoParams("?demo=0")).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(readDemoParams("?course=nl-en")).toBeNull();
  });

  it("ignores a corrupt saved value instead of throwing", () => {
    sessionStorage.setItem(KEY, "{not json");
    expect(readDemoParams("?demo=1")).toEqual({ role: "admin", course: null, lesson: null });
  });
});

describe("demo lesson chain", () => {
  const chain: ChainLesson[] = [
    { id: "x.l1", after: null, conceptIds: ["a", "b"] },
    { id: "x.l2", after: "x.l1", conceptIds: ["b", "c"] },
    { id: "x.l3", after: "x.l2", conceptIds: [] },
    { id: "x.d1", after: "x.l3", conceptIds: ["d"] },
  ];

  it("lists the lessons before a lesson on its unlock chain, oldest first", () => {
    expect(lessonsBefore(chain, "x.d1")).toEqual(["x.l1", "x.l2", "x.l3"]);
    expect(lessonsBefore(chain, "x.l2")).toEqual(["x.l1"]);
    expect(lessonsBefore(chain, "x.l1")).toEqual([]);
  });

  it("returns null for an unknown lesson, a missing link or a loop", () => {
    expect(lessonsBefore(chain, "nope")).toBeNull();
    expect(lessonsBefore([{ id: "y", after: "gone", conceptIds: [] }], "y")).toBeNull();
    const loop: ChainLesson[] = [
      { id: "p", after: "q", conceptIds: [] },
      { id: "q", after: "p", conceptIds: [] },
    ];
    expect(lessonsBefore(loop, "p")).toBeNull();
  });

  it("plans the unique concepts of every earlier lesson and reports earlier lessons with none", () => {
    expect(planMastery(chain, "x.d1")).toEqual({ conceptIds: ["a", "b", "c"], emptyLessons: ["x.l3"] });
    expect(planMastery(chain, "x.l1")).toEqual({ conceptIds: [], emptyLessons: [] });
    expect(planMastery(chain, "nope")).toBeNull();
  });
});

describe("resolveCourse", () => {
  const fallback = { target: "de", source: "en" };
  const codes = ["de", "en", "nl"];

  beforeEach(() => vi.restoreAllMocks());

  it("uses the fallback silently when no course was asked for", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(resolveCourse(null, codes, fallback)).toEqual(fallback);
    expect(warn).not.toHaveBeenCalled();
  });

  it("uses a requested course whose languages exist in the content", () => {
    expect(resolveCourse("nl-en", codes, fallback)).toEqual({ target: "nl", source: "en" });
  });

  it("falls back with a warning for an unknown or malformed course", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(resolveCourse("fr-en", codes, fallback)).toEqual(fallback);
    expect(resolveCourse("nl", codes, fallback)).toEqual(fallback);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
