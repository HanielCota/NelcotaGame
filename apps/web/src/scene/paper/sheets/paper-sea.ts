import { floorHeightAt, PAPER_OCEAN, type PaperOcean, smoothstep as stepOf } from "@nelcota/game";
import { Group, Vector3 } from "three";
import { abs, floor, fract, hash, mix, rotate, step, uniform, vec2 } from "three/tsl";
import type { MeshBasicNodeMaterial, Node, UniformNode } from "three/webgpu";

import { Copies } from "../../drawing/copies";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundDisc, discSpot } from "../../eclipse/ground-disc";
import { createLeafSwirl } from "../../imperial/leaves/leaf-swirl";
import { FACING_CAMERA } from "../../view/camera";
import { chanceOf, createPaperPaint, PAPER } from "../paper-look";
import { createPopShape } from "../paper-shapes";
import { LOOSE_SHEETS } from "./loose-sheets";

export type ShownOcean = PaperOcean & { readonly seconds: number };

const { reach, spreadsFor, secondsPerBlast, blasts, closesAt } = PAPER_OCEAN;
const SHEETS = { far: 230, close: 90 } as const;
const CELL_METERS = 1.35;
const FOLDS_SECONDS = 0.3;

/** How many places of the ground each one of the small explosions reaches, and for how long. */
const POPS_EACH = 7;
const POP_SECONDS = 0.36;
const POP_METERS = 1.4;
const POPS = Math.ceil(POP_SECONDS / secondsPerBlast + 1) * POPS_EACH;

interface SeaLife {
  readonly opened: UniformNode<"float", number>;
  readonly age: UniformNode<"float", number>;
}

interface SheetLayer {
  readonly color: Node<"vec3">;
  readonly isSheet: Node<"float">;
}

/** Sheets on the ground, each one turned to its own side. A few of them have the seal. */
function createLayer(meters: Node<"vec2">, age: SeaLife["age"], seed: number): SheetLayer {
  const place = meters.div(CELL_METERS).add(seed * 0.37);
  const cell = floor(place);
  const chance = hash(cell.x.add(cell.y.mul(57)).add(seed * 311 + 5000));
  const rocking = age.mul(2.4).add(chance.mul(40)).sin().mul(0.12);
  const spot = rotate(fract(place).sub(0.5), chance.mul(6.3).add(rocking));
  const far = abs(spot).sub(vec2(0.3, 0.42));
  const edge = far.x.max(far.y);
  const isSheet = past(edge.negate(), 0);
  const isInk = past(edge, -0.035);
  const seal = past(spot.length().negate(), -0.13).mul(step(0.62, chance));
  const tone = mix(paint(PAPER.shade), paint(PAPER.white), chance.add(rocking.mul(2)).clamp(0, 1));

  return { color: mix(mix(tone, paint(PAPER.seal), seal), paint(PAPER.ink), isInk), isSheet };
}

function paintSea({ opened, age }: SeaLife): MeshBasicNodeMaterial {
  const far = discSpot.length();
  const meters = discSpot.mul(reach);
  const under = createLayer(meters, age, 1);
  const over = createLayer(meters.add(CELL_METERS / 2), age, 2);
  const border = past(far, 0.965);
  const wave = far.mul(26).sub(age.mul(4)).sin().mul(0.5).add(0.5);
  const base = mix(paint(PAPER.fold), paint(PAPER.shade), wave);
  const sheets = mix(mix(base, under.color, under.isSheet), over.color, over.isSheet);

  return createGlowPaint({
    colorNode: mix(sheets, paint(PAPER.seal), border),
    opacityNode: past(opened.sub(far), 0).mul(0.9),
  });
}

interface Pop {
  readonly age: number;
  readonly x: number;
  readonly z: number;
}

/** The places that blow up now. Every page finds the same ones, because they come from the time. */
export function popsOf({ id, x, z, seconds }: ShownOcean): Pop[] {
  const since = seconds - spreadsFor;
  const last = Math.min(Math.floor(since / secondsPerBlast), blasts - 1);

  return Array.from({ length: POPS }, (_, index) => {
    const blast = last - Math.floor(index / POPS_EACH);
    const place = blast * POPS_EACH + (index % POPS_EACH);
    const angle = chanceOf(id, place) * Math.PI * 2;
    const far = Math.sqrt(chanceOf(id, place + 0.5)) * reach * 0.96;

    return {
      age: blast < 0 ? 1 : (since - blast * secondsPerBlast) / POP_SECONDS,
      x: x + Math.sin(angle) * far,
      z: z + Math.cos(angle) * far,
    };
  }).filter(({ age }) => age < 1);
}

/** The ground turned into sheets that blow up, until his hand closes. */
export function createPaperSea(): {
  readonly object: Group;
  readonly show: (ocean: ShownOcean) => void;
} {
  const life: SeaLife = { opened: uniform(0), age: uniform(0) };
  const floorOfSheets = createGroundDisc(paintSea(life), reach);
  const swirls = [
    { swirl: createLeafSwirl(SHEETS.far, LOOSE_SHEETS), radius: reach * 0.98 },
    { swirl: createLeafSwirl(SHEETS.close, LOOSE_SHEETS), radius: reach * 0.46 },
  ];
  const pops = new Copies(createPopShape(), createPaperPaint(), POPS);
  const middle = new Vector3();
  let before = 0;

  floorOfSheets.object.renderOrder = DRAW_ORDER.print;

  return {
    object: new Group().add(
      floorOfSheets.object,
      pops.object,
      ...swirls.map(({ swirl }) => swirl.object),
    ),
    show(ocean) {
      const { x, z, seconds } = ocean;
      const passed = Math.max(seconds - before, 0);
      const folded = stepOf(seconds, closesAt - FOLDS_SECONDS, closesAt);
      const opened = stepOf(seconds, 0, spreadsFor) * (1 - folded);

      before = seconds;
      life.opened.value = opened * 1.02;
      life.age.value = seconds;
      floorOfSheets.lay({ x, z });
      middle.set(x, floorHeightAt({ x, z }) + 0.2, z);

      for (const { swirl, radius } of swirls) {
        const height = 1.6 + folded * 3;

        swirl.follow(
          { middle, radius: radius * opened, height, pace: 0.7, share: opened, roundness: 0 },
          passed,
        );
      }

      pops.show(popsOf(ocean), (each, { age, x: east, z: south }) => {
        const grown = Math.sin(Math.min(age * 1.6, 1) * (Math.PI / 2));

        each.position.set(east, floorHeightAt({ x: east, z: south }) + 0.7, south);
        each.quaternion.copy(FACING_CAMERA);
        each.scale.setScalar(Math.max(POP_METERS * grown * (1 - age ** 3), 0.001));
      });
    },
  };
}
