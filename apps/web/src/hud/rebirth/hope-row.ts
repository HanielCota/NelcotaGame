import { findPart } from "../page";
import { describeHope } from "./rebirth-text";

/** One sun for each time that somebody of the group may still come back in this phase. */
export function createHopeRow(): (rebirthsLeft: number) => void {
  const row = findPart("hope");
  const suns = [...row.children];
  let shown: number | null = null;

  return (rebirthsLeft) => {
    if (rebirthsLeft === shown) {
      return;
    }

    shown = rebirthsLeft;
    row.ariaLabel = describeHope(rebirthsLeft);

    for (const [index, sun] of suns.entries()) {
      sun.toggleAttribute("data-spent", index >= rebirthsLeft);
    }
  };
}
