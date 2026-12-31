import { type BufferGeometry, Group, Mesh } from "three";
import {
  attribute,
  float,
  mix,
  normalWorld,
  positionGeometry,
  smoothstep,
  step,
  vec3,
} from "three/tsl";
import { BackSide, FrontSide, MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";

/** The same few blues in everything of ice. */
export const ICE = {
  ink: "#1f4f9e",
  deep: "#2f7fe0",
  blue: "#58b8f8",
  pale: "#a9e4ff",
  light: "#e6faff",
} as const;

/** What a crystal of any color needs. */
type CrystalTones = Readonly<Record<keyof typeof ICE, string>>;

const LINE_METERS = 0.022;

const bevel = attribute<"vec3">("bevel", "vec3");
const tall = bevel.z;

/** The faces take the light in steps, and the point is clearer than the foot. */
function facets(tones: CrystalTones): Node<"vec3"> {
  const lit = normalWorld.dot(vec3(-0.5, 0.5, 0.7).normalize());
  const shade = mix(paint(tones.deep), paint(tones.blue), step(-0.05, lit));
  const face = mix(shade, paint(tones.pale), step(0.45, lit));

  return mix(face, paint(tones.light), smoothstep(0.35, 1.05, tall).mul(0.6));
}

/** 1 on the edges between two faces, where ice shines. */
function edges(width: number): Node<"float"> {
  return past(bevel.x.min(bevel.y).negate(), -width);
}

/** Where each corner goes, when the ice moves by itself. */
export type Moves = (corner: Node<"vec3">) => Node<"vec3">;

const still: Moves = (corner) => corner;

interface HardIceLook {
  moves?: Moves;
  /** Drawn after the night that some skills bring, so it keeps its light. */
  isOverNight?: boolean;
  tones?: CrystalTones;
}

/** Hard ice, with the dark line of everything in this world, in blue. */
export function createHardIce(
  shape: BufferGeometry,
  { moves = still, isOverNight = false, tones = ICE }: HardIceLook = {},
): Group {
  const line = new Mesh(
    shape,
    new MeshBasicNodeMaterial({
      side: BackSide,
      transparent: isOverNight,
      colorNode: paint(tones.ink),
      positionNode: moves(
        positionGeometry.add(attribute<"vec3">("way", "vec3").mul(float(LINE_METERS))),
      ),
    }),
  );
  const body = new Mesh(
    shape,
    new MeshBasicNodeMaterial({
      transparent: isOverNight,
      colorNode: mix(facets(tones), vec3(1), edges(0.09)),
      positionNode: moves(positionGeometry),
    }),
  );

  line.renderOrder = isOverNight ? DRAW_ORDER.effect : DRAW_ORDER.outline;
  body.renderOrder = isOverNight ? DRAW_ORDER.front : 0;
  body.castShadow = true;

  return new Group().add(line, body);
}

/** Ice that shows who is inside it. */
export function createClearIce(shape: BufferGeometry): Mesh {
  const lit = normalWorld.dot(vec3(-0.5, 0.5, 0.7).normalize());
  const isLit = step(0.1, lit);
  const face = mix(float(0.66), float(0.46), isLit);
  const water = mix(paint("#3f9df0"), paint("#8fdcff"), isLit);
  const frosted = mix(face, float(0.8), smoothstep(0.55, 1, tall));
  const clear = new Mesh(
    shape,
    createGlowPaint({
      side: FrontSide,
      colorNode: mix(
        mix(water, paint(ICE.light), smoothstep(0.55, 1.1, tall)),
        vec3(1),
        edges(0.03),
      ),
      opacityNode: mix(frosted, float(0.95), edges(0.03)),
    }),
  );

  clear.renderOrder = DRAW_ORDER.effect;

  return clear;
}
