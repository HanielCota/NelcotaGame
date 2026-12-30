import { smoothstep as stepOf } from "@nelcota/game";
import { attribute, uniform, vec4 } from "three/tsl";
import { Group, type Object3D } from "three/webgpu";

import { createShockCrown, CROWN_SECONDS } from "../../skills/shock-crown";
import { createCrystals, type Crystal, crystalChance } from "../crystal";
import { createHardIce, ICE, type Moves } from "../ice-paint";
import { createFrostFloor, type IceLife } from "./frost-floor";

const RIM_PER_METER = 5.6; // of the radius
const INSIDE_PER_METER = 2.2;

/** The ice runs from the middle to the border. */
const SPREAD_SECONDS = 0.13;
const GROW_SECONDS = 0.2;
const MELT_SECONDS = 0.35;

/** Ice on the ground, at the moment of the picture. */
export interface ShownIce {
  /** Since the ice appeared. Less than 0 is before it. */
  seconds: number;
  /** How long it lasts. */
  lasts: number;
}

export interface IceField {
  object: Object3D;
  show: (ice: ShownIce) => void;
}

/** A crown of big crystals that lean outside, and a few small ones that leave room for who fights. */
function placeCrystals(reach: number): Crystal[] {
  const rim = Math.round(reach * RIM_PER_METER);
  const inside = Math.round(reach * INSIDE_PER_METER);

  return [
    ...Array.from({ length: rim }, (_, index) => {
      const size = 0.6 + crystalChance(index, 1) ** 2 * 1.05;

      return {
        radius: 0.17 * size + 0.05,
        height: 1.15 * size,
        angle: ((index + crystalChance(index, 2) * 0.7) / rim) * Math.PI * 2,
        away: reach * (0.84 + crystalChance(index, 3) * 0.14),
        lean: 0.3 + crystalChance(index, 4) * 0.4,
        born: SPREAD_SECONDS + crystalChance(index, 5) * 0.05,
      };
    }),
    ...Array.from({ length: inside }, (_, index) => {
      const size = 0.35 + crystalChance(index, 6) * 0.35;
      const share = 0.25 + crystalChance(index, 7) * 0.45;

      return {
        radius: 0.2 * size,
        height: size,
        angle: ((index + crystalChance(index, 8) * 0.8) / inside) * Math.PI * 2,
        away: reach * share,
        lean: (crystalChance(index, 9) - 0.2) * 0.6,
        born: SPREAD_SECONDS * share,
      };
    }),
  ];
}

/** Each crystal jumps out of its own place, a little too much, and then settles. */
function growing({ age, left }: IceLife): Moves {
  return (corner) => {
    const root = vec4(attribute<"vec4">("root", "vec4"));
    const share = age.sub(root.w).div(GROW_SECONDS).clamp(0, 1).sub(1);
    const size = share.pow3().mul(2.9).add(share.mul(share).mul(1.9)).add(1).mul(left);

    return corner.sub(root.xyz).mul(size).add(root.xyz);
  };
}

/** The ground around it turns into ice, and crystals come out. Who uses it puts it in its place. */
export function createIceField(reach: number): IceField {
  const object = new Group();
  const life: IceLife = { age: uniform(0), left: uniform(1) };
  const crystals = createHardIce(createCrystals(placeCrystals(reach)), { moves: growing(life) });
  const crown = createShockCrown(life.age, {
    reach: reach * 1.08,
    height: 1.7,
    tones: [ICE.deep, ICE.blue, ICE.light],
  });

  object.add(createFrostFloor(reach, life), crystals, crown);

  return {
    object,
    show({ seconds, lasts }) {
      object.visible = seconds >= 0 && seconds < lasts;
      crown.visible = seconds < CROWN_SECONDS;
      life.age.value = seconds;
      life.left.value = 1 - stepOf(seconds, lasts - MELT_SECONDS, lasts);
    },
  };
}
