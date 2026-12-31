import { DEEPEST_STEP_METERS, heightAt, smoothstep, type TerrainPoint } from "@nelcota/game";
import { positionLocal, sin, time, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

export const WATER_LEVEL_METERS = -0.2;

// The bank goes down between these two distances to the water of the map.
const DRY_METERS = 0.2;
const DEEP_METERS = -1.2;
const TELLING_METERS = 0.12;
const HALVINGS = 12; // less than a millimeter

type WaterBed = Pick<TerrainPoint, "water" | "shallow">;

/** Where the surface touches a bank of this depth, measured from the water of the map. */
function shoreAt(shallow: number): number {
  let dry = DRY_METERS;
  let wet = DEEP_METERS;

  for (let halving = 0; halving < HALVINGS; halving += 1) {
    const middle = (dry + wet) / 2;
    const isUnder = heightAt({ water: middle, shallow }) < WATER_LEVEL_METERS;

    dry = isUnder ? dry : middle;
    wet = isUnder ? middle : wet;
  }

  return (dry + wet) / 2;
}

// Only the edges of the marsh and the ford have intermediate depths.
const DEEP_SHORE = shoreAt(0);
const SHALLOW_SHORE = shoreAt(1);

/** Meters to where the surface touches the bank. Negative under water. */
export function metersToShore({ water, shallow }: WaterBed): number {
  if (shallow === 0) {
    return water - DEEP_SHORE;
  }

  return water - (shallow === 1 ? SHALLOW_SHORE : shoreAt(shallow));
}

/** 0 where feet can go and 1 where the water is too deep, so its color tells where the way ends. */
export function deepnessOf(bed: WaterBed): number {
  const depth = -heightAt(bed);

  return smoothstep(
    depth,
    DEEPEST_STEP_METERS - TELLING_METERS,
    DEEPEST_STEP_METERS + TELLING_METERS,
  );
}

/** How far the small waves take what floats. Neighbours move almost together. */
function floatPush(place: Node<"vec3">): Node<"vec3"> {
  const slow = time.mul(0.7).add(place.x.mul(0.6)).add(place.z.mul(0.35));
  const quick = time.mul(1.1).add(place.x.mul(0.4)).sub(place.z.mul(0.8));

  return vec3(sin(slow).mul(0.05), sin(quick).mul(0.012), sin(quick.add(1.3)).mul(0.04));
}

/** Where each corner of something that floats is now, for the paint of that thing. */
export function floatingPlace(): Node<"vec3"> {
  return positionLocal.add(floatPush(positionLocal));
}
