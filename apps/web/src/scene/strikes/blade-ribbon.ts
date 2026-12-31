import {
  BAT_POUNCE,
  CELESTIAL_BLAST,
  CLEAVES,
  CONJURED_SWORD,
  COUNTER,
  DASH,
  EXECUTION,
  FALCON_CUT,
  FINAL_CUT,
  FINISH,
  GOUGE_CUT,
  LEAF_WAVE,
  NOBLE_CUTS,
  PAGE_FOLD,
  SKY_SWORD,
  STORM_CUTS,
  SWINGS,
  WHIRLWIND,
} from "@nelcota/game";
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, Vector3 } from "three";
import { attribute, mix, smoothstep, uniform, vec2, vec3 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { type Move, moveOf } from "../characters/motion/moves";
import type { Pose } from "../characters/pose";
import type { BladeTrail, Hand, HeldBlade } from "../characters/weapons/sword";
import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { SmoothPiece } from "../drawing/shapes/smooth-piece";
import type { StrikeEffect } from "./strike-effect";

const RIBBON_SECONDS = 0.26;
const MOST_SAMPLES = 48;

/** Closer than this, the blade is almost still and a new sample would say nothing. */
const SAMPLE_GAP = 0.06;

/** A place farther than this is another place of the map, not a cut. */
const TRAVEL_GAP = 4;

/** Pieces between two samples, so a fast cut is a curve and not a row of corners. */
const SMOOTHNESS = 6;
const MOST_ROWS = MOST_SAMPLES * SMOOTHNESS;

/** The stroke opens along this way, like a brush that comes down on the paper. */
const STARTS_THIN_METERS = 1.5;

/** After the cut, the other end closes in this time, like a brush that leaves the paper. */
const CLOSING_SECONDS = 0.09;

interface Sample {
  base: Vector3;
  tip: Vector3;
  /** Meters that the tip went in this cut until here. A new cut starts from zero. */
  distance: number;
  age: number;
}

const base = new Vector3();
const tip = new Vector3();
const basePiece = new SmoothPiece();
const tipPiece = new SmoothPiece();

interface Cut {
  start: number;
  end: number;
  /** The other hand only keeps the balance. Without it, both cut. */
  hand?: Hand;
}

/** From when to when the blades cut something in each move, even if it is only air. */
const CUTS: Partial<Record<Move, Cut>> = {
  swingRight: { start: 0.02, end: SWINGS[0].landsAt * 1.9, hand: "right" },
  swingLeft: { start: 0.02, end: SWINGS[1].landsAt * 1.9, hand: "left" },
  spin: { start: 0.05, end: SWINGS[2].landsAt * 1.7 },
  whirlwind: { start: 0.05, end: WHIRLWIND.releasesAt + 0.06 },
  dash: { start: DASH.landsAt - 0.1, end: DASH.stopsAt + 0.08 },
  skySword: { start: SKY_SWORD.landsAt - 0.12, end: SKY_SWORD.landsAt + 0.03 },
  counter: { start: COUNTER.leavesAt + 0.05, end: COUNTER.cutsAt + 0.1, hand: "right" },
  finish: { start: 0.03, end: FINISH.landsAt - FINISH.turnsAt + 0.04 },
  cleaveRight: { start: 0.04, end: CLEAVES[0].landsAt * 1.9 },
  cleaveLeft: { start: 0.04, end: CLEAVES[1].landsAt * 1.9 },
  reap: { start: 0.06, end: CLEAVES[2].landsAt + 0.14 },
  nobleRight: { start: 0.03, end: NOBLE_CUTS[0].landsAt * 1.8 },
  nobleLeft: { start: 0.03, end: NOBLE_CUTS[1].landsAt * 1.8 },
  nobleHigh: { start: 0.04, end: NOBLE_CUTS[2].landsAt * 1.8 },
  nobleSpin: { start: 0.05, end: NOBLE_CUTS[3].landsAt * 1.6 },
  gougeRight: { start: 0.02, end: GOUGE_CUT.landsAt * 1.8 },
  gougeLeft: { start: 0.02, end: GOUGE_CUT.landsAt * 1.8 },
  falconCut: { start: 0.03, end: FALCON_CUT.releasesAt + 0.06 },
  pageFold: {
    start: PAGE_FOLD.flatFor + 0.02,
    end: PAGE_FOLD.flatFor + PAGE_FOLD.cutsAfter + 0.14,
  },
  leafWave: { start: 0.02, end: LEAF_WAVE.releasesAt * 1.8 },
  celestialBlast: { start: CELESTIAL_BLAST.burstsAt - 0.1, end: CELESTIAL_BLAST.burstsAt + 0.05 },
  conjuredCut: { start: 0.05, end: CONJURED_SWORD.landsAt + 0.1 },
  execution: { start: EXECUTION.arrivesAt + 0.03, end: EXECUTION.cutsAt[1] + 0.08 },
  finalCut: { start: FINAL_CUT.landsAt - 0.14, end: FINAL_CUT.landsAt + 0.08 },
  stormRight: { start: 0.01, end: STORM_CUTS[0].landsAt * 2 },
  stormLeft: { start: 0.01, end: STORM_CUTS[1].landsAt * 2 },
  stormLow: { start: 0.01, end: STORM_CUTS[2].landsAt * 2 },
  stormFinish: { start: 0.04, end: STORM_CUTS[3].landsAt * 1.6 },
  batPounce: { start: BAT_POUNCE.landsAt - 0.12, end: BAT_POUNCE.landsAt + 0.05 },
};

/** The move in which this hand cuts now. */
function cutOf(pose: Pose, hand: Hand): Move | null {
  const played = moveOf(pose);
  const cut = played === null ? undefined : CUTS[played.move];

  if (played === null || cut === undefined || (cut.hand ?? hand) !== hand) {
    return null;
  }

  return played.seconds >= cut.start && played.seconds <= cut.end ? played.move : null;
}

function createShape(): BufferGeometry {
  const corners = (): BufferAttribute =>
    new BufferAttribute(new Float32Array(MOST_ROWS * 6), 3).setUsage(DynamicDrawUsage);

  return new BufferGeometry()
    .setAttribute("position", corners())
    .setAttribute("brush", corners())
    .setIndex(new BufferAttribute(new Uint16Array(MOST_ROWS * 6), 1).setUsage(DynamicDrawUsage));
}

/** Joins the rows, except between the end of a cut and the start of the next one. */
function joinRows(shape: BufferGeometry, samples: readonly Sample[], rows: number): void {
  const { index } = shape;

  if (index === null) {
    return;
  }

  let used = 0;

  for (let row = 0; row < rows - 1; row += 1) {
    const isBridge = samples[Math.floor(row / SMOOTHNESS) + 1]?.distance === 0;

    if (!isBridge) {
      const first = row * 2;

      index.setXYZ(used, first, first + 1, first + 2);
      index.setXYZ(used + 3, first + 1, first + 3, first + 2);
      used += 6;
    }
  }

  index.needsUpdate = true;
  shape.setDrawRange(0, used);
}

/** Bends both sides of the piece that starts at a sample. A cut does not know the one before it. */
function bendPieces(samples: readonly Sample[], index: number): void {
  const last = samples[index - 1];
  const before = samples[index];
  const after = samples[index + 1];
  const next = samples[index + 2];

  if (before === undefined || after === undefined) {
    return;
  }

  const from = before.distance === 0 ? undefined : last;
  const to = next?.distance === 0 ? undefined : next;

  basePiece.follow(before.base, after.base, from?.base, to?.base);
  tipPiece.follow(before.tip, after.tip, from?.tip, to?.tip);
}

/** A smooth strip through all the samples, with how old each piece is for the brush. */
function drawStrip(shape: BufferGeometry, samples: readonly Sample[]): void {
  const places = shape.getAttribute("position");
  const brush = shape.getAttribute("brush");
  const rows = (samples.length - 1) * SMOOTHNESS + 1;

  for (let row = 0; row < rows; row += 1) {
    const index = Math.min(Math.floor(row / SMOOTHNESS), samples.length - 2);
    const before = samples[index];
    const after = samples[index + 1];

    if (before === undefined || after === undefined) {
      return;
    }

    if (row % SMOOTHNESS === 0) {
      bendPieces(samples, index);
    }

    const share = row / SMOOTHNESS - index;
    const age = (before.age + (after.age - before.age) * share) / RIBBON_SECONDS;
    const distance = before.distance + (after.distance - before.distance) * share;

    basePiece.writePoint(share, base);
    tipPiece.writePoint(share, tip);
    places.setXYZ(row * 2, base.x, base.y, base.z);
    places.setXYZ(row * 2 + 1, tip.x, tip.y, tip.z);
    brush.setXYZ(row * 2, 0, distance, age);
    brush.setXYZ(row * 2 + 1, 1, distance, age);
  }

  places.needsUpdate = true;
  brush.needsUpdate = true;
  joinRows(shape, samples, rows);
}

/** How the last cut ended. */
interface Ending {
  /** Meters that it went. */
  distance: UniformNode<"float", number>;
  /** From 0, still cutting, to 1. */
  closed: UniformNode<"float", number>;
}

function createRibbonPaint(
  ending: Ending,
  [dark, middle, light]: BladeTrail["colors"],
): ReturnType<typeof createGlowPaint> {
  const brush = attribute<"vec3">("brush", "vec3");
  const across = brush.x;
  const age = brush.z;
  const hair = brushNoise(vec2(across.mul(9), brush.y.mul(0.9)));
  const birth = smoothstep(0, STARTS_THIN_METERS, brush.y).oneMinus();
  const death = smoothstep(0, STARTS_THIN_METERS, ending.distance.sub(brush.y).abs())
    .oneMinus()
    .mul(ending.closed);
  const edge = across
    .sub(mix(0.32, 1.12, age).add(birth.max(death).mul(0.75)))
    .sub(hair.sub(0.5).mul(0.5).mul(age.mul(age).oneMinus()));
  const shade = mix(paint(dark), paint(middle), past(edge, 0.04));
  const stroke = mix(shade, paint(light), past(edge, 0.24));

  return createGlowPaint({
    colorNode: mix(stroke, vec3(1), past(across, 0.92)),
    opacityNode: past(edge, 0).mul(smoothstep(0.6, 1, age).oneMinus()),
  });
}

/** The way that a real blade went, as a stroke that frays and lets go from the oldest end. */
export function createBladeRibbon({ object: weapon, hand, trail }: HeldBlade): StrikeEffect {
  const shape = createShape();
  const ending: Ending = { distance: uniform(0), closed: uniform(0) };
  const object = new Mesh(shape, createRibbonPaint(ending, trail.colors));
  const samples: Sample[] = []; // the oldest one first
  let cutting: Move | null = null;

  object.frustumCulled = false; // its shape changes in every picture
  object.renderOrder = DRAW_ORDER.effect;

  function sampleBlade(isNewCut: boolean): void {
    base.copy(trail.start).applyMatrix4(weapon.matrixWorld);
    tip.copy(trail.end).applyMatrix4(weapon.matrixWorld);

    const last = samples.at(-1);
    const gap = last === undefined ? 0 : last.tip.distanceTo(tip);

    if (gap > TRAVEL_GAP) {
      samples.length = 0;
    }

    if (last === undefined || isNewCut || gap >= SAMPLE_GAP) {
      const distance = isNewCut ? 0 : (last?.distance ?? 0) + gap;

      samples.push({ base: base.clone(), tip: tip.clone(), distance, age: 0 });
    }
  }

  function grow(seconds: number): void {
    for (const sample of samples) {
      sample.age += seconds;
    }

    const young = samples.findIndex(({ age }) => age < RIBBON_SECONDS);
    const gone = young === -1 ? samples.length : young;

    // One place stays free for the sample of this picture.
    samples.splice(0, Math.max(gone, samples.length + 1 - MOST_SAMPLES));
  }

  return {
    object,
    show(pose, seconds) {
      grow(seconds);

      if (seconds > 0) {
        const cut = cutOf(pose, hand);

        if (cut !== null) {
          sampleBlade(cut !== cutting);
        }

        cutting = cut;
        ending.distance.value = samples.at(-1)?.distance ?? 0;
        ending.closed.value =
          cut === null ? Math.min(ending.closed.value + seconds / CLOSING_SECONDS, 1) : 0;
      }

      object.visible = samples.length > 1;

      if (object.visible) {
        drawStrip(shape, samples);
      }
    },
  };
}
