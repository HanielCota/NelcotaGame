import { ATTACKS, floorHeightAt, pointAhead } from "@nelcota/game";
import { Group, MathUtils, Matrix4, Mesh, OctahedronGeometry } from "three";
import { positionLocal } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createInstances } from "../../drawing/instances";
import { createGlowPaint } from "../../drawing/paint/brush";
import { createOutlines } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { createToonPaint } from "../../drawing/paint/toon";
import type { ShownEnemy } from "../stance";
import { attackSeconds } from "./coming-blows";

const HEIGHT = 1;
const TRAIL_METERS = 6;

/** It crosses the field in this time, and its middle passes there when the blow lands. */
const LEAVES_AT = 0.03;
const FLIGHT_SECONDS = 0.24;
const TURNS_PER_SECOND = 20; // in radians

const HERE = [new Matrix4()];

export interface RoyalThorn {
  object: Group;
  show: (enemy: ShownEnemy) => void;
}

function shareOf(enemy: ShownEnemy): number {
  return ((attackSeconds(enemy) ?? -1) - LEAVES_AT) / FLIGHT_SECONDS;
}

/** After the thorn is gone, its light takes this much longer to get there. */
const LAST_SHARE = 1.4;

/** If the straight shot of this enemy is in the air now, or at least its light. */
export function isShooting(enemy: ShownEnemy): boolean {
  const { action } = enemy;
  const share = shareOf(enemy);

  return (
    action.kind === "attack" && action.attack === "royalShot" && share >= 0 && share <= LAST_SHARE
  );
}

/** A thorn as big as a person, with a trail of light behind it. */
export function createThornMaker(): () => RoyalThorn {
  const geometry = new OctahedronGeometry(1).scale(0.42, 0.42, 1.7);
  const material = createToonPaint({ color: "#a6e22e" });
  const trail = new OctahedronGeometry(1)
    .scale(0.62, 0.62, TRAIL_METERS / 2)
    .translate(0, 0, -TRAIL_METERS / 2);
  const light = createGlowPaint({
    colorNode: paint("#e9a3ff"),
    opacityNode: positionLocal.z.div(TRAIL_METERS).add(1).clamp(0, 1).mul(0.7),
  });

  return () => {
    const object = new Group();
    const thorn = new Group();
    const tail = new Mesh(trail, light);

    tail.renderOrder = DRAW_ORDER.effect;
    object.rotation.order = "YXZ";
    thorn.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));
    object.add(thorn, tail);

    return {
      object,
      show(enemy) {
        const { action, actionSeconds } = enemy;

        if (action.kind !== "attack") {
          return;
        }

        const [zone] = ATTACKS.royalShot.zones(action);

        if (zone === undefined || zone.shape.kind !== "lane") {
          return;
        }

        const { shape } = zone;
        const flown = Math.max(shareOf(enemy), 0) * shape.meters;
        const ahead = Math.min(flown, shape.meters);
        const { x, z } = pointAhead(shape, shape.heading, ahead);
        // The light is born with the shot, and never goes through who shot it.
        const behind = MathUtils.clamp(ahead - (flown - TRAIL_METERS), 0.01, ahead + 0.01);

        thorn.visible = flown <= shape.meters;
        tail.scale.z = Math.min(behind / TRAIL_METERS, 1);

        object.position.set(x, floorHeightAt(enemy) + HEIGHT, z);
        object.rotation.set(0, shape.heading, actionSeconds * TURNS_PER_SECOND);
      },
    };
  };
}
