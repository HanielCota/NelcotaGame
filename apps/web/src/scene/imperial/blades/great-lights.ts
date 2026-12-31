import { CELESTIAL_BLAST, FINAL_CUT, floorHeightAt, headingTo } from "@nelcota/game";
import { Group, Mesh, PlaneGeometry } from "three";
import { atan, float, mix, smoothstep, step, uniform, uv, vec2 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundDisc, discSpot } from "../../eclipse/ground-disc";
import { createShockCrown, CROWN_SECONDS } from "../../skills/shock-crown";
import { IMPERIAL } from "../imperial-paint";
import type { Lasting } from "./lasting";

type Amount = UniformNode<"float", number>;

const BLAST_SECONDS = 0.8;

const BLUE = [IMPERIAL.deepBlue, IMPERIAL.blue, IMPERIAL.sky] as const;
const GOLD = [IMPERIAL.amber, IMPERIAL.gold, IMPERIAL.cream] as const;

/** A flower of light with many petals, which opens on the ground and goes away from its middle. */
function createFlower(age: Amount, reach: number, tones: readonly [string, string, string]) {
  const [deep, middle, light] = tones;
  const spot = discSpot;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const opened = age.mul(2.4).clamp(0, 1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.45, 1, age).oneMinus();
  const petals = angle.mul(5).cos().abs().mul(0.32).add(0.66).mul(opened);
  const torn = brushNoise(
    onCircle(angle)
      .mul(5)
      .add(vec2(0, far.mul(4).sub(age.mul(3)))),
  ).sub(0.5);
  const inside = petals.sub(far).add(torn.mul(0.12));
  const empty = smoothstep(0.35, 1, age).mul(1.1);
  const lit = past(inside, 0).mul(step(empty, far));
  const line = ring(far, opened.mul(0.98), float(0.02));

  return createGroundDisc(
    createGlowPaint({
      colorNode: mix(
        mix(mix(paint(deep), paint(middle), past(inside, 0.1)), paint(light), past(inside, 0.3)),
        paint(IMPERIAL.white),
        line.max(past(inside, 0.55)),
      ),
      opacityNode: lit.mul(0.88).max(line).mul(left),
    }),
    reach,
  );
}

/** Every leaf opens at once, in blue. */
export function createCelestialBlast(): Lasting {
  const age = uniform(0);
  const seconds = uniform(0);
  const flower = createFlower(age, CELESTIAL_BLAST.reach, BLUE);
  const crown = createShockCrown(seconds, {
    reach: CELESTIAL_BLAST.reach,
    height: 3.6,
    tones: BLUE,
  });

  return {
    object: new Group().add(flower.object, crown),
    seconds: BLAST_SECONDS,
    lay({ to }) {
      flower.lay(to);
      crown.position.set(to.x, floorHeightAt(to), to.z);
    },
    show(now) {
      age.value = now / BLAST_SECONDS;
      seconds.value = now;
      crown.visible = now < CROWN_SECONDS;
    },
  };
}

const CUT_SECONDS = 1.1;
const CUT_HEIGHT = 1.1;
/** Wider than what it touches, because its borders are only light. */
const CUT_WIDTH = FINAL_CUT.halfWidth * 2.6;

/** The light of the last cut, which crosses the whole field and closes into a line. */
function createSlash(age: Amount): Mesh {
  const place = uv(); // y goes from 0, where he is, to 1
  const aside = place.x.sub(0.5).abs().mul(2);
  const run = age.mul(9).clamp(0, 1);
  const closing = smoothstep(0.12, 1, age).oneMinus();
  const hair = brushNoise(vec2(place.x.mul(5), place.y.mul(9).sub(age.mul(8)))).sub(0.5);
  const taper = smoothstep(0, 0.05, place.y).mul(smoothstep(1, 0.8, place.y));
  const inside = taper.mul(closing).sub(aside).add(hair.mul(0.34).mul(closing));
  const slash = new Mesh(
    new PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0, 0, 0.5),
    createGlowPaint({
      colorNode: mix(
        mix(paint(IMPERIAL.amber), paint(IMPERIAL.gold), past(inside, 0.12)),
        paint(IMPERIAL.white),
        past(inside, 0.34),
      ),
      opacityNode: past(inside, 0).mul(step(place.y, run)).mul(0.96),
    }),
  );

  slash.renderOrder = DRAW_ORDER.front;
  slash.frustumCulled = false;
  slash.scale.set(CUT_WIDTH, 1, FINAL_CUT.meters);
  slash.position.y = CUT_HEIGHT;

  return slash;
}

/** One cut from him to the other side of the field. */
export function createFinalSlash(): Lasting {
  const age = uniform(0);
  const slash = createSlash(age);
  const wall = createSlash(age);
  const cut = new Group().add(slash, wall);

  // The same light standing up, so a cut away from the camera is as big as one across it.
  wall.rotation.z = Math.PI / 2;

  return {
    object: cut,
    seconds: CUT_SECONDS,
    lay({ from, to }) {
      cut.position.set(from.x, floorHeightAt(from), from.z);
      cut.rotation.y = headingTo(from, to);
    },
    show(now) {
      age.value = now / CUT_SECONDS;
    },
  };
}

/** The wave that the last cut opens around the first one that it touches. */
export function createFinalWave(): Lasting {
  const seconds = uniform(0);
  const { aroundReach: reach } = FINAL_CUT;
  const object = createShockCrown(seconds, { reach, height: 4.4, tones: GOLD });

  return {
    object,
    seconds: CROWN_SECONDS,
    lay({ to }) {
      object.position.set(to.x, floorHeightAt(to), to.z);
    },
    show(now) {
      seconds.value = now;
    },
  };
}
