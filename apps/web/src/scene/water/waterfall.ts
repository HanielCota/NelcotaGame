import { lerp, type Waterfall } from "@nelcota/game";
import {
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  Vector3,
} from "three";
import { mix, smoothstep, time, uv, vec2 } from "three/tsl";
import type { MeshLambertNodeMaterial } from "three/webgpu";

import { placeMatrix } from "../drawing/instances";
import { paint } from "../drawing/paint/paint";
import { createFlatPaint } from "../drawing/paint/toon";
import { createSplash } from "./splash";
import type { WaterPattern } from "./water-pattern";

const ROWS = 48;
const COLUMNS = 10;

/**
 * The way of the water, from the crack in the rock to the pool: meters in front of the foot, and
 * meters over the edge of the cliff. The last point goes under the pool, however high the edge is.
 */
const TOP = [
  { ahead: -3.6, over: 0.62 },
  { ahead: -1.6, over: 0.56 },
  { ahead: -1.15, over: 0.34 },
  { ahead: -0.85, over: 0.1 },
  { ahead: -0.2, over: 0 },
  { ahead: 0.12, over: -0.3 },
];
const FOOT = { ahead: 0.5, under: 0.35 };

/** How wide it is in the crack, compared with the edge, and how much it opens on the way down. */
const WIDTH = { crack: 0.62, foot: 1.12 };

const START_SPEED = 1.1;
/** Slower than a real fall, so the eye can follow the white threads. */
const PULL = 3.4;

interface Sheet {
  readonly geometry: PlaneGeometry;
  /** Until the water of the crack arrives at the pool. */
  readonly seconds: number;
}

/** The sheet of water. Its texture counts the seconds of the fall, so what falls gets longer. */
function createSheet({ halfWidth, height }: Waterfall): Sheet {
  const way = new CatmullRomCurve3([
    ...TOP.map(({ ahead, over }) => new Vector3(0, height + over, ahead)),
    new Vector3(0, -FOOT.under, FOOT.ahead),
  ]);
  const steps = way.getSpacedPoints(ROWS);
  const geometry = new PlaneGeometry(1, 1, COLUMNS, ROWS);
  const places: number[] = [];
  const marks: number[] = [];
  const [start = new Vector3()] = steps;
  let before = start;
  let seconds = 0;

  for (const [row, step] of steps.entries()) {
    const speed = Math.sqrt(START_SPEED ** 2 + 2 * PULL * Math.max(start.y - step.y, 0));
    const share = row / ROWS;
    const width = halfWidth * lerp(WIDTH.crack, 1, Math.min(share * 2, 1));
    const opened = width * lerp(1, WIDTH.foot, share);

    seconds += step.distanceTo(before) / speed;
    before = step;

    for (let column = 0; column <= COLUMNS; column += 1) {
      const across = (column / COLUMNS) * 2 - 1;

      // The middle is thicker than the sides, which hold on to the rock.
      places.push(across * opened, step.y - across * across * 0.1, step.z - across * across * 0.14);
      marks.push(across, seconds);
    }
  }

  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(marks, 2));
  geometry.computeBoundingSphere();

  return { geometry, seconds };
}

/** White threads over the blue of the brook, more of them the longer the water falls. */
function createSheetPaint({ foam }: WaterPattern, seconds: number): MeshLambertNodeMaterial {
  const mark = uv();
  const across = mark.x;
  const age = mark.y.div(seconds);
  const falling = mark.y.sub(time);

  const threads = foam(vec2(across.mul(0.8), falling.mul(0.15)));
  const drops = foam(vec2(across.mul(1.25).add(0.4), falling.mul(0.27)));
  const lace = threads.mul(0.6).add(drops.mul(0.4));

  const side = across.abs();
  const border = smoothstep(0.62, 0.98, side.add(lace.sub(0.5).mul(0.5)));
  const broken = smoothstep(0.72, 1, age).mul(0.42);
  const white = smoothstep(0.52, 0.68, lace.add(broken)).max(border);

  const blue = mix(paint("#1f9fcf"), paint("#58d2dc"), smoothstep(0.3, 0.62, drops));

  const sheet = createFlatPaint({ colorNode: mix(blue, paint("#fbfffb"), white) });

  // No border of water is straight.
  sheet.maskNode = side.lessThan(lace.sub(0.5).mul(0.34).add(0.93));

  return sheet;
}

/** The water that leaves the rock, falls from the cliff and becomes the brook. */
export function createWaterfall(fall: Waterfall, pattern: WaterPattern): Group {
  const { geometry, seconds } = createSheet(fall);
  const sheet = new Mesh(geometry, createSheetPaint(pattern, seconds));
  const waterfall = new Group();

  sheet.applyMatrix4(placeMatrix({ x: fall.x, z: fall.z, turn: fall.heading }));
  sheet.receiveShadow = true;
  waterfall.add(sheet, createSplash(fall, FOOT.ahead, pattern));

  return waterfall;
}
