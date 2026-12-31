import { landmarksOf, LANDS } from "@nelcota/game";
import type { Group } from "three";
import { float } from "three/tsl";

import { asDecoration } from "../drawing/instances";
import { pause } from "../drawing/pause";
import { fallingLeaves } from "../drawing/season";
import { createDriftingLeaves, createFireflies } from "../effects/drifting";
import { createFire } from "../effects/fire";
import { createFurniture } from "../props/furniture";
import { createEarth, createGround } from "../terrain/ground";
import { paintHeart } from "../terrain/heart-color";
import { tilesOfGround } from "../terrain/tiles";
import { createHeartRoots } from "./things/heart-roots";
import { createThings } from "./things/thing";

/** The Coração do Cajueiro without anybody: a floor of wood, the roots around it and one fire. */
export async function createHeart(): Promise<Group> {
  const land = LANDS.heart;
  const { arena, middle } = land;
  const { ground, glow } = paintHeart(middle);
  const heart = createGround(tilesOfGround(middle), createEarth(ground, glow));

  await pause();
  heart.add(await createFurniture(land), createThings(createHeartRoots(), [middle]));
  heart.add(...landmarksOf(land, "campfire").map(createFire));
  heart.add(
    asDecoration(createFireflies({ area: arena, count: 46, share: float(1) })),
    asDecoration(createDriftingLeaves({ area: arena, count: 90, share: fallingLeaves })),
  );

  return heart;
}
