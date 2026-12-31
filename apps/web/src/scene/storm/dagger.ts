import { MARKED_DAGGER } from "@nelcota/game";
import { type AnimationClip, Group, Matrix4, type Object3D, type Texture, Vector3 } from "three";
import type { MeshToonNodeMaterial } from "three/webgpu";

import daggerUrl from "../../../assets/models/characters/weapons/storm-dagger.glb";
import type { Weapons } from "../characters/character";
import { HeldArm } from "../characters/motion/held-arm";
import type { Pose } from "../characters/pose";
import type { BladeTrail } from "../characters/weapons/sword";
import { createInstances } from "../drawing/instances";
import { loadModel, type PaintedModel } from "../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { STORM } from "./storm-paint";

const HERE = [new Matrix4()];

/** The light goes farther than the steel, because the blade is short. */
const DAGGER_TRAIL: BladeTrail = {
  start: new Vector3(0, 0.12, 0),
  end: new Vector3(0, 0.72, 0),
  colors: [STORM.amber, STORM.gold, STORM.cream],
};

const TOP_ARM = ["LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand"] as const;

/** Between the dagger that leaves and the next one, the hand is empty. */
const EMPTY_SECONDS = 0.13;

export type DaggerModel = Pick<PaintedModel, "geometry" | "map">;

let loading: Promise<DaggerModel> | null = null;

/** The same steel is in his hand, in the air and on the ground. */
export async function loadDagger(): Promise<DaggerModel> {
  loading ??= loadModel(daggerUrl);

  return loading;
}

/** The dagger outside the hand has light of its own, or it would be lost on the ground. */
export function createShiningPaint(map: Texture | null): MeshToonNodeMaterial {
  return createToonPaint({ map, emissive: STORM.gold, emissiveIntensity: 0.38 });
}

function isHandEmpty({ action, actionSeconds }: Pose): boolean {
  const { releasesAt } = MARKED_DAGGER;

  return (
    action.kind === "daggerThrow" &&
    actionSeconds >= releasesAt &&
    actionSeconds < releasesAt + EMPTY_SECONDS
  );
}

/** The dagger goes in the right hand, and the left one is free for the top of thunder. */
export function holdDagger(
  body: Object3D,
  { geometry, map }: DaggerModel,
  animations: readonly AnimationClip[],
): Weapons {
  const grip = body.getObjectByName("daggerGrip");
  const palm = body.getObjectByName("leftPalm");
  const hold = animations.find(({ name }) => name === "topHold");

  if (grip === undefined || palm === undefined || hold === undefined) {
    throw new Error("The model of the runner of the storm has no marks in the hands.");
  }

  const object = new Group().add(
    createOutlines(geometry, HERE, THIN_OUTLINE),
    createInstances({ geometry, material: createToonPaint({ map }) }, HERE),
  );
  const arm = new HeldArm(body, hold, TOP_ARM);

  grip.add(object);

  return {
    blades: [{ object, hand: "right", trail: DAGGER_TRAIL }],
    palm,
    show(pose, seconds) {
      object.visible = !isHandEmpty(pose);
      arm.update((pose.storm?.topSteps ?? null) !== null, seconds);
    },
  };
}
