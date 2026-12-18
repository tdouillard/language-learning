import { pickQuestion } from "../../content/generators/fluency-bank";
import type { FluencyBank, FluencyQuestion } from "../../content/generators/fluency-bank";
import { learningConfig } from "../../learning/config";
import { nextSkill, recordAnswer, startTest } from "../../learning/fluency";
import type { FluencyState } from "../../learning/fluency";
import { seededRng } from "../../learning/rng";

/* Pure state machine of one test run. Serializable, so a run can be stored and resumed. */

export interface TestRun {
  seed: number;
  fluency: FluencyState;
  /** Question ids already asked (answered or currently shown). */
  asked: string[];
  /** Skills whose questions ran out before their quota. */
  exhausted: string[];
  /** The question currently on screen, if any. */
  currentId: string | null;
}

export const startRun = (bank: FluencyBank, seed: number): TestRun => ({
  seed, fluency: startTest(bank.skills), asked: [], exhausted: [], currentId: null,
});

/** Total questions the run will ask: quota per skill, capped by what the bank can supply. */
export function plannedTotal(bank: FluencyBank): number {
  const quota = learningConfig.fluency.itemsPerSkill;
  return bank.skills.reduce((sum, s) => sum + Math.min(quota, bank.coverage[s].reduce((a, b) => a + b, 0)), 0);
}

export const answeredCount = (run: TestRun): number =>
  Object.values(run.fluency.skills).reduce((n, s) => n + s.answers.length, 0);

/** Picks the next question (or null when the test is finished) and records it as asked. */
export function advance(bank: FluencyBank, run: TestRun): { run: TestRun; question: FluencyQuestion | null } {
  const exhausted = [...run.exhausted];
  for (;;) {
    const view: FluencyState = { ...run.fluency, order: run.fluency.order.filter((s) => !exhausted.includes(s)) };
    const skill = nextSkill(view);
    if (skill === null) return { run: { ...run, exhausted, currentId: null }, question: null };
    const rng = seededRng(run.seed + run.asked.length + 1);
    const hit = pickQuestion(bank, skill, run.fluency.skills[skill].level, new Set(run.asked), rng);
    if (hit) {
      return { run: { ...run, exhausted, asked: [...run.asked, hit.question.id], currentId: hit.question.id }, question: hit.question };
    }
    exhausted.push(skill);
  }
}

/** Records the learner's choice for the current question and moves the staircase. */
export function submit(run: TestRun, question: FluencyQuestion, choice: number): TestRun {
  const correct = choice === question.answer;
  return {
    ...run,
    currentId: null,
    fluency: recordAnswer(run.fluency, question.skill, correct, question.feature),
  };
}

export const questionById = (bank: FluencyBank, id: string | null): FluencyQuestion | null =>
  id === null ? null : (bank.questions.find((q) => q.id === id) ?? null);
