import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { isNow, isPast } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { PAGE_FOLD } from "./engraving-skills";

/** If somebody is only a drawing on the ground now. */
export function isFlat({ action }: Pick<Player, "action">): boolean {
  return action.kind === "pageFold" && !isPast(action, PAGE_FOLD.flatFor);
}

/** The cut that goes out of the ground with him, all around. */
export function landPageCut(player: Player, foes: readonly Foe[]): Strike | null {
  const { action, x, z } = player;

  if (action.kind !== "pageFold" || !isNow(action, PAGE_FOLD.flatFor + PAGE_FOLD.cutsAfter)) {
    return null;
  }

  const here: GroundPoint = { x, z };

  return {
    kind: "pageCut",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => gapTo(here, foe) <= PAGE_FOLD.reach)
      .map((foe) => ({ foe, damage: PAGE_FOLD.damage })),
  };
}
