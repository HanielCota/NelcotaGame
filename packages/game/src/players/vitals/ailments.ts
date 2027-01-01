import { FREE } from "../../combat/action";
import { stepsIn } from "../../time";
import type { Want } from "../command";
import type { HeroKind } from "../hero";
import type { Player } from "../player";

/** What some blows of the bosses leave on somebody, and for how long. */
export const AILMENTS = {
  /** Thorns hold the feet. The arms still fight. */
  rooted: { seconds: 1.4 },
  /** Inside the ice nobody moves, and nothing else hurts. */
  frozen: { seconds: 1.1 },
  /** A statue of gold, which is as hard as the ice. */
  gilded: { seconds: 1.1 },
  /** Too dizzy to run. */
  dazed: { seconds: 2.4 },
  /** Loses health little by little. */
  poisoned: { seconds: 4 },
  /** A cut, which opens more when the body hurries. */
  bleeding: { seconds: 4 },
} as const;

export type AilmentKind = keyof typeof AILMENTS;

export const AILMENT_KINDS = [
  "rooted",
  "frozen",
  "gilded",
  "dazed",
  "poisoned",
  "bleeding",
] as const satisfies readonly AilmentKind[];

/** Something that a blow left on somebody. */
export interface Ailment {
  readonly kind: AilmentKind;
  readonly steps: number;
}

/** After one is over nobody gets another for this long, or a boss could hold somebody until the end. */
const RESIST_SECONDS = 2.5;

/** Of the usual run. */
const DAZED_PACE = 0.45;

/** Some health at a time, and never the last bit: only a blow defeats. */
export const DRAIN = {
  everySeconds: 0.5,
  poison: 2,
  cutAtRest: 1,
  cutInAHurry: 3,
  leaves: 1,
} as const;

/** Slower than this a cut rests, so the small steps of an attack do not open it. */
const HURRY_METERS_PER_SECOND = 2.5;

/** What takes the feet of each hero from the ground. */
const LEAPS: Readonly<Record<HeroKind, ReadonlySet<Want>>> = {
  swordswoman: new Set(["dodge", "dash"]),
  iceArcher: new Set(["dodge", "parry"]),
  vampireMaid: new Set(["dodge", "dash"]),
  eclipseMage: new Set(["dodge", "parry"]),
  bonfireMage: new Set(["dodge"]),
  paperAngel: new Set(["dodge"]),
  leafSwordsman: new Set(["dodge", "parry"]),
  stormRunner: new Set(["dodge", "dash"]),
};

type Sufferer = Pick<Player, "ailment">;

/** Not even the arms move. */
export function isStatue({ ailment }: Sufferer): boolean {
  return ailment?.kind === "frozen" || ailment?.kind === "gilded";
}

export function isRooted({ ailment }: Sufferer): boolean {
  return ailment?.kind === "rooted";
}

export function isHeldInPlace(player: Sufferer): boolean {
  return isStatue(player) || isRooted(player);
}

export function isDazed({ ailment }: Sufferer): boolean {
  return ailment?.kind === "dazed";
}

/** Compared with the usual one. */
export function paceOf(player: Sufferer): number {
  return isDazed(player) ? DAZED_PACE : 1;
}

/** If what holds somebody still lets them do this. */
export function isAbleTo(player: Pick<Player, "ailment" | "hero">, want: Want): boolean {
  const isLeaping = LEAPS[player.hero].has(want);

  return !isStatue(player) && !(isRooted(player) && isLeaping);
}

/** If nothing like this ever gets to them, now. */
function isBeyondAilments({ form, action }: Player): boolean {
  return form?.stage === "emperor" || action.kind === "fallen";
}

/**
 * The player on the mud, with fresh poison for as long as they stay there. Poison holds nobody, so
 * who had one before does not resist it. It never takes the place of something else.
 */
export function soakPlayer(player: Player): Player {
  const { ailment, resistSteps } = player;
  const beat = stepsIn(DRAIN.everySeconds);

  if (isBeyondAilments(player) || (ailment !== null && ailment.kind !== "poisoned")) {
    return player;
  }

  if (ailment !== null && ailment.steps < beat) {
    return player;
  }

  return {
    ...player,
    // It goes on from the same beat, or staying there would stop the drain.
    ailment: { kind: "poisoned", steps: (ailment?.steps ?? 0) % beat },
    resistSteps: Math.max(resistSteps, stepsIn(AILMENTS.poisoned.seconds + RESIST_SECONDS)),
  };
}

/** The player with what a blow brought, or the same one when they still resist. */
export function afflictPlayer(player: Player, kind: AilmentKind): Player {
  if (player.resistSteps > 0 || isBeyondAilments(player)) {
    return player;
  }

  const { seconds } = AILMENTS[kind];
  const afflicted: Player = {
    ...player,
    ailment: { kind, steps: 0 },
    resistSteps: stepsIn(seconds + RESIST_SECONDS),
  };

  return isStatue(afflicted)
    ? {
        ...afflicted,
        action: FREE,
        safeSteps: Math.max(player.safeSteps, stepsIn(seconds)),
      }
    : afflicted;
}

/** What is left of it after one more step. */
export function stepAilment(ailment: Ailment | null): Ailment | null {
  if (ailment === null) {
    return null;
  }

  const steps = ailment.steps + 1;

  return steps >= stepsIn(AILMENTS[ailment.kind].seconds) ? null : { ...ailment, steps };
}

/** What takes health by itself, while it lasts. */
export type DrainKind = Extract<AilmentKind, "poisoned" | "bleeding">;

/** What is taken from somebody, and by what. */
export interface Drain {
  readonly by: DrainKind;
  readonly damage: number;
}

function drainOf({ ailment, speed }: Pick<Player, "ailment" | "speed">): Drain | null {
  if (ailment?.kind === "poisoned") {
    return { by: "poisoned", damage: DRAIN.poison };
  }

  if (ailment?.kind === "bleeding") {
    const isHurrying = speed > HURRY_METERS_PER_SECOND;

    return { by: "bleeding", damage: isHurrying ? DRAIN.cutInAHurry : DRAIN.cutAtRest };
  }

  return null;
}

/** What the next step takes from somebody. Most steps take nothing, and tell null. */
export function drainIn(player: Pick<Player, "ailment" | "speed" | "health">): Drain | null {
  const { ailment, health } = player;

  if (ailment === null || (ailment.steps + 1) % stepsIn(DRAIN.everySeconds) !== 0) {
    return null;
  }

  const drain = drainOf(player);
  const damage = Math.min(drain?.damage ?? 0, Math.max(health - DRAIN.leaves, 0));

  return drain === null || damage === 0 ? null : { ...drain, damage };
}
