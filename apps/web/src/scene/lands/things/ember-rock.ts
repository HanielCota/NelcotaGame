import { IcosahedronGeometry, MathUtils, Vector3 } from "three";
import { mix, mx_noise_float, positionWorld, sin, smoothstep, time } from "three/tsl";

import { paint } from "../../drawing/paint/paint";
import { createToonPaint } from "../../drawing/paint/toon";
import type { ThingPart } from "./thing";

/** A dark stone with fire inside, which is seen through its cracks. */
export function createEmberRock(): ThingPart[] {
  const rock = new IcosahedronGeometry(1, 2);
  const corners = rock.getAttribute("position");
  const corner = new Vector3();

  for (let index = 0; index < corners.count; index += 1) {
    corner.fromBufferAttribute(corners, index);

    // The same corner belongs to many triangles, so its place decides how much it moves.
    const place = Math.round((corner.x * 7 + corner.y * 13 + corner.z * 29) * 100);

    corner.multiplyScalar(0.82 + MathUtils.seededRandom(place + 4000) * 0.34);
    corners.setXYZ(index, corner.x, corner.y * 1.05 + 0.45, corner.z);
  }

  rock.computeVertexNormals();

  const cracks = mx_noise_float(positionWorld.mul(1.25)).abs();
  const breath = sin(time.mul(1.1).add(positionWorld.x)).mul(0.2).add(0.8);
  const fire = mix(paint("#e02a08"), paint("#ffb236"), smoothstep(0.05, 0.006, cracks));

  return [
    {
      geometry: rock,
      material: createToonPaint({
        color: "#4a3236",
        emissiveNode: fire.mul(smoothstep(0.08, 0.015, cracks)).mul(breath),
      }),
    },
  ];
}
