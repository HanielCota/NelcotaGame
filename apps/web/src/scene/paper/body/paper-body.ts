import { floorHeightAt, OCEAN_CALL, ORIGAMI_BODY, SHEET_DANCE } from "@nelcota/game";
import { Group, MathUtils, Mesh, type Object3D, Vector3 } from "three";

import type { Weapons } from "../../characters/character";
import type { Pose } from "../../characters/pose";
import { createLeafSwirl, type Swirl } from "../../imperial/leaves/leaf-swirl";
import { createPaperPaint } from "../paper-look";
import { createStarShape } from "../paper-shapes";
import { LOOSE_SHEETS } from "../sheets/loose-sheets";
import { createPaperWings } from "./paper-wings";

const SHEETS = 260;
const STAR_SIZE = 0.15;

/** The sheets cover the body before it goes away, and it is back a little before the end. */
const DISSOLVES_SECONDS = 0.14;
const WINGS_OPEN_AT = 0.25;
const OPENS_PER_SECOND = 9;

/** The bigger beat takes him from place to place, and the smaller one only holds him. */
const BEATS = {
  moving: { pace: 11, strength: 0.42 },
  still: { pace: 6.5, strength: 0.24 },
} as const;
const OCEAN_SIZE = 1.75;
const USUAL_SIZE = 1.1;

type Cloud = Omit<Swirl, "middle">;

const NO_SHEETS: Cloud = { radius: 0.7, height: 2.2, pace: 3, share: 0, roundness: 0 };
const SWARM: Cloud = { radius: 1.5, height: 2.4, pace: 5, share: 1, roundness: 0 };
const AROUND_WINGS: Cloud = { radius: 1.5, height: 2.4, pace: 1.6, share: 0.1, roundness: 0 };
const RISING: Cloud = { radius: 3.4, height: 4, pace: 3, share: 0.8, roundness: 0 };

const WHOLE_SECONDS: Partial<Record<Pose["action"]["kind"], number>> = {
  sheetDance: SHEET_DANCE.seconds,
  paperSwarm: ORIGAMI_BODY.swarmSeconds,
};

/** If only sheets are where he was. */
export function isDissolved({ action, actionSeconds: seconds }: Pose): boolean {
  const whole = WHOLE_SECONDS[action.kind];

  return whole !== undefined && seconds > DISSOLVES_SECONDS && seconds < whole - DISSOLVES_SECONDS;
}

function isCallingOcean({ action, actionSeconds }: Pose): boolean {
  return action.kind === "oceanCall" && actionSeconds > WINGS_OPEN_AT;
}

function hasOpenWings(pose: Pose): boolean {
  const { paper, action } = pose;

  if (action.kind === "fallen" || isDissolved(pose)) {
    return false;
  }

  return (
    isCallingOcean(pose) || (paper !== undefined && paper !== null && paper.flight !== "grounded")
  );
}

function cloudOf(pose: Pose): Cloud {
  if (WHOLE_SECONDS[pose.action.kind] !== undefined) {
    return SWARM;
  }

  if (isCallingOcean(pose) && pose.actionSeconds < OCEAN_CALL.restsAt) {
    return RISING;
  }

  return hasOpenWings(pose) ? AROUND_WINGS : NO_SHEETS;
}

function markOf(body: Object3D, name: string): Object3D {
  const mark = body.getObjectByName(name);

  if (mark === undefined) {
    throw new Error(`The model of the paper angel has no "${name}" mark.`);
  }

  return mark;
}

/** The star in his fist, the wings on his back and the sheets that he comes apart into. */
export function foldPaperBody(body: Group): Weapons {
  const figure = new Group().add(...body.children);
  const star = new Mesh(createStarShape(), createPaperPaint());
  const wings = createPaperWings();
  const swirl = createLeafSwirl(SHEETS, LOOSE_SHEETS);
  const world = new Group().add(swirl.object);
  const middle = new Vector3();
  let [opened, moment, size] = [0, 0, USUAL_SIZE];

  star.scale.setScalar(STAR_SIZE);
  markOf(figure, "starGrip").add(star);
  body.add(figure, wings.object, world);
  // The sheets know their own place in the world, wherever the body is.
  world.matrixAutoUpdate = false;

  return {
    blades: [],
    palm: markOf(figure, "leftPalm"),
    show(pose, seconds) {
      const isHuge = isCallingOcean(pose) || (pose.paper?.oceanSteps ?? 0) > 0;
      const { pace, strength } = pose.speed > 1 ? BEATS.moving : BEATS.still;

      figure.visible = !isDissolved(pose);
      opened = MathUtils.damp(opened, hasOpenWings(pose) ? 1 : 0, OPENS_PER_SECOND, seconds);
      size = MathUtils.damp(size, isHuge ? OCEAN_SIZE : USUAL_SIZE, OPENS_PER_SECOND / 2, seconds);
      moment += pace * seconds;
      wings.show({ opened, strength, moment, size });

      // The body already is where this picture wants it, but its matrix is still the one of the last.
      body.updateMatrix();
      world.matrix.copy(body.matrix).invert();
      world.matrixWorldNeedsUpdate = true;
      middle.set(pose.x, Math.max(body.position.y, floorHeightAt(pose)), pose.z);
      swirl.follow({ ...cloudOf(pose), middle }, seconds);
    },
  };
}
