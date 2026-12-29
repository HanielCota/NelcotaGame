import { type SunflowerKind, SUNFLOWERS } from "@nelcota/game";
import { Group } from "three";
import { attribute, positionLocal } from "three/tsl";

import oldUrl from "../../../assets/models/plants/sunflower-old.glb";
import proudUrl from "../../../assets/models/plants/sunflower-proud.glb";
import twinsUrl from "../../../assets/models/plants/sunflower-twins.glb";
import youngUrl from "../../../assets/models/plants/sunflower-young.glb";
import { byChunk, createInstances, placeMatrix } from "../drawing/instances";
import { loadModel } from "../drawing/model";
import { createOutlinePaint, createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { windPush } from "../drawing/wind";

const MODELS: Record<SunflowerKind, string> = {
  proud: proudUrl,
  twins: twinsUrl,
  young: youngUrl,
  old: oldUrl,
};
const OUTLINE_METERS = 0.013; // the common line would close the gaps between the petals
const SWAY = 0.022;

/** The root holds on, and the heavy flower goes with the wind. The line goes with its shape. */
const height = attribute<"vec3">("position", "vec3").y;
const push = windPush(height.mul(height).mul(SWAY), positionLocal);
const outline = createOutlinePaint({ meters: OUTLINE_METERS, push });

async function createKind(kind: SunflowerKind): Promise<Group> {
  const { geometry, map } = await loadModel(MODELS[kind]);
  const material = createToonPaint({ map, positionNode: positionLocal.add(push) });
  const flowers = new Group();

  for (const chunk of byChunk(SUNFLOWERS.filter((flower) => flower.kind === kind))) {
    const places = chunk.map(placeMatrix);

    flowers.add(
      createOutlines(geometry, places, outline),
      createInstances({ geometry, material }, places),
    );
  }

  return flowers;
}

/** The small crop beside the trail that leaves the ranch, and the few that grew alone. */
export async function createSunflowers(): Promise<Group> {
  const kinds = ["proud", "twins", "young", "old"] as const satisfies SunflowerKind[];

  return new Group().add(...(await Promise.all(kinds.map(createKind))));
}
