import { COCOON, type Cocoon, floorHeightAt, smoothstep as stepOf } from "@nelcota/game";
import { Group, LatheGeometry, Mesh, Vector2, Vector3 } from "three";
import { abs, atan, fract, mix, positionGeometry, step, uniform } from "three/tsl";
import type { MeshBasicNodeMaterial, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { createOutlinePaint } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { bodyMetersOf } from "../../enemies/enemy-looks";
import type { ShownEnemy } from "../../enemies/stance";
import { createLeafSwirl } from "../../imperial/leaves/leaf-swirl";
import { PAPER } from "../paper-look";
import { LOOSE_SHEETS } from "./loose-sheets";

export type ShownCocoon = Cocoon & { readonly seconds: number };

/** From the ground to the top, 1 high: the feet close, the shoulders are wide. */
const OUTLINE = [
  [0.001, 0],
  [0.5, 0.02],
  [0.72, 0.2],
  [0.96, 0.48],
  [0.98, 0.66],
  [0.7, 0.84],
  [0.4, 0.97],
  [0.001, 1],
] as const;

const SHEETS = 70;
const { closesAt, holdsFor } = COCOON;
const BURSTS_AT = closesAt + holdsFor;
/** The light inside gets stronger before it blows up. */
const WARNS_SECONDS = 1.1;
const NOBODY = { radius: 0.7, height: 1.7 } as const;

/** Strips that cross each other from the feet to the head, with red light in the gaps at the end. */
function paintStrips(
  closed: UniformNode<"float", number>,
  heat: UniformNode<"float", number>,
): MeshBasicNodeMaterial {
  const { x, y, z } = positionGeometry;
  const around = atan(x, z).div(Math.PI * 2);
  const rising = y.mul(8).add(around.mul(3));
  const falling = y.mul(8).sub(around.mul(3)).add(0.4);
  // Every other strip goes over the ones of the other way.
  const isOver = step(0.5, fract(rising.mul(0.5)));
  const across = mix(fract(falling), fract(rising), isOver);
  const tone = mix(paint(PAPER.shade), paint(PAPER.white), isOver);
  const gap = mix(paint(PAPER.fold), paint(PAPER.seal), heat.mul(3).clamp(0, 1));
  const lit = mix(gap, paint(PAPER.light), past(heat, 0.75));
  const isGap = past(abs(across.sub(0.5)).add(heat.mul(0.14)), 0.43);

  return createGlowPaint({
    transparent: true,
    depthWrite: true,
    colorNode: mix(tone, lit, isGap),
    opacityNode: past(closed.sub(y), 0),
    alphaTest: 0.5,
  });
}

/** The sheets fly to somebody, close around them as a mummy, and blow up. */
export function createWhiteCocoon(): {
  readonly object: Group;
  readonly show: (cocoon: ShownCocoon, foe: ShownEnemy | undefined) => void;
} {
  const closed = uniform(0);
  const heat = uniform(0);
  const shell = new Mesh(
    new LatheGeometry(
      OUTLINE.map(([x, y]) => new Vector2(x, y)),
      20,
    ),
    paintStrips(closed, heat),
  );
  const line = new Mesh(shell.geometry, createOutlinePaint({ meters: 0.03 }));
  const swirl = createLeafSwirl(SHEETS, LOOSE_SHEETS);
  const middle = new Vector3();
  let before = 0;

  shell.castShadow = true;
  line.renderOrder = DRAW_ORDER.outline;
  shell.add(line);

  return {
    object: new Group().add(shell, swirl.object),
    show({ x, z, seconds }, foe) {
      const { radius, height } = foe === undefined ? NOBODY : bodyMetersOf(foe.kind);
      const passed = Math.max(seconds - before, 0);
      const warning = stepOf(seconds, BURSTS_AT - WARNS_SECONDS, BURSTS_AT);
      const swell = 1 + warning * 0.14 + Math.sin(seconds * 34) * 0.03 * warning;
      const struggle = Math.sin(seconds * 9) * 0.05 * (1 - warning);

      before = seconds;
      closed.value = stepOf(seconds, closesAt * 0.25, closesAt) * 1.02;
      heat.value = warning;
      line.visible = closed.value > 1;
      shell.position.set(x, floorHeightAt({ x, z }) - 0.05, z);
      shell.rotation.set(0, seconds * 0.4, struggle);
      shell.scale.set(radius * 1.25 * swell, height * 1.12, radius * 1.25 * swell);
      middle.set(x, floorHeightAt({ x, z }), z);
      swirl.follow(
        {
          middle,
          radius: radius + (seconds < closesAt ? 1.6 : 0.7),
          height: height * 1.1,
          pace: seconds < closesAt ? 12 : 3 + warning * 6,
          share: seconds < closesAt ? 1 : 0.35,
          roundness: 0,
        },
        passed,
      );
    },
  };
}
