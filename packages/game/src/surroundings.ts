import type { Called } from "./combat/called/called-skills";
import type { Enemy } from "./enemies/enemy";
import type { Mine } from "./enemies/mines";
import type { BossKind } from "./enemies/traits";
import type { Finale } from "./finale/finale";
import type { Phase } from "./phase";
import type { Heart } from "./players/vitals/hearts";
import type { Hope } from "./rebirth/altar";
import type { Dummy } from "./training/dummies";

/** What everybody sees in a match, besides the players. */
export interface Surroundings extends Called {
  readonly dummies: readonly Dummy[];
  readonly enemies: readonly Enemy[];
  /** What the bosses left on the ground, and blows up under who comes close. */
  readonly mines: readonly Mine[];
  readonly hearts: readonly Heart[];
  readonly phase: Phase;
  /** The goal of the phase: each boss counts once for everybody, even after it comes back. */
  readonly defeatedBosses: readonly BossKind[];
  readonly hope: Hope;
  /** How far the last phase is from its end. Null in the others. */
  readonly finale: Finale | null;
}
