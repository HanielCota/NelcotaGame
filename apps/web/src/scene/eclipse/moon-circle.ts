import { floorHeightAt, LUNAR_FIELD, type LunarField, smoothstep as stepOf } from "@nelcota/game";
import { Group } from "three";
import { atan, exp, float, mix, rotate, smoothstep, step, uniform, vec2 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { brushNoise, createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import {
  type Coat,
  drawDiamond,
  drawFourStar,
  drawGlyphs,
  ECLIPSE,
  paintOver,
} from "./eclipse-paint";
import { createGroundDisc, discSpot } from "./ground-disc";
import { createRisingSpecks } from "./rising-specks";

/** The drawing goes a little past the border, because the moons and the points do. */
const PAST_THE_REACH = 1.2;
const HEIGHT = 0.13;

/** In shares of the reach. The line of the border ends exactly where the circle works. */
const LINE = 0.018;
const BAND = { from: 0.79, middle: 0.875, glyph: 0.034, glyphs: 36 } as const;
const HEART = 0.13;

export type ShownField = LunarField & { seconds: number };

export interface MoonCircle {
  object: Group;
  show: (field: ShownField) => void;
}

interface Life {
  /** From 0, both moons in the same place, to 1, when they meet on the other side. */
  closed: UniformNode<"float", number>;
  /** 1 while it works. */
  active: UniformNode<"float", number>;
  left: UniformNode<"float", number>;
  age: UniformNode<"float", number>;
}

const spot = discSpot.mul(PAST_THE_REACH);
const reach = spot.length();
const angle = atan(spot.x, spot.y); // 0 where the moons start

/** A dark sky inside the circle, which lets the ground be seen. */
function paintSky({ age }: Life): Coat {
  const clouds = brushNoise(rotate(spot, age.mul(0.12)).mul(2.6));
  const stars = past(brushNoise(spot.mul(17)), 0.93);
  const sky = mix(paint(ECLIPSE.black), paint(ECLIPSE.deep), smoothstep(0.45, 0.95, clouds));

  return {
    color: mix(sky, paint(ECLIPSE.light), stars),
    opacity: step(reach, 1).mul(smoothstep(0.1, 1, reach).mul(0.1).add(0.82)),
  };
}

/** The lines of silver: two circles, the signs between them and a figure of four curved sides. */
function paintLines(sky: Coat, { age }: Life): Coat {
  const turned = rotate(spot, age.mul(0.2));
  const signs = drawGlyphs(turned, {
    count: BAND.glyphs,
    radius: BAND.middle,
    size: BAND.glyph,
  });
  const star = drawFourStar(spot, BAND.from);
  const figure = past(star, 0).sub(past(star, 0.032));
  const inner = ring(reach, float(0.46), float(0.007));
  const slow = rotate(spot, age.mul(-0.3).add(Math.PI / 4));
  const small = drawFourStar(slow, 0.62);
  const smallFigure = past(small, 0).sub(past(small, 0.03));
  const circles = ring(reach, float(BAND.from), float(0.011));
  const violet = paintOver(sky, paint(ECLIPSE.violet), smallFigure.max(inner).mul(0.9));

  return paintOver(violet, paint(ECLIPSE.silver), signs.max(circles).max(figure));
}

/** The four gems of the border and the small eclipse in the middle. */
function paintGems(lines: Coat, { age }: Life): Coat {
  const sides = spot.abs();
  const point = vec2(sides.x.min(sides.y), sides.x.max(sides.y).sub(0.96));
  const gem = drawDiamond(point, 0.075, 0.17);
  const framed = paintOver(lines, paint(ECLIPSE.light), past(gem, 0));
  const gems = paintOver(framed, paint(ECLIPSE.violet), past(gem, 0.36));
  const breath = age
    .mul(5)
    .sin()
    .mul(0.02)
    .add(HEART + 0.07);
  const crown = smoothstep(HEART - 0.01, breath, reach).oneMinus();
  const lit = paintOver(gems, paint(ECLIPSE.pale), crown);
  const rim = ring(reach, float(HEART), float(0.012));

  return paintOver(
    paintOver(lit, paint(ECLIPSE.black), past(float(HEART).sub(reach), 0)),
    paint(ECLIPSE.light),
    rim,
  );
}

function paintCircle(life: Life): ReturnType<typeof createGlowPaint> {
  const { closed, active, left, age } = life;
  const drawn = paintGems(paintLines(paintSky(life), life), life);
  // Each moon is widest at its head, and thin where it already passed.
  const head = closed.mul(Math.PI);
  const behind = head.sub(angle.abs());
  const wide = exp(behind.mul(-1.7))
    .mul(smoothstep(0, 0.35, behind))
    .mul(active.oneMinus())
    .mul(0.13)
    .add(LINE);
  const moons = ring(reach, float(1).sub(wide), wide).mul(past(behind.add(0.02), 0));
  // They meet: a star opens there, and a wave of light goes to the middle.
  const flash = smoothstep(0, 0.3, age).oneMinus().mul(active);
  const star = past(drawFourStar(spot.add(vec2(0, 1)), 0.55).sub(flash.oneMinus()), 0);
  const wave = ring(reach, smoothstep(0, 0.35, age).oneMinus(), float(0.03)).mul(flash);
  const shown = { color: drawn.color, opacity: drawn.opacity.mul(active) };
  const { color, opacity } = paintOver(shown, paint(ECLIPSE.light), moons.max(star).max(wave));

  return createGlowPaint({ colorNode: color, opacityNode: opacity.mul(left) });
}

/** Two moons draw a circle on the ground, and what crosses it gets their seal while they shine. */
export function createMoonCircle(): MoonCircle {
  const life: Life = { closed: uniform(0), active: uniform(0), left: uniform(1), age: uniform(0) };
  const circle = createGroundDisc(paintCircle(life), LUNAR_FIELD.reach * PAST_THE_REACH);
  const specks = createRisingSpecks(life.age, life.active.mul(life.left), {
    reach: LUNAR_FIELD.reach,
    tones: [ECLIPSE.pale, ECLIPSE.light],
  });
  const object = new Group().add(circle.object, specks);

  return {
    object,
    show({ x, z, seconds }) {
      const { closesAt, activeSeconds, fadeSeconds } = LUNAR_FIELD;
      const endsAt = closesAt + activeSeconds;

      life.closed.value = stepOf(seconds, 0, closesAt);
      life.active.value = Number(seconds >= closesAt);
      life.age.value = Math.max(seconds - closesAt, 0);
      life.left.value = 1 - stepOf(seconds, endsAt, endsAt + fadeSeconds);
      specks.position.set(x, floorHeightAt({ x, z }) + HEIGHT, z);
      circle.lay({ x, z });
    },
  };
}
