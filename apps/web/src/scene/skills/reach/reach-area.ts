import { type AimedSkill, headingTo, type SkillReach } from "@nelcota/game";
import { Color, Mesh, type Object3D } from "three";
import { atan, attribute, fract, mix, smoothstep, step, uniform, vec2 } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundCloth } from "./ground-cloth";

const COLUMNS = 34;
const ROWS = 16;
const FULL_TURN = Math.PI * 2;

/** The dark line around everything, in meters, so the light one is seen on any ground. */
const INK_METERS = 0.07;
const BORDER_METERS = 0.1;
const MARGIN = 0.12;

const ARROW_METERS = 1.15;

/** The same colors as the buttons of the skills. */
const COLORS: Record<AimedSkill, Color> = {
  dash: new Color("#3f9df0"),
  whirlwind: new Color("#2fc4ab"),
  skySword: new Color("#c93fa6"),
};
const WAITING = new Color("#8d8275");

interface Look {
  /** Meters of the way, without its round ends. */
  length: UniformNode<"float", number>;
  halfWidth: UniformNode<"float", number>;
  core: UniformNode<"float", number>;
  color: UniformNode<"color", Color>;
  /** 1 when the skill can be used now. */
  ready: UniformNode<"float", number>;
  /** From 0 to 1 while it appears. */
  open: UniformNode<"float", number>;
  /** 1 for the skill that has each drawing inside. */
  arrows: UniformNode<"float", number>;
  swirl: UniformNode<"float", number>;
  clock: UniformNode<"float", number>;
}

export interface ReachArea {
  object: Object3D;
  show: (reach: SkillReach, open: number, seconds: number) => void;
}

/** 1 in a band of every turn, soft on both sides. The band goes this share to each side. */
function stripe(turns: Node<"float">, share: number): Node<"float"> {
  return past(fract(turns).sub(0.5).abs().negate(), -share);
}

function drawArrows({ halfWidth, clock }: Look, place: Node<"vec2">): Node<"float"> {
  const point = place.x.sub(place.y.abs().mul(0.8)).div(ARROW_METERS).sub(clock.mul(1.7));
  const body = stripe(point, 0.2);

  return body.mul(past(halfWidth.mul(0.68).sub(place.y.abs()), 0));
}

/** Arms that turn around the place where the wind stops. */
function drawSwirl({ length, halfWidth, clock }: Look, place: Node<"vec2">): Node<"float"> {
  const spot = vec2(place.x.sub(length), place.y);
  const reach = spot.length().div(halfWidth);
  const turned = atan(spot.y, spot.x).div(FULL_TURN).mul(3).add(reach.mul(1.4)).add(clock.mul(1.3));

  return stripe(turned, 0.17).mul(past(reach.negate(), -0.84)).mul(past(reach, 0.2));
}

function createAreaPaint(look: Look): ReturnType<typeof createGlowPaint> {
  const { length, halfWidth, core, color, ready, open, arrows, swirl } = look;
  const place = attribute<"vec2">("place", "vec2");
  const away = vec2(place.x.sub(place.x.clamp(0, length)), place.y).length();
  const inside = halfWidth.mul(mix(0.7, 1, open)).sub(away);
  const body = past(inside, 0);
  const ink = body.mul(past(inside.negate(), -INK_METERS * 2 - BORDER_METERS));
  const border = past(inside, INK_METERS).mul(past(inside.negate(), -INK_METERS - BORDER_METERS));
  const heart = past(core.sub(away), 0).mul(step(0.01, core));
  const heartLine = heart.mul(past(away, 0).mul(past(away.sub(core), -0.07)));
  const drawing = drawArrows(look, place)
    .mul(arrows)
    .max(drawSwirl(look, place).mul(swirl))
    .mul(ready);

  // Stronger close to the border, so the middle does not hide the ground.
  const fill = smoothstep(0.2, 1, away.div(halfWidth)).mul(0.25).add(0.35).add(heart.mul(0.2));
  const colored = mix(color.rgb, paint("#fff8e6"), drawing.mul(0.85).max(heartLine));
  const outlined = mix(colored, paint("#2b1a12"), ink);

  return createGlowPaint({
    colorNode: mix(outlined, paint("#fff8e6"), border),
    opacityNode: fill
      .add(drawing.mul(0.35))
      .max(heartLine.mul(0.9))
      .max(ink.mul(0.8))
      .max(border.mul(0.95))
      .mul(body)
      .mul(mix(0.65, 1, ready))
      .mul(open),
  });
}

/** Draws on the ground everything that a skill would touch. */
export function createReachArea(): ReachArea {
  const cloth = createGroundCloth(COLUMNS, ROWS);
  const look: Look = {
    length: uniform(0),
    halfWidth: uniform(1),
    core: uniform(0),
    color: uniform(new Color()),
    ready: uniform(1),
    open: uniform(0),
    arrows: uniform(0),
    swirl: uniform(0),
    clock: uniform(0),
  };
  const object = new Mesh(cloth.shape, createAreaPaint(look));

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // its shape changes in every picture

  return {
    object,
    show({ skill, isReady, from, to, halfWidth, core }, open, seconds) {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const heading = length === 0 ? 0 : headingTo(from, to);
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const edge = halfWidth + MARGIN;

      // `first` goes ahead from the start, in meters, and `second` to its left.
      cloth.lay((point, along, across) => {
        point.first = (length + edge * 2) * along - edge;
        point.second = edge * (across * 2 - 1);
        point.x = from.x + sin * point.first + cos * point.second;
        point.z = from.z + cos * point.first - sin * point.second;
      });
      look.length.value = length;
      look.halfWidth.value = halfWidth;
      look.core.value = core;
      look.color.value.copy(isReady ? COLORS[skill] : WAITING);
      look.ready.value = Number(isReady);
      look.open.value = open;
      look.arrows.value = Number(skill === "dash");
      look.swirl.value = Number(skill === "whirlwind");
      look.clock.value += seconds;
    },
  };
}
