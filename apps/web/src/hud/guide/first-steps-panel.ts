import { findPart, setText } from "../page";
import { findCurrentStep, findLearned, type Progress, type StepName, STEPS } from "./first-steps";

const STORAGE_KEY = "nelcota-first-steps";
const DONE = "done";

function wereDone(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === DONE;
  } catch (error) {
    console.warn("The browser did not tell if the first steps were done.", error);

    return false;
  }
}

function saveDone(): void {
  try {
    localStorage.setItem(STORAGE_KEY, DONE);
  } catch (error) {
    console.warn("The first steps will be shown again in the next visit.", error);
  }
}

/** Teaches one thing at a time, only to who has never finished or skipped it in this browser. */
export function createFirstSteps(me: string): (progress: Progress) => void {
  const panel = findPart("first-steps");
  const count = findPart("step-count");
  const learned = new Set<StepName>();
  let isDone = wereDone();
  let shown: StepName | null = null;

  function finish(): void {
    isDone = true;
    panel.hidden = true;
    saveDone();
  }

  function showStep(step: StepName): void {
    for (const name of STEPS) {
      findPart(`step-${name}`).hidden = name !== step;
    }

    shown = step;

    const place = STEPS.indexOf(step) + 1;

    setText(count, `Primeiros passos, ${place} de ${STEPS.length}`);
    panel.style.setProperty("--share", (place / STEPS.length).toFixed(3));
  }

  panel.hidden = isDone;
  findPart("skip-steps").addEventListener("click", finish);

  return (progress) => {
    if (isDone) {
      return;
    }

    for (const step of findLearned(progress, me)) {
      learned.add(step);
    }

    const step = findCurrentStep(learned);

    if (step === null) {
      finish();

      return;
    }

    if (step !== shown) {
      showStep(step);
    }
  };
}
