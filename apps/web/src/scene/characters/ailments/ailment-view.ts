import { type Ailment, type AilmentKind, AILMENTS, floorHeightAt } from "@nelcota/game";
import { Group } from "three";

import { createIceBlockMaker, type Hold } from "../../ice/ice-block";
import type { Pose } from "../pose";
import { createBloodDrops } from "./blood-drops";
import { createBloodTrailMaker } from "./blood-trail";
import { createDizzyStarsMaker } from "./dizzy-stars";
import { createPoisonBubbles } from "./poison-bubbles";
import { createThornRootsMaker } from "./thorn-roots";

/** The block was made for the enemies, which are shorter. */
const ICE_SCALE = 1.22;

type Sufferer = Pick<Pose, "x" | "z" | "ailment" | "ailmentSeconds">;

export interface AilmentView {
  object: Group;
  show: (person: Sufferer, seconds: number) => void;
}

/** What is left of one kind of ailment. Null for who does not have it. */
function holdOf(kind: AilmentKind, ailment: Ailment | null, seconds: number): Hold | null {
  return ailment?.kind === kind ? { seconds, left: AILMENTS[kind].seconds - seconds } : null;
}

/** Prepares once what the bosses leave around a body. The color is in the body itself. */
export function createAilmentViewMaker(): () => AilmentView {
  const createIceBlock = createIceBlockMaker();
  const createThornRoots = createThornRootsMaker();
  const createDizzyStars = createDizzyStarsMaker();
  const createBloodTrail = createBloodTrailMaker();

  return () => {
    const ice = createIceBlock();
    const roots = createThornRoots();
    const stars = createDizzyStars();
    const bubbles = createPoisonBubbles();
    const drops = createBloodDrops();
    const trail = createBloodTrail();
    const cold = new Group().add(ice.object);
    const around = new Group().add(cold, roots.object, stars.object, bubbles.object, drops.object);
    const object = new Group().add(around, trail.object);

    cold.scale.setScalar(ICE_SCALE);

    return {
      object,
      show({ x, z, ailment, ailmentSeconds }, seconds) {
        around.position.set(x, floorHeightAt({ x, z }), z);
        ice.show(holdOf("frozen", ailment, ailmentSeconds));
        roots.show(holdOf("rooted", ailment, ailmentSeconds));
        stars.show(holdOf("dazed", ailment, ailmentSeconds));
        bubbles.show(holdOf("poisoned", ailment, ailmentSeconds));
        drops.show(holdOf("bleeding", ailment, ailmentSeconds));
        trail.show({ x, z }, ailment?.kind === "bleeding", seconds);
      },
    };
  };
}
