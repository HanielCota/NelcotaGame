import {
  isAscended,
  isTransformed,
  type LeafForm,
  type Player,
  STEP_SECONDS,
  type StormForm,
} from "@nelcota/game";

import { STAGE_LOOKS } from "./heroes/leaf-looks";
import { findPart, setText } from "./page";

const ROLL = "Rolar";

/** What a hero who changes in the middle of the fight has to tell. */
interface Sign {
  /** What he is now, with a number beside it. Null when he is the usual one. */
  readonly name: string | null;
  readonly amount: string;
  /** The charges over two of the buttons, or null when they have none. */
  readonly jumps: number | null;
  readonly throws: number | null;
  /** What the roll does besides rolling, and if it is ready. */
  readonly guard: string | null;
  readonly isGuardReady: boolean;
}

const NOTHING: Sign = {
  name: null,
  amount: "",
  jumps: null,
  throws: null,
  guard: null,
  isGuardReady: false,
};

function writeSeconds(steps: number): string {
  return String(Math.ceil(steps * STEP_SECONDS));
}

function signOfLeaves(form: LeafForm): Sign {
  const { guard, name } = STAGE_LOOKS[form.stage];
  const isLasting = isTransformed({ form });

  return {
    name: isLasting ? name : null,
    amount: writeSeconds(form.steps),
    jumps: isLasting ? null : form.flashes,
    throws: null,
    guard,
    isGuardReady: guard !== null && form.guardWait === 0,
  };
}

function signOfStorm(storm: StormForm): Sign {
  if (isAscended({ storm })) {
    return {
      ...NOTHING,
      name: "Deus do Trovão",
      amount: writeSeconds(storm.ascendedSteps),
      guard: "Intocável",
      isGuardReady: storm.guardWait === 0,
    };
  }

  const { charges } = storm.speed;

  return {
    ...NOTHING,
    name: charges === 0 ? null : "Velocidade Divina",
    amount: String(charges),
    throws: storm.daggers,
    guard: "Retorno Instantâneo",
    isGuardReady: storm.back !== null && storm.backWait === 0,
  };
}

function signOf({ form, storm }: Pick<Player, "form" | "storm">): Sign {
  if (form !== null) {
    return signOfLeaves(form);
  }

  return storm === null ? NOTHING : signOfStorm(storm);
}

/** What only the heroes with more than one form have over their buttons. */
export function createFormSign(): (player: Pick<Player, "form" | "storm">) => void {
  const sign = findPart("stage");
  const name = findPart("stage-name");
  const amount = findPart("stage-seconds");
  const jumps = findPart("flash-count");
  const throws = findPart("dagger-count");
  const guard = findPart("guard-ready");
  const roll = findPart("roll-name");

  function showCount(part: HTMLElement, count: number | null): void {
    part.hidden = count === null;

    if (count !== null) {
      setText(part, String(count));
    }
  }

  return (player) => {
    const now = signOf(player);

    sign.hidden = now.name === null;
    guard.hidden = !now.isGuardReady;
    setText(roll, now.guard === null ? ROLL : `${ROLL} e ${now.guard}`);
    showCount(jumps, now.jumps);
    showCount(throws, now.throws);

    if (now.name !== null) {
      setText(name, now.name);
      setText(amount, now.amount);
    }
  };
}
