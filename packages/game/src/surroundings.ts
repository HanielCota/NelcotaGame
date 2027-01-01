import type { Called } from "./combat/called/called-skills";
import type { Enemy } from "./enemies/enemy";
import type { Mine } from "./enemies/ground/mines";
import type { Puddle } from "./enemies/ground/puddles";
import type { Rock } from "./enemies/ground/rocks";
import type { BossKind } from "./enemies/traits";
import type { Finale } from "./finale/finale";
import type { Phase } from "./phase";
import type { Heart } from "./players/vitals/hearts";
import type { Hope } from "./rebirth/hearth";
import type { BoundTree } from "./ritual/bound-trees";
import type { Rite } from "./ritual/ritual";
import type { Dummy } from "./training/dummies";

/** What everybody sees in a match, besides the players. */
export interface Surroundings extends Called {
  readonly dummies: readonly Dummy[];
  readonly enemies: readonly Enemy[];
  /** What the bosses left on the ground, and blows up under who comes close. */
  readonly mines: readonly Mine[];
  /** What fell from the sky, and is in the way of everybody. */
  readonly rocks: readonly Rock[];
  /** Mud that poisons who steps on it. */
  readonly puddles: readonly Puddle[];
  readonly hearts: readonly Heart[];
  readonly phase: Phase;
  /** The goal of the phase: each boss counts once for everybody. */
  readonly defeatedBosses: readonly BossKind[];
  /** The tree that each mini boss of the phase holds, in the order of the bosses. */
  readonly trees: readonly BoundTree[];
  readonly rite: Rite;
  readonly hope: Hope;
  /** How far the last phase is from its end. Null in the others. */
  readonly finale: Finale | null;
}
