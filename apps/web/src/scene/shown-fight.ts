import type { MatchEvent } from "@nelcota/game";

import type { ShownPerson } from "./characters/people";
import type { Pose } from "./characters/pose";
import type { ShownHeart } from "./effects/heart";
import type { ShownEnemy } from "./enemies/stance";
import type { ShownRain } from "./ice/ground/blizzard";
import type { ShownArrow } from "./ice/ice-arrow";
import type { ShownSword } from "./skills/sky-sword";
import type { ShownWind } from "./skills/wind-funnel";
import type { ShownDummy } from "./training/dummies";

/** Everything of the fight at the moment of the picture. */
export interface ShownFight {
  player: Pose;
  friends: readonly ShownPerson[];
  dummies: readonly ShownDummy[];
  enemies: readonly ShownEnemy[];
  whirlwinds: readonly (ShownWind & { id: string })[];
  fallingSwords: readonly ShownSword[];
  arrows: readonly ShownArrow[];
  arrowRains: readonly ShownRain[];
  hearts: readonly ShownHeart[];
  /** What happened since the last picture. */
  events: readonly MatchEvent[];
}

/** Who is under the mouse. */
export interface Aimed {
  id: string;
  /** If the common attack gets to them from here. */
  isInReach: boolean;
}
