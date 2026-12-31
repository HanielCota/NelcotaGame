import { floorHeightAt, type PaperClone } from "@nelcota/game";
import { type BufferGeometry, CylinderGeometry, Group, OctahedronGeometry } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import { Copies } from "../../drawing/copies";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { createOutlinePaint } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { createPaperPaint, PAPER } from "../paper-look";
import { createSealedSheet } from "../paper-shapes";

export type ShownClone = PaperClone & { readonly seconds: number };

/** Three of each one of four people. */
const MOST = 12;
const LIMBS_EACH = 4;

const HIP = 1.02;
const SHOULDER = 1.86;
const HEAD = 2.3;
const RUN = { pace: 15, reach: 0.85, lean: 0.16, hop: 0.12 } as const;
const UNFOLDS_SECONDS = 0.18;

/** The seal hangs over the face, and moves with the wind of the run. */
const SEAL = { size: 0.62, out: 0.32, up: HEAD - 0.38, sway: 0.18 } as const;

/** The legs go against each other, and each arm against its leg. */
const LIMBS = [
  { aside: 0.19, height: HIP, phase: 0, width: 1, length: 1 },
  { aside: -0.19, height: HIP, phase: Math.PI, width: 1, length: 1 },
  { aside: 0.5, height: SHOULDER, phase: Math.PI, width: 0.68, length: 0.78 },
  { aside: -0.5, height: SHOULDER, phase: 0, width: 0.68, length: 0.78 },
] as const;

/** Only the corners, in triangles that share nothing, so pieces of any kind go together. */
function loosen(shape: BufferGeometry): BufferGeometry {
  const loose = shape.index === null ? shape : shape.toNonIndexed();

  loose.deleteAttribute("uv");
  loose.computeVertexNormals();

  return loose;
}

/** Four flat sides, as everything that is folded from one sheet. */
function foldTrunk(): BufferGeometry {
  return mergeGeometries(
    [
      new CylinderGeometry(0.54, 0.16, SHOULDER - HIP + 0.08, 4)
        .scale(1, 1, 0.5)
        .translate(0, (SHOULDER + HIP) / 2, 0),
      new CylinderGeometry(0.17, 0.4, 0.36, 4).scale(1, 1, 0.8).translate(0, HIP - 0.1, 0),
      new OctahedronGeometry(0.34, 1).scale(0.95, 1.12, 0.95).translate(0, HEAD, 0.04),
    ].map(loosen),
  );
}

function foldLimb(): BufferGeometry {
  return loosen(new CylinderGeometry(0.17, 0.08, 1, 4).translate(0, -0.5, 0));
}

/** The line of ink needs one direction for each corner, or it opens where two sides meet. */
function joinCorners(shape: BufferGeometry): BufferGeometry {
  const joined = shape.clone();

  joined.deleteAttribute("normal");

  const whole = mergeVertices(joined);

  whole.computeVertexNormals();

  return whole;
}

/** One piece of the body of all the clones, with its line of ink. */
function createPiece(shape: BufferGeometry, most: number): readonly [Copies, Copies] {
  const skin = new Copies(shape, createToonPaint({ color: PAPER.white }), most);
  const line = new Copies(joinCorners(shape), createOutlinePaint({ meters: 0.03 }), most);

  skin.object.castShadow = true;
  line.object.renderOrder = DRAW_ORDER.outline;

  return [skin, line];
}

function heightOf({ x, z, seconds }: ShownClone): number {
  return floorHeightAt({ x, z }) + Math.abs(Math.sin(seconds * RUN.pace)) * RUN.hop;
}

function sizeOf({ seconds }: ShownClone): number {
  return Math.min(0.1 + seconds / UNFOLDS_SECONDS, 1);
}

/** People of folded paper who run after somebody, with the seal that blows them up on the face. */
export function createPaperClones(): {
  readonly object: Group;
  readonly show: (clones: readonly ShownClone[]) => void;
} {
  const trunks = createPiece(foldTrunk(), MOST);
  const limbs = createPiece(foldLimb(), MOST * LIMBS_EACH);
  const seals = new Copies(
    createSealedSheet().translate(0, -1, 0), // it hangs from its upper side
    createPaperPaint(),
    MOST,
  );

  return {
    object: new Group().add(...[...trunks, ...limbs, seals].map(({ object }) => object)),
    show(clones) {
      const moving = clones.flatMap((clone) => LIMBS.map((limb) => ({ clone, limb })));

      for (const copies of trunks) {
        copies.show(clones, (each, clone) => {
          each.position.set(clone.x, heightOf(clone), clone.z);
          each.rotation.set(RUN.lean, clone.heading, 0);
          each.scale.setScalar(sizeOf(clone));
        });
      }

      seals.show(clones, (each, clone) => {
        const [ahead, east] = [Math.cos(clone.heading), Math.sin(clone.heading)];
        const out = SEAL.out + RUN.lean * HEAD;
        const top = SEAL.up + SEAL.size;

        each.position.set(
          clone.x + east * out,
          heightOf(clone) + top * sizeOf(clone),
          clone.z + ahead * out,
        );
        each.rotation.set(
          -0.25 + Math.sin(clone.seconds * RUN.pace * 2) * SEAL.sway,
          clone.heading,
          0,
        );
        each.scale.setScalar(SEAL.size * sizeOf(clone));
      });

      for (const copies of limbs) {
        copies.show(moving, (each, { clone, limb }) => {
          const [ahead, east] = [Math.cos(clone.heading), Math.sin(clone.heading)];
          const forward = RUN.lean * limb.height;

          each.position.set(
            clone.x + ahead * limb.aside + east * forward,
            heightOf(clone) + limb.height * sizeOf(clone),
            clone.z - east * limb.aside + ahead * forward,
          );
          each.rotation.set(
            Math.sin(clone.seconds * RUN.pace + limb.phase) * RUN.reach,
            clone.heading,
            0,
          );
          each.scale.set(limb.width, limb.length, limb.width).multiplyScalar(sizeOf(clone));
        });
      }
    },
  };
}
