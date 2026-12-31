import { isBossFoe } from "../../../enemies/bosses";
import { lerp } from "../../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import type { Beast } from "./beast";
import { DRAWING } from "./drawing";

/** The jaguar of paper, from its leap to when it is only a drawing. */
export const JAGUAR = {
  /** The leap, wherever it goes. */
  landsAt: 0.36,
  damage: 50,
  /** With nobody chosen, it takes who is this close to where it falls. */
  reach: 2,
  /** Counted from the landing: how long it stays over who it caught. */
  holdsFor: 2,
  /** A boss is too big to be held, and is bitten instead. */
  bites: 5,
  secondsPerBite: 0.36,
  biteDamage: 10,
} as const;

/** The force of the leap comes from this far behind it. */
const FORCE_METERS = 1;

const LANDING_STEP = stepsIn(JAGUAR.landsAt);
const BITE_STEPS = stepsIn(JAGUAR.secondsPerBite);
const LAST_STEP = stepsIn(JAGUAR.landsAt + JAGUAR.holdsFor);

/** In the air it still follows who it chose, and from there on it goes with them. */
function follow(jaguar: Beast, foe: GroundPoint): Beast {
  const left = Math.max(LANDING_STEP - jaguar.steps + 1, 1);
  const heading = metersBetween(jaguar, foe) < 0.05 ? jaguar.heading : headingTo(jaguar, foe);

  return {
    ...jaguar,
    x: lerp(jaguar.x, foe.x, 1 / left),
    z: lerp(jaguar.z, foe.z, 1 / left),
    heading,
  };
}

/** Null when it is over: nobody was there, they are gone, or it held them for long enough. */
export function stepJaguar(before: Beast, foes: readonly Foe[]): Beast | null {
  const jaguar = { ...before, steps: before.steps + 1 };
  const prey = foes.find(({ id }) => id === jaguar.foe);

  if (jaguar.steps < LANDING_STEP) {
    return follow(jaguar, prey ?? jaguar.target);
  }

  if (jaguar.steps === LANDING_STEP) {
    const landed = follow(jaguar, prey ?? jaguar.target);
    const caught =
      prey ??
      foes
        .filter((foe) => gapTo(landed, foe) <= JAGUAR.reach)
        .toSorted((one, other) => gapTo(landed, one) - gapTo(landed, other))[0];

    return { ...landed, foe: caught?.id ?? null };
  }

  return prey === undefined || jaguar.steps >= LAST_STEP ? null : follow(jaguar, prey);
}

function isBiting(steps: number): boolean {
  const since = steps - LANDING_STEP;

  return since > 0 && since % BITE_STEPS === 0 && since / BITE_STEPS <= JAGUAR.bites;
}

/** The leap or a bite of this step, or null. */
export function landJaguar(jaguar: Beast, foes: readonly Foe[]): Strike | null {
  const { x, z, heading, steps, isRisen } = jaguar;
  const isLanding = steps === LANDING_STEP;
  const foe = foes.find(({ id }) => id === jaguar.foe);

  if (foe === undefined || (!isLanding && !(isBiting(steps) && isBossFoe(foe)))) {
    return null;
  }

  const damage = isLanding ? JAGUAR.damage : JAGUAR.biteDamage;

  return {
    kind: isLanding ? "jaguarLeap" : "jaguarBite",
    from: pointAhead({ x, z }, heading, -FORCE_METERS),
    to: { x, z },
    hits: [{ foe, damage: damage * (isRisen ? DRAWING.damageShare : 1) }],
  };
}
