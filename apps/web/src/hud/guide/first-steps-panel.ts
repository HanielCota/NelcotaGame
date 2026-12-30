import { findPart, setText } from "../page";
import { findCurrentStep, findLearned, type Progress, type StepName, STEPS } from "./first-steps";

/** If the person already knows how to play, which stays in their account. */
export interface Lessons {
  wereLearned: () => boolean;
  onLearned: () => void;
}

/** Teaches one thing at a time, only to who has never finished or skipped it. */
export function createFirstSteps(
  me: string,
  { wereLearned, onLearned }: Lessons,
): (progress: Progress) => void {
  const panel = findPart("first-steps");
  const count = findPart("step-count");
  const learned = new Set<StepName>();
  // Who plays with the fingers has only one speed.
  const isTouch = matchMedia("(pointer: coarse)").matches;
  const steps = STEPS.filter((step) => step !== "sprint" || !isTouch);
  let shown: StepName | null = null;

  function showStep(step: StepName | null): void {
    shown = step;
    panel.hidden = step === null;

    if (step === null) {
      return;
    }

    for (const name of STEPS) {
      findPart(`step-${name}`).hidden = name !== step;
    }

    const place = steps.indexOf(step) + 1;

    setText(count, `Primeiros passos, ${place} de ${steps.length}`);
    panel.style.setProperty("--share", (place / steps.length).toFixed(3));
  }

  function finish(): void {
    learned.clear(); // somebody else may sign in here, and starts from the beginning
    showStep(null);
    onLearned();
  }

  showStep(null);
  findPart("skip-steps").addEventListener("click", finish);

  return (progress) => {
    if (wereLearned()) {
      if (shown !== null) {
        showStep(null);
      }

      return;
    }

    for (const step of findLearned(progress, me)) {
      learned.add(step);
    }

    const step = findCurrentStep(steps, learned);

    if (step === null) {
      finish();

      return;
    }

    if (step !== shown) {
      showStep(step);
    }
  };
}
