import {
  type BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  Group,
  MathUtils,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { Hold } from "../../ice/ice-block";

const ROOTS = 5;
const THORNS_EACH = 7;

/** They come out of the ground around the feet, and go up around the legs. */
const FOOT_METERS = 0.95;
const WAIST_METERS = 0.4;
const HIGHEST_METERS = 1.35;
const TURN = 2.7; // in radians, from the ground to the end

const LENGTH_PIECES = 26;
const ROUND_PIECES = 6;
const THICK_METERS = 0.085;
const TIP_SHARE = 0.25;

const GROW_SECONDS = 0.16;
const LEAVE_SECONDS = 0.25;

const HERE = [new Matrix4()];
const UP = new Vector3(0, 1, 0);

function wayOf(root: number): CatmullRomCurve3 {
  const start = (root / ROOTS) * Math.PI * 2;
  const highest = HIGHEST_METERS * (0.72 + MathUtils.seededRandom(root + 1) * 0.28);

  return new CatmullRomCurve3(
    Array.from({ length: 7 }, (_, index) => {
      const share = index / 6;
      const away = MathUtils.lerp(FOOT_METERS, WAIST_METERS, Math.sqrt(share));
      const angle = start + share * TURN;

      return new Vector3(
        Math.sin(angle) * away,
        -0.12 + share ** 1.3 * highest,
        Math.cos(angle) * away,
      );
    }),
  );
}

/** A tube that gets thinner until its tip. */
function createRoot(way: CatmullRomCurve3): BufferGeometry {
  const root = new TubeGeometry(way, LENGTH_PIECES, THICK_METERS, ROUND_PIECES);
  const places = root.getAttribute("position");
  const corner = new Vector3();

  for (let index = 0; index < places.count; index += 1) {
    const share = Math.floor(index / (ROUND_PIECES + 1)) / LENGTH_PIECES;
    const middle = way.getPointAt(share);

    corner.fromBufferAttribute(places, index).sub(middle);
    corner.multiplyScalar(MathUtils.lerp(1, TIP_SHARE, share)).add(middle);
    places.setXYZ(index, corner.x, corner.y, corner.z);
  }

  return root;
}

/** Each thorn points to the outside, and a little up. */
function createThorns(way: CatmullRomCurve3): BufferGeometry[] {
  return Array.from({ length: THORNS_EACH }, (_, index) => {
    const place = way.getPointAt((index + 0.9) / (THORNS_EACH + 0.6));
    const out = new Vector3(place.x, 0.25 + (index % 2) * 0.3, place.z).normalize();

    return new ConeGeometry(0.05, 0.24, 5)
      .translate(0, 0.14, 0)
      .applyQuaternion(new Quaternion().setFromUnitVectors(UP, out))
      .translate(place.x, place.y, place.z);
  });
}

export interface ThornRoots {
  object: Group;
  /** Null when nothing holds the feet. */
  show: (hold: Hold | null) => void;
}

/** Prepares the shapes and the paints once, for everybody. */
export function createThornRootsMaker(): () => ThornRoots {
  const ways = Array.from({ length: ROOTS }, (_, root) => wayOf(root));
  const roots = mergeGeometries(ways.map(createRoot));
  const thorns = mergeGeometries(ways.flatMap(createThorns));
  const bark = createToonPaint({ color: "#4d8f2f" });
  const point = createToonPaint({ color: "#e3f27a" });

  return () => {
    const object = new Group().add(
      createOutlines(roots, HERE),
      createOutlines(thorns, HERE),
      createInstances({ geometry: roots, material: bark }, HERE),
      createInstances({ geometry: thorns, material: point }, HERE),
    );

    return {
      object,
      show(hold) {
        object.visible = hold !== null;

        if (hold === null) {
          return;
        }

        const born = MathUtils.smoothstep(hold.seconds, 0, GROW_SECONDS);
        const staying = MathUtils.smoothstep(hold.left, 0, LEAVE_SECONDS);
        const grown = Math.max(Math.min(born, staying), 0.02);

        // Out of the ground they go up, and around the legs they close.
        object.scale.set(1.25 - 0.25 * grown, grown, 1.25 - 0.25 * grown);
        object.rotation.y = (1 - born) * -0.9;
      },
    };
  };
}
