import { floorHeightAt } from "@nelcota/game";
import { Group } from "three";
import { atan, float, hash, max, mix, smoothstep, step, uniform } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundDisc, discSpot, type GroundDisc } from "../../eclipse/ground-disc";
import type { Lasting } from "../../imperial/blades/lasting";
import { createShockCrown, CROWN_SECONDS } from "../../skills/shock-crown";
import { STORM } from "../storm-paint";

interface BlastLook {
  /** In meters, as far as it hurts. */
  readonly reach: number;
  readonly height: number;
  readonly seconds: number;
  /** How many lines of lightning run away from the middle. */
  readonly rays: number;
}

const FULL_TURN = Math.PI * 2;

/** Lines of lightning that run over the ground, from the middle to a ring that opens. */
function createRays(
  age: UniformNode<"float", number>,
  turn: UniformNode<"float", number>,
  { reach, rays }: BlastLook,
): GroundDisc {
  const far = discSpot.length();
  const opened = age.mul(3.2).clamp(0, 1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.3, 1, age).oneMinus();
  const piece = far.mul(9).floor();
  const bent = hash(piece.add(turn.mul(97)))
    .sub(0.5)
    .mul(0.3);
  const next = hash(piece.add(1).add(turn.mul(97)))
    .sub(0.5)
    .mul(0.3);
  const zigzag = mix(bent, next, far.mul(9).fract());
  const slice = atan(discSpot.x, discSpot.y).div(FULL_TURN).add(zigzag.mul(0.12)).add(turn);
  const aside = slice.mul(rays).fract().sub(0.5).abs().mul(2);
  // As wide near the border as near the middle, and thinner when it goes away.
  const width = left
    .mul(0.05)
    .div(far.max(0.12))
    .mul(float(8 / rays))
    .add(0.002);
  const lines = past(width.sub(aside), 0)
    .mul(step(far, opened.mul(0.96)))
    .mul(step(smoothstep(0.35, 1, age), far));
  const border = ring(far, opened.mul(0.97), left.mul(0.022).add(0.002));
  const flash = smoothstep(0, 0.35, age)
    .oneMinus()
    .mul(smoothstep(1, 0, far));
  const lit = max(lines, border);

  return createGroundDisc(
    createGlowPaint({
      colorNode: mix(
        paint(STORM.gold),
        paint(STORM.white),
        lines.mul(left).max(flash).max(border.mul(0.45)),
      ),
      opacityNode: max(lit, flash.mul(0.75)).mul(left),
    }),
    reach,
  );
}

/** A blow of lightning on the ground, with a crown of golden light around it. */
export function createStormBlast(look: BlastLook): Lasting {
  const age = uniform(0);
  const crownAge = uniform(0);
  const turn = uniform(0);
  const rays = createRays(age, turn, look);
  const crown = createShockCrown(crownAge, {
    reach: look.reach,
    height: look.height,
    tones: [STORM.amber, STORM.gold, STORM.cream],
  });

  return {
    object: new Group().add(rays.object, crown),
    seconds: look.seconds,
    lay({ to }) {
      turn.value = (turn.value + 0.381) % 1;
      rays.lay(to);
      crown.position.set(to.x, floorHeightAt(to), to.z);
    },
    show(now) {
      age.value = now / look.seconds;
      crownAge.value = now;
      crown.visible = now < CROWN_SECONDS;
    },
  };
}
