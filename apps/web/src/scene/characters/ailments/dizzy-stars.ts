import { ExtrudeGeometry, Group, MathUtils, Matrix4, Shape, Vector3 } from "three";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { Hold } from "../../ice/ice-block";
import { TO_CAMERA } from "../../view/camera";

const STARS = 4;
const POINTS = 5;
const OUTER_METERS = 0.21;
const INNER_METERS = 0.1;
const ORBIT_METERS = 0.62;
const TURNS_PER_SECOND = 4.6; // in radians
const HEAD_METERS = 2.75;
const CHANGE_SECONDS = 0.2;

const HERE = [new Matrix4()];

function createStarShape(): Shape {
  const corners = Array.from({ length: POINTS * 2 }, (_, index) => {
    const angle = (index / (POINTS * 2)) * Math.PI * 2;
    const reach = index % 2 === 0 ? OUTER_METERS : INNER_METERS;

    return { x: Math.sin(angle) * reach, y: Math.cos(angle) * reach };
  });
  const shape = new Shape();

  for (const [index, { x, y }] of corners.entries()) {
    if (index === 0) {
      shape.moveTo(x, y);
      continue;
    }

    shape.lineTo(x, y);
  }

  return shape.closePath();
}

export interface DizzyStars {
  object: Group;
  /** Null when the head is clear. */
  show: (hold: Hold | null) => void;
}

/** Stars that turn over the head of who was hit on it. They always look at the camera. */
export function createDizzyStarsMaker(): () => DizzyStars {
  const geometry = new ExtrudeGeometry(createStarShape(), {
    depth: 0.05,
    bevelSize: 0.02,
    bevelThickness: 0.03,
    bevelSegments: 1,
  }).center();
  const material = createToonPaint({ color: "#ffd92e" });
  const eye = new Vector3().copy(TO_CAMERA);

  return () => {
    const object = new Group();
    const stars = Array.from({ length: STARS }, () => {
      const star = new Group().add(
        createOutlines(geometry, HERE),
        createInstances({ geometry, material }, HERE),
      );

      star.lookAt(eye);
      object.add(star);

      return star;
    });

    object.position.y = HEAD_METERS;

    return {
      object,
      show(hold) {
        object.visible = hold !== null;

        if (hold === null) {
          return;
        }

        const { seconds, left } = hold;
        const size = Math.min(
          MathUtils.smoothstep(seconds, 0, CHANGE_SECONDS),
          MathUtils.smoothstep(left, 0, CHANGE_SECONDS),
        );

        for (const [index, star] of stars.entries()) {
          const angle = seconds * TURNS_PER_SECOND + (index / STARS) * Math.PI * 2;

          star.position.set(
            Math.sin(angle) * ORBIT_METERS,
            Math.sin(angle * 2) * 0.08,
            Math.cos(angle) * ORBIT_METERS,
          );
          star.scale.setScalar(Math.max(size, 0.01));
        }
      },
    };
  };
}
