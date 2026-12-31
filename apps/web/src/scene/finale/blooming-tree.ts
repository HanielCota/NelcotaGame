import { FINALE_ALTAR, floorHeightAt } from "@nelcota/game";
import {
  BackSide,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from "three";
import { normalView, positionGeometry, smoothstep, uniform, uv } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createInstances } from "../drawing/instances";
import { createGlowPaint } from "../drawing/paint/brush";
import { createToonPaint } from "../drawing/paint/toon";
import { createCashewTrees } from "../trees/cashew-tree";
import { createCrownPainter, type CrownPainter, type CrownPlan } from "../trees/crown";
import { BLOOM, treeSizeAt } from "./altar-path";

const TREE_SCALE = 1.9;
const FLOWERS_PER_TIP = 7;
const FLOWER_TONES = ["#ff9cc0", "#ffd0e0", "#f76d9f", "#fff0f4"] as const;
const FEW_FRUITS = 0.2;

const BEAM = { height: 24, top: 2.4, ground: 4.6, strength: 0.34 } as const;

/** Small bunches over the leaves, on the side of the sky. */
function growFlowers({ fruitTips }: CrownPlan) {
  const places = fruitTips.flatMap((tip, tipIndex) =>
    Array.from({ length: FLOWERS_PER_TIP }, (_, index) => {
      const random = (key: number): number =>
        MathUtils.seededRandom(tipIndex * 97 + index * 13 + key);
      const turn = random(1) * Math.PI * 2;
      const away = 0.2 + random(2) * 0.75;
      const place = new Vector3()
        .setFromMatrixPosition(tip)
        .add(new Vector3(Math.sin(turn) * away, 0.42 - away * 0.35, Math.cos(turn) * away));

      return new Matrix4().compose(
        place,
        new Quaternion(),
        new Vector3().setScalar(0.09 + random(3) * 0.1),
      );
    }),
  );

  return createInstances(
    {
      geometry: new IcosahedronGeometry(1, 1).scale(1.25, 0.8, 1.25),
      material: createToonPaint({}),
      tones: FLOWER_TONES,
      castShadow: false,
    },
    places,
  );
}

function createFloweredCrown(): CrownPainter {
  const paintCrown = createCrownPainter();

  return (plan) => [...paintCrown({ ...plan, fruitChance: FEW_FRUITS }), growFlowers(plan)];
}

/** The sun, through the hole that he left in the roof. */
function createBeam() {
  const light = uniform(0);
  // Softer towards its sides, or it would look like a tube of glass.
  const edge = smoothstep(0, 1, normalView.z.abs()).pow(1.8);
  const beam = new Mesh(
    new CylinderGeometry(BEAM.top, BEAM.ground, BEAM.height, 28, 1, true).translate(
      0,
      BEAM.height / 2,
      0,
    ),
    createGlowPaint({
      color: "#ffe9a8",
      side: BackSide, // behind the tree and the people, who keep their own colors
      opacityNode: smoothstep(0, 2.5, positionGeometry.y)
        .mul(uv().y.oneMinus().mul(0.6).add(0.4))
        .mul(edge)
        .mul(light)
        .mul(BEAM.strength),
    }),
  );

  beam.renderOrder = DRAW_ORDER.effect;

  return { beam, light };
}

export interface BloomingTree {
  readonly object: Group;
  /** Since the seed was planted. Null before that. */
  show: (seconds: number | null) => void;
}

/** What grows from the last chestnut: a cashew tree full of flowers, under the light of the sun. */
export async function createBloomingTree(): Promise<BloomingTree> {
  // Its lowest branch grows to the north, so nobody plays behind the leaves.
  const tree = await createCashewTrees(
    { orchard: [{ x: 0, z: 0, turn: 1.9, scale: 1 }] },
    createFloweredCrown(),
  );
  const { beam, light } = createBeam();
  const object = new Group().add(tree, beam);

  object.position.set(FINALE_ALTAR.x, floorHeightAt(FINALE_ALTAR), FINALE_ALTAR.z);

  return {
    object,
    show(seconds) {
      const size = seconds === null ? 0 : treeSizeAt(seconds);

      object.visible = seconds !== null;
      tree.visible = size > 0.01;
      tree.scale.setScalar(Math.max(size, 0.01) * TREE_SCALE);
      light.value = MathUtils.smoothstep(seconds ?? 0, 0, BLOOM.beam);
    },
  };
}
