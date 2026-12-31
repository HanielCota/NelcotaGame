import type { Finale, MatchEvent, Surroundings } from "@nelcota/game";

import type { ShownFlock } from "./bats/bat-flock";
import type { ShownAxe } from "./bats/thrown-axe";
import type { ShownHearth } from "./bonfire/hearth-fire";
import type { CalledMeteor } from "./bonfire/lava/lava-meteor";
import type { ShownPerson } from "./characters/people";
import type { ShownField } from "./eclipse/moon-circle";
import type { ShownRift } from "./eclipse/rift/umbral-rift";
import type { ShownHeart } from "./effects/heart";
import type { ShownMine } from "./enemies/attacks/coming-blows";
import type { ShownEnemy } from "./enemies/stance";
import type { ShownBeast } from "./engraving/beasts/running-beasts";
import type { ShownPage } from "./engraving/page/peacock-page";
import type { ShownDrawing } from "./engraving/page/waiting-drawings";
import type { ShownRain } from "./ice/ground/blizzard";
import type { ShownArrow } from "./ice/ice-arrow";
import type { ShownSphere } from "./imperial/leaves/extermination-sphere";
import type { ShownRitual } from "./ritual/ritual-view";
import type { ShownSword } from "./skills/sky-sword";
import type { ShownWind } from "./skills/wind-funnel";
import type { ShownDummy } from "./training/dummies";

/** What happens in the last phase, with the seconds since its stage started. */
export type ShownFinale = Finale & { readonly seconds: number };

/** Everything of the fight at the moment of the picture. */
export interface ShownFight {
  player: Omit<ShownPerson, "id">;
  friends: readonly ShownPerson[];
  dummies: readonly ShownDummy[];
  enemies: readonly ShownEnemy[];
  whirlwinds: readonly (ShownWind & { id: string; owner: string })[];
  fallingSwords: readonly ShownSword[];
  arrows: readonly ShownArrow[];
  arrowRains: readonly (ShownRain & { owner: string })[];
  thrownAxes: readonly ShownAxe[];
  batFlocks: readonly ShownFlock[];
  lunarFields: readonly ShownField[];
  umbralRifts: readonly ShownRift[];
  hearths: readonly ShownHearth[];
  lavaMeteors: readonly CalledMeteor[];
  beasts: readonly ShownBeast[];
  drawings: readonly ShownDrawing[];
  peacockPages: readonly ShownPage[];
  leafSpheres: readonly ShownSphere[];
  mines: readonly ShownMine[];
  hearts: readonly ShownHeart[];
  phase: Surroundings["phase"];
  trees: Surroundings["trees"];
  rite: ShownRitual["rite"];
  /** Who may still come back, which the light over a fallen friend shows. */
  hope: Surroundings["hope"];
  defeatedBosses: Surroundings["defeatedBosses"];
  finale: ShownFinale | null;
  /** What happened since the last picture. */
  events: readonly MatchEvent[];
}

/** Who is under the mouse, or who the attack would turn to. */
export interface Aimed {
  id: string;
  /** If the common attack gets to them from here. */
  isInReach: boolean;
}
