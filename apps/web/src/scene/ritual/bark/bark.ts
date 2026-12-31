import type { MiniBossKind } from "@nelcota/game";
import { type BufferGeometry, Color, Group, Mesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { attribute, luminance, mix, positionGeometry, smoothstep, uniform, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createOutlinePaint } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { createToonPaint } from "../../drawing/paint/toon";
import { BARK_PARTS } from "./bark-parts";
import { CENTER_ATTRIBUTE, ORDER_ATTRIBUTE } from "./bark-piece";
import { createPlates, type PlateLook } from "./bark-plates";

/** Stone, dry mud, gold and thorns, and the skins of the two bosses of the other lands. */
const PLATES: Readonly<Record<MiniBossKind, PlateLook>> = {
  stoneCashew: {
    tones: ["#8089a0", "#969fb6", "#6d758b"],
    inside: "#4a5066",
    relief: 0.07,
    ribs: 0,
  },
  mudCashew: {
    tones: ["#8a5a32", "#a06d3f", "#744824"],
    inside: "#4a2c14",
    relief: 0.03,
    ribs: 0,
  },
  goldCashew: {
    tones: ["#ffc02b", "#ffd75a", "#f0a01c"],
    inside: "#a35f10",
    relief: 0.04,
    ribs: 0,
  },
  queenNut: { tones: ["#4f9a3a", "#3c7f33", "#67b045"], inside: "#24502a", relief: 0.05, ribs: 9 },
  crabCashew: {
    tones: ["#f0532f", "#e2411f", "#ff6f47"],
    inside: "#8f2410",
    relief: 0.03,
    ribs: 0,
  },
  cactusCashew: {
    tones: ["#4c8f45", "#3c7a3d", "#5fa34d"],
    inside: "#23502b",
    relief: 0.01,
    ribs: 12,
  },
};

/** What the boss gives to its bark while it lives, as light that comes and goes. */
const LIGHTS: Readonly<Record<MiniBossKind, string>> = {
  stoneCashew: "#ff8a1f",
  mudCashew: "#ff9b3d",
  goldCashew: "#ffe27a",
  queenNut: "#d26bff",
  crabCashew: "#ffb08a",
  cactusCashew: "#e6ff7a",
};

const GAP_METERS = 0.15;
const SHRINK = 0.17;

/** Before the last blow, only this share of the pieces has fallen. */
const FALLEN_SHARE = 0.42;
const FLY_METERS = 2.6;

export interface BarkState {
  /** 1 while the boss lives, and then it loses its light. */
  readonly held: number;
  /** From 0, whole, to 1, about to break. */
  readonly open: number;
  /** From 0 to 1, how far the pieces already flew. */
  readonly burst: number;
  /** From 1, right after a blow, to 0. */
  readonly shine: number;
  readonly age: number;
}

export interface Bark {
  readonly object: Group;
  show: (state: BarkState) => void;
}

function createLife() {
  return {
    held: uniform(1),
    open: uniform(0),
    burst: uniform(0),
    shine: uniform(0),
    age: uniform(0),
  };
}

/** Each piece goes out from its own middle, gets a little smaller, falls when its time comes and flies at the end. */
function placePieces({ open, burst }: ReturnType<typeof createLife>): Node<"vec3"> {
  const center = attribute<"vec3">(CENTER_ATTRIBUTE, "vec3");
  const order = attribute<"float">(ORDER_ATTRIBUTE, "float");
  const outward = vec3(center.x, 0.25, center.z).normalize();
  const fallen = smoothstep(order, order.add(0.06), open.mul(FALLEN_SHARE));
  const size = open.mul(SHRINK).oneMinus().mul(fallen.oneMinus()).mul(burst.oneMinus());
  const flight = burst.mul(FLY_METERS).mul(order.mul(0.6).add(0.7));
  const drop = fallen.mul(center.y).add(burst.mul(burst).mul(1.4)).sub(burst.mul(1.3));

  return positionGeometry
    .sub(center)
    .mul(size)
    .add(center)
    .add(outward.mul(open.mul(GAP_METERS).add(flight)))
    .sub(vec3(0, drop, 0));
}

const shapes = new Map<MiniBossKind, BufferGeometry>();

/** The same boss comes back in other phases, and its bark is always the same. */
function shapeOf(boss: MiniBossKind): BufferGeometry {
  const known = shapes.get(boss);

  if (known !== undefined) {
    return known;
  }

  const pieces = [...createPlates(PLATES[boss]), ...BARK_PARTS[boss]()].map((piece) => {
    const plain = piece.index === null ? piece : piece.toNonIndexed();

    return plain.deleteAttribute("uv");
  });
  const shape = mergeGeometries(pieces);

  shapes.set(boss, shape);

  return shape;
}

/** The bark around one tree, in pieces that open little by little and let the light out. */
export function createBark(boss: MiniBossKind): Bark {
  const life = createLife();
  const { held, shine, age } = life;
  const positionNode = placePieces(life);
  const color = attribute<"vec3">("color", "vec3");
  // Without its boss the bark is only an old shell.
  const dull = mix(vec3(luminance(color)), color, 0.45).mul(0.82);
  const breath = age.mul(2.2).sin().mul(0.5).add(0.5);
  const light = paint(LIGHTS[boss]);
  const shape = shapeOf(boss);
  const body = new Mesh(
    shape,
    createToonPaint({
      positionNode,
      colorNode: mix(dull, color, held),
      emissiveNode: light.mul(held.mul(breath.mul(0.16).add(0.04)).add(shine.mul(0.75))),
    }),
  );
  const outlinePaint = createOutlinePaint({ meters: 0.02 });
  const line = new Mesh(shape, outlinePaint);
  const object = new Group().add(line, body);

  // The line follows the pieces, and its paint only knows how to follow a push.
  outlinePaint.positionNode = positionNode.add(
    attribute<"vec3">("normal", "vec3").mul(life.burst.oneMinus().mul(0.022)),
  );
  line.renderOrder = DRAW_ORDER.outline;
  body.castShadow = true;
  body.receiveShadow = true;

  return {
    object,
    show(state) {
      for (const key of ["held", "open", "burst", "shine", "age"] as const) {
        life[key].value = state[key];
      }

      object.visible = state.burst < 1;
    },
  };
}

/** The strength of the tree inside the bark, which appears between the pieces. */
export function createHeartPaint(): {
  paint: MeshBasicNodeMaterial;
  show: (strength: number) => void;
} {
  const strength = uniform(0);
  const dark = new Color("#3b2410");
  const heart = new MeshBasicNodeMaterial();

  heart.colorNode = mix(vec3(dark.r, dark.g, dark.b), paint("#ffd34d"), strength);

  return {
    paint: heart,
    show(value) {
      strength.value = value;
    },
  };
}
