import type { Land } from "@nelcota/game";
import { BoxGeometry, Euler, Group, MathUtils, Matrix4, Quaternion, Vector3 } from "three";

import { createInstances } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { WOOD_PAINT } from "./wood";

const RAIL_HEIGHTS = [0.38, 0.72];

/** The posts of a gate are thicker and taller, so it is seen from far where to pass. */
const GATE_POST = new Vector3(1.75, 1.45, 1.75);

/** A fence always ends at a gate. */
function placePosts(posts: Vector3[]): Matrix4[] {
  return posts.map((place, number) => {
    const post = new Matrix4().makeRotationY(number * 0.7).setPosition(place);
    const isGate = number === 0 || number === posts.length - 1;

    return isGate ? post.scale(GATE_POST) : post;
  });
}

/** A rail goes from one post to the next, a little crooked, as if made by hand. */
function railsBetween(posts: Vector3[], fence: number): Matrix4[] {
  return posts.slice(1).flatMap((end, index) => {
    const start = posts[index] ?? end;
    const along = end.clone().sub(start);
    const crooked = (MathUtils.seededRandom(fence * 1000 + index) - 0.5) * 0.07;
    const turn = new Quaternion().setFromEuler(
      new Euler(0, Math.atan2(-along.z, along.x), crooked, "YXZ"),
    );

    return RAIL_HEIGHTS.map((height) =>
      new Matrix4().compose(
        start.clone().lerp(end, 0.5).setY(height),
        turn,
        new Vector3(along.length() + 0.15, 1, 1),
      ),
    );
  });
}

export function createFences({ fences: lines }: Pick<Land, "fences">): Group {
  const post = new BoxGeometry(0.17, 1, 0.17).translate(0, 0.45, 0);
  const rail = new BoxGeometry(1, 0.13, 0.07);
  const fences = new Group();

  lines.forEach((places, index) => {
    const posts = places.map(({ x, z }) => new Vector3(x, 0, z));
    const postPlaces = placePosts(posts);

    fences.add(
      createOutlines(post, postPlaces),
      createInstances({ geometry: post, material: WOOD_PAINT }, postPlaces),
      createInstances({ geometry: rail, material: WOOD_PAINT }, railsBetween(posts, index)),
    );
  });

  return fences;
}
