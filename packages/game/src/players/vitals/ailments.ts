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
} as const;

export type AilmentKind = keyof typeof AILMENTS;

export const AILMENT_KINDS = [
  "rooted",
  "frozen",
  "gilded",
  "dazed",
  "poisoned",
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

/** The poison takes some health at a time, and leaves the last bit: only a blow defeats. */
export const POISON = { everySeconds: 0.5, damage: 2, leaves: 1 } as const;

/** What takes the feet of each hero from the ground. */
const LEAPS: Readonly<Record<HeroKind, ReadonlySet<Want>>> = {
  swordswoman: new Set(["dodge", "dash"]),
  iceArcher: new Set(["dodge", "parry"]),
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

/** The player with what a blow brought, or the same one when they still resist. */
export function afflictPlayer(player: Player, kind: AilmentKind): Player {
  if (player.resistSteps > 0 || player.action.kind === "fallen") {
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

/** How much health the poison takes in the next step. Most steps take nothing. */
export function poisonIn({ ailment, health }: Pick<Player, "ailment" | "health">): number {
  if (ailment?.kind !== "poisoned") {
    return 0;
  }

  const isTime = (ailment.steps + 1) % stepsIn(POISON.everySeconds) === 0;

  return isTime ? Math.min(POISON.damage, Math.max(health - POISON.leaves, 0)) : 0;
}
