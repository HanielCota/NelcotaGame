import { clamp, lerp } from "../../geometry/blend";
import type { GroundPoint } from "../../geometry/shapes";
import type { Phase } from "../../phase";
import type { Aim, AttackTraits, Motion, Zone } from "./attack";
import { CACTUS_ATTACKS } from "./bosses/cactus-attacks";
import { COCONUT_ATTACKS } from "./bosses/coconut-attacks";
import { CRAB_ATTACKS } from "./bosses/crab-attacks";
import { GOLD_ATTACKS } from "./bosses/gold-attacks";
import { KING_ATTACKS } from "./bosses/king-attacks";
import { MUD_ATTACKS } from "./bosses/mud-attacks";
import { QUEEN_ATTACKS } from "./bosses/queen-attacks";
import { SERPENT_ATTACKS } from "./bosses/serpent-attacks";
import { STONE_ATTACKS } from "./bosses/stone-attacks";
import { WILD_ATTACKS } from "./bosses/wild-attacks";
import { FRUIT_ATTACKS } from "./fruit-attacks";

const KNOWN = {
  ...FRUIT_ATTACKS,
  ...STONE_ATTACKS,
  ...MUD_ATTACKS,
  ...GOLD_ATTACKS,
  ...QUEEN_ATTACKS,
  ...KING_ATTACKS,
  ...CRAB_ATTACKS,
  ...COCONUT_ATTACKS,
  ...CACTUS_ATTACKS,
  ...SERPENT_ATTACKS,
  ...WILD_ATTACKS,
} as const;

export type AttackKind = keyof typeof KNOWN;

/** Everything that an enemy may do to somebody. */
export const ATTACKS: Record<AttackKind, AttackTraits> = KNOWN;

/** The warning and the hit use the same fraction of a full health bar. */
export function healthShareOf(attack: AttackKind | null, phase: Phase): number | undefined {
  return attack === null
    ? undefined
    : ATTACKS[attack].healthShare?.[phase === 1 ? "first" : "later"];
}

function isAttackKind(name: string): name is AttackKind {
  return Object.hasOwn(KNOWN, name);
}

export const ATTACK_KINDS: readonly AttackKind[] = Object.keys(KNOWN).filter(isAttackKind);

/** Where the body of an enemy is during its attack. */
export interface Pose extends GroundPoint {
  /** Meters above the ground. */
  readonly height: number;
}

function between({ from, target }: Aim, share: number): GroundPoint {
  return { x: lerp(from.x, target.x, share), z: lerp(from.z, target.z, share) };
}

function jumpHeight(
  { landings, meters }: Extract<Motion, { kind: "jumps" }>,
  seconds: number,
): number {
  const jump = landings.findIndex((landsAt) => seconds < landsAt);
  const landsAt = landings[jump];

  if (landsAt === undefined) {
    return 0;
  }

  const leftAt = landings[jump - 1] ?? 0;
  const share = (seconds - leftAt) / (landsAt - leftAt);

  return Math.sin(share * Math.PI) * meters * (1 + jump * 0.35);
}

/** Where the body is, this many seconds after the attack left. */
export function poseIn(attack: AttackKind, aim: Aim, seconds: number): Pose {
  const { motion } = ATTACKS[attack];

  switch (motion.kind) {
    case "still":
      return { ...between(aim, 0), height: 0 };
    case "jumps":
      return { ...between(aim, 0), height: jumpHeight(motion, seconds) };
    case "leap": {
      const share = clamp(seconds / motion.seconds, 0, 1);

      return {
        ...between(aim, share),
        height: share < 1 ? Math.sin(share * Math.PI) * motion.meters : 0,
      };
    }

    case "charge": {
      const there = clamp(seconds / motion.seconds, 0, 1);
      const back = clamp((seconds - (motion.backAt ?? Infinity)) / motion.seconds, 0, 1);

      return { ...between(aim, there - back), height: 0 };
    }
  }
}

/** If it can start from this far. */
export function isWithin(attack: AttackKind, gap: number): boolean {
  const { nearest, farthest } = ATTACKS[attack];

  return gap >= nearest && gap <= farthest;
}

/**
 * How full the mark of a blow is, from 0 to 1, this many seconds after the attack left. The time is
 * negative while the enemy only gathers strength. Null when the mark is not on the ground.
 */
export function fillOf(
  { landsAt, warns }: Pick<Zone, "landsAt" | "warns">,
  seconds: number,
  warning: number,
): number | null {
  const startsAt = Math.max(landsAt - warns, -warning);
  const share = (seconds - startsAt) / (landsAt - startsAt);

  return share < 0 ? null : share;
}
