import { type ArrowKind, floorHeightAt } from "@nelcota/game";
import { Group, Mesh, type Object3D, PlaneGeometry, type Texture } from "three";
import { mix, positionLocal, sin, smoothstep, uniform, uv, vec2, vec3 } from "three/tsl";
import type { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createFlatPaint } from "../../drawing/paint/toon";
import { type DrawnArrow, FLIGHT_HEIGHT, tailShareOf } from "../../ice/ice-arrow";
import { ENGRAVING } from "../paper";

type FalconKind = Extract<ArrowKind, "paperFalcon">;
type Falcon = DrawnArrow & { readonly kind: FalconKind };

export const FALCON_LOOKS: Readonly<Record<FalconKind, { tail: { meters: number } }>> = {
  paperFalcon: { tail: { meters: 3.4 } },
};

const WING_METERS = 2.8;
const FLAPS = 22; // radians for each second
const TAIL_WIDTH = 1.5;

export function isFalconShot(arrow: DrawnArrow): arrow is Falcon {
  return Object.hasOwn(FALCON_LOOKS, arrow.kind);
}

/** Two strokes of ink that the points of the wings leave in the air. */
function paintTail(): MeshBasicNodeMaterial {
  const place = uv(); // y goes from 0, at the falcon, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const width = place.y
    .oneMinus()
    .mul(smoothstep(0, 0.08, place.y))
    .mul(0.3);
  const hair = brushNoise(vec2(place.x.mul(9), place.y.mul(3)))
    .sub(0.5)
    .mul(place.y)
    .mul(0.3);
  const inside = width.sub(aside.sub(0.72).abs()).add(hair);

  return createGlowPaint({
    colorNode: mix(paint(ENGRAVING.turquoise), paint(ENGRAVING.paper), past(inside, 0.12)),
    opacityNode: past(inside, 0).mul(0.9),
  });
}

export interface FlyingFalcon {
  object: Object3D;
  show: (falcon: Falcon) => void;
}

/** Makes the falcons of the third cut, seen from above with the wings open. */
export function createFalconMaker(picture: Texture): () => FlyingFalcon {
  const sheet = new PlaneGeometry(WING_METERS, WING_METERS, 8, 1).rotateX(Math.PI / 2);
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const tailPaint = paintTail();

  return () => {
    const age = uniform(0);
    const wings = createFlatPaint({
      map: picture,
      alphaTest: 0.5,
      emissive: "#ffffff",
      emissiveMap: picture,
      emissiveIntensity: 0.3,
    });
    const beat = sin(age.mul(FLAPS)).mul(0.3).add(0.22);

    wings.positionNode = positionLocal.add(vec3(0, positionLocal.x.abs().mul(beat), 0));

    const bird = new Mesh(sheet, wings);
    const tail = new Mesh(tailShape, tailPaint);
    const object = new Group().add(bird, tail);

    bird.castShadow = true;
    tail.renderOrder = DRAW_ORDER.effect;

    return {
      object,
      show(falcon) {
        const { kind, x, z, heading, seconds, stoppedSeconds } = falcon;
        const { meters } = FALCON_LOOKS[kind].tail;

        age.value = seconds;
        bird.visible = stoppedSeconds === null;
        tail.scale.set(TAIL_WIDTH, 1, meters * tailShareOf(falcon, meters));
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);
        object.rotation.y = heading;
      },
    };
  };
}
