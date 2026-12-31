import type { Pull } from "../../enemies/blows";
import type { Perch } from "../../enemies/enemy";
import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import type { Gain } from "../../players/power";
import type { Foe } from "../foe";
import type { Strike } from "../strikes";
import type { Whirlwind } from "./whirlwind";

/** What a skill does to many enemies at once, besides hurting them. */
interface Crowd {
  /** Moves who is inside the wind with it. Without an after, the wind is over. */
  readonly blow: (before: Whirlwind, after: Whirlwind | null) => void;
  /** Leaves a new seal on who has these names. */
  readonly seal: (foes: readonly string[]) => void;
  /** Turns their seals into small eclipses, which break in this many steps. */
  readonly doom: (foes: readonly string[], steps: number) => void;
  /** Takes away one side of a seal. */
  readonly breakShard: (foe: string, side: number) => void;
  /** Brings who is around closer to the hole, only in this step. */
  readonly pull: (hole: GroundPoint, pull: Pull) => void;
  /** Holds the feet of who has these names, only in this step. */
  readonly slow: (foes: readonly string[]) => void;
  /** Puts somebody without weight in this place. */
  readonly float: (foe: string, spot: Perch) => void;
  /** Every blow hurts them more, for this many steps. */
  readonly weaken: (foes: readonly string[], steps: number) => void;
}

/** Who the skills meet on their way. */
export interface Field {
  /** Everybody that a blow can reach now. One blow may change it for the next one. */
  readonly readFoes: () => readonly Foe[];
  /** Who the wind does not lift, and stays around instead. */
  readonly readHeavy: () => readonly Foe[];
  readonly readCrowd: () => Crowd;
  readonly land: (owner: string, strike: Strike) => void;
  /** Gives power to somebody who controls the enemies without hurting them. */
  readonly gather: (owner: string, gain: Gain) => void;
  /** Null when they left the match or fell. */
  readonly findOwner: (id: string) => Pick<Player, "x" | "z" | "action" | "carried"> | null;
}
