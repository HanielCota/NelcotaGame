import { type AimedSkill, headingTo, type SkillReach } from "@nelcota/game";
import { Color, Mesh, type Object3D } from "three";
import { uniform } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGroundCloth } from "./ground-cloth";
import { createReachPaint, type ReachLook, SHADE_METERS } from "./reach-paint";

const COLUMNS = 34;
const ROWS = 16;

/** It is born with this share of its size, and grows from the feet. */
const BORN_SHARE = 0.55;

/**
 * How much of the real width is drawn. A way as wide as the blow covers the screen, and the marks
 * around the foes already tell who is hit beside it.
 */
const DRAWN_WIDTHS: Record<AimedSkill, number> = { dash: 0.7, whirlwind: 0.42, skySword: 1 };

interface Tone {
  deep: Color;
  light: Color;
}

/** The same colors as the buttons of the skills, and the light of each one. */
const TONES: Record<AimedSkill, Tone> = {
  dash: { deep: new Color("#1786f5"), light: new Color("#e2f5ff") },
  whirlwind: { deep: new Color("#05b89c"), light: new Color("#e6fff4") },
  skySword: { deep: new Color("#c4269c"), light: new Color("#ffe6f7") },
};
const WAITING: Tone = { deep: new Color("#5b4a40"), light: new Color("#efe2cb") };

export interface ReachArea {
  object: Object3D;
  show: (reach: SkillReach, open: number, seconds: number) => void;
}

/** Draws on the ground where a skill goes. */
export function createReachArea(): ReachArea {
  const cloth = createGroundCloth(COLUMNS, ROWS);
  const look: ReachLook = {
    length: uniform(0),
    halfWidth: uniform(1),
    core: uniform(0),
    deep: uniform(new Color()),
    light: uniform(new Color()),
    ready: uniform(1),
    open: uniform(0),
    arrows: uniform(0),
    wind: uniform(0),
    star: uniform(0),
    clock: uniform(0),
  };
  const object = new Mesh(cloth.shape, createReachPaint(look));

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // its shape changes in every picture

  return {
    object,
    show({ skill, isReady, from, to, halfWidth: reached, core }, open, seconds) {
      const halfWidth = reached * DRAWN_WIDTHS[skill];
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const heading = length === 0 ? 0 : headingTo(from, to);
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const edge = halfWidth + SHADE_METERS;
      const grown = BORN_SHARE + (1 - BORN_SHARE) * (1 - (1 - open) ** 3);
      const { deep, light } = isReady ? TONES[skill] : WAITING;

      // `first` goes ahead from the start, in meters, and `second` to its left.
      cloth.lay((point, along, across) => {
        point.first = (length + edge * 2) * along - edge;
        point.second = edge * (across * 2 - 1);
        point.x = from.x + sin * point.first + cos * point.second;
        point.z = from.z + cos * point.first - sin * point.second;
      });
      look.length.value = length * grown;
      look.halfWidth.value = halfWidth * grown;
      look.core.value = core * grown;
      look.deep.value.copy(deep);
      look.light.value.copy(light);
      look.ready.value = Number(isReady);
      look.open.value = open;
      look.arrows.value = Number(skill === "dash");
      look.wind.value = Number(skill === "whirlwind");
      look.star.value = Number(skill === "skySword");
      look.clock.value += isReady ? seconds : 0; // it stands still while the skill waits
    },
  };
}
