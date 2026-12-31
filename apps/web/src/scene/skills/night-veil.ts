import {
  type Action,
  COLLAPSE,
  CRUSH,
  FALLING_SWORD,
  METEOR_CALL,
  NIGHTFALL,
  SKY_SWORD,
  smoothstep as stepOf,
  SUN_SHOT,
  TOTAL_ECLIPSE,
} from "@nelcota/game";
import { Color, Mesh, PlaneGeometry, Vector3 } from "three";
import {
  cameraProjectionMatrix,
  cameraViewMatrix,
  mix,
  positionGeometry,
  screenSize,
  smoothstep,
  uniform,
  vec2,
  vec4,
} from "three/tsl";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import type { ShownSword } from "./sky-sword";

const DARKEN_SECONDS = 0.32;
const CLEAR_SECONDS = 0.8;

const BLUE_NIGHT = new Color("#14204a");
const RED_NIGHT = new Color("#3a0a26");
const VIOLET_NIGHT = new Color("#241046");
const LAVA_NIGHT = new Color("#2c0d08");

const NIGHTS: Partial<Readonly<Record<Action["kind"], Color>>> = {
  nightfall: RED_NIGHT,
  totalEclipse: VIOLET_NIGHT,
  meteorCall: LAVA_NIGHT,
  collapse: VIOLET_NIGHT,
  crush: VIOLET_NIGHT,
};

/** The beam lasts longer than the others, so who fights is seen better in this night. */
const ECLIPSE_DARKNESS = 0.72;

/** Only a little, because he still has to choose where everything falls. */
const COLLAPSE_DARKNESS = 0.55;

/** The sword of a match that runs far from this page arrives a little after the gesture. */
export const LATE_SECONDS = 0.4;

/** Around the body the day never leaves, in shares of half the height of the window. */
const LIGHT_RADIUS = 0.42;

export interface NightVeil {
  object: Mesh;
  show: (pose: Pose, swords: readonly ShownSword[]) => void;
}

function darknessOf({ action, actionSeconds }: Pose, swords: readonly ShownSword[]): number {
  const [sword] = swords;

  if (sword !== undefined) {
    const { landsAt } = FALLING_SWORD;

    return 1 - stepOf(sword.seconds, landsAt, landsAt + CLEAR_SECONDS);
  }

  if (action.kind === "sunShot") {
    const { releasesAt, seconds } = SUN_SHOT;

    return (
      stepOf(actionSeconds, 0, releasesAt / 2) * (1 - stepOf(actionSeconds, releasesAt, seconds))
    );
  }

  if (action.kind === "nightfall") {
    const { landsAt, seconds } = NIGHTFALL;

    return stepOf(actionSeconds, 0, DARKEN_SECONDS) * (1 - stepOf(actionSeconds, landsAt, seconds));
  }

  if (action.kind === "totalEclipse") {
    const { growsAt, implodesAt, seconds } = TOTAL_ECLIPSE;

    return (
      ECLIPSE_DARKNESS *
      stepOf(actionSeconds, 0, growsAt) *
      (1 - stepOf(actionSeconds, implodesAt, seconds))
    );
  }

  if (action.kind === "meteorCall") {
    const { restsAt, seconds } = METEOR_CALL;

    return stepOf(actionSeconds, 0, DARKEN_SECONDS) * (1 - stepOf(actionSeconds, restsAt, seconds));
  }

  if (action.kind === "collapse") {
    return COLLAPSE_DARKNESS * stepOf(actionSeconds, 0, COLLAPSE.liftsAt);
  }

  if (action.kind === "crush") {
    return COLLAPSE_DARKNESS * (1 - stepOf(actionSeconds, CRUSH.landsAt, CRUSH.seconds));
  }

  const isWaiting = action.kind === "skySword" && actionSeconds <= SKY_SWORD.callsAt + LATE_SECONDS;

  return isWaiting ? stepOf(actionSeconds, 0, DARKEN_SECONDS) : 0;
}

/** The day turns into night over everything but the body, so the light of the skill stands out. */
export function createNightVeil(): NightVeil {
  const amount = uniform(0);
  const tone = uniform(BLUE_NIGHT.clone());
  const body = uniform(new Vector3());
  const corner = positionGeometry.xy;
  const wide = vec2(screenSize.x.div(screenSize.y), 1);
  const onScreen = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(body, 1));
  const away = corner.sub(onScreen.xy.div(onScreen.w)).mul(wide).length().div(LIGHT_RADIUS);
  const night = mix(0.5, 0.72, smoothstep(0.4, 1.3, corner.length()));

  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      depthTest: false,
      colorNode: tone,
      opacityNode: night.mul(mix(0.35, 1, smoothstep(0.25, 1.2, away))).mul(amount),
    }),
  );

  // It covers the window, and not a place of the world.
  object.material.vertexNode = vec4(corner, 0, 1);
  object.frustumCulled = false;
  object.renderOrder = DRAW_ORDER.night;

  return {
    object,
    show(pose, swords) {
      amount.value = darknessOf(pose, swords);
      tone.value.copy(NIGHTS[pose.action.kind] ?? BLUE_NIGHT);
      body.value.set(pose.x, 1, pose.z);
      object.visible = amount.value > 0;
    },
  };
}
