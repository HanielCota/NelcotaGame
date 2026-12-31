import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import type { LandedBlow } from "../received/late-blows";
import { type Strike, STRIKE_EFFECTS, type StrikeKind } from "../strikes";
import { isCalm, isTransformed, stageOf } from "./leaf-form";
import { EMPEROR, GARDEN, PRIDE } from "./leaf-skills";

/** They already say everything that they do. */
const WHOLE: ReadonlySet<StrikeKind> = new Set(["sentence", "finalCut"]);

/**
 * Him after something that never got to him, or null when nothing stopped it: the sphere of the
 * emperor stops everything, and the leaves of the garden only what flies.
 */
export function stopWithLeaves(
  player: Player,
  { thrownTo }: Pick<LandedBlow, "thrownTo">,
): Player | null {
  const { form } = player;

  if (form === null) {
    return null;
  }

  if (form.guardSteps > 0) {
    return player;
  }

  return isTransformed(player) && thrownTo !== null && form.deflectWait === 0
    ? { ...player, form: { ...form, deflectWait: stepsIn(GARDEN.deflectEvery) } }
    : null;
}

/** The damage of a blow that does get to him. */
export function softenedByLeaves(player: Player, damage: number): number {
  if (stageOf(player) === "emperor") {
    return damage * EMPEROR.takenShare;
  }

  return isTransformed(player) ? damage * GARDEN.takenShare : damage;
}

/** The pride ends with the first wound. */
export function breakPride(player: Player): Player {
  const { form } = player;

  return form === null ? player : { ...player, form: { ...form, calmSteps: 0 } };
}

function isCritical(player: Player, kind: StrikeKind): boolean {
  return isCalm(player, PRIDE.criticalAfter) && !STRIKE_EFFECTS[kind].isQuiet;
}

/** The damage of a blow of his, with what the garden and the time without a wound add to it. */
export function strongerWithLeaves(player: Player, kind: StrikeKind, damage: number): number {
  const garden = isTransformed(player) && !WHOLE.has(kind) ? GARDEN.damageShare : 1;
  const pride = isCalm(player, PRIDE.strongAfter) ? PRIDE.damageShare : 1;
  const critical = isCritical(player, kind) ? PRIDE.criticalShare : 1;

  return damage * garden * pride * critical;
}

/** Only one blow is critical, and the next one takes time again. */
export function spendPride(
  players: Map<string, Player>,
  who: string,
  { kind, hits }: Pick<Strike, "kind" | "hits">,
): void {
  const player = players.get(who);
  const form = player?.form ?? null;

  if (player !== undefined && form !== null && hits.length > 0 && isCritical(player, kind)) {
    players.set(who, { ...player, form: { ...form, calmSteps: stepsIn(PRIDE.richAfter) } });
  }
}

/** The energy of a blow of his, always a whole number. */
export function richerWithPride(player: Player, power: number): number {
  return isCalm(player, PRIDE.richAfter) ? Math.round(power * PRIDE.powerShare) : power;
}
