import { type LeafStage, stageOf, SUPREME_RELEASE } from "@nelcota/game";
import { Group, MathUtils, Matrix4, Mesh, type Object3D, Vector3 } from "three";

import katanaUrl from "../../../../assets/models/characters/weapons/katana.glb";
import { createInstances } from "../../drawing/instances";
import { loadModel } from "../../drawing/model";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { createLightSword, createSwordPaint } from "../../imperial/blades/light-sword";
import { BLOSSOM } from "../../imperial/imperial-paint";
import type { Weapons } from "../character";
import type { Pose } from "../pose";
import type { BladeTrail } from "./sword";

const HERE = [new Matrix4()];

const KATANA_TRAIL: BladeTrail = {
  start: new Vector3(0, 0.2, 0.02),
  end: new Vector3(0, 0.9, -0.05),
  colors: [BLOSSOM.wine, BLOSSOM.rose, BLOSSOM.pale],
};

/** How many times bigger than the katana the swords of light are. */
const CONJURED_SIZE = 1.45;
const EMPEROR_SIZE = 1.3;

/** The hand opens, and the katana goes through the floor. */
const FALL = { startsAt: 0.3, endsAt: SUPREME_RELEASE.sinksAt + 0.3 } as const;

/** Where it falls, from the feet, in meters of the model. */
const FALL_PLACE = { x: -0.34, z: 0.3 } as const;
const FALL_FROM = 1.35;
const FALL_TO = -0.35;

/** The petals come out of the katana, so it stays in his hand to command them. */
const STEEL_STAGES: ReadonlySet<LeafStage | null> = new Set([null, "katana", "leaves"]);

const CONJURING: ReadonlySet<Pose["action"]["kind"]> = new Set(["conjuredCut", "execution"]);

export interface KatanaParts {
  /** The real one, with the hand at the origin and the blade up. */
  readonly steel: Group;
  /** The same one, on its way to the ground. */
  readonly falling: Group;
  readonly light: Mesh;
}

/** Makes the katana, and the one of light that takes its place. */
export async function loadKatana(): Promise<() => KatanaParts> {
  const { geometry, map } = await loadModel(katanaUrl);
  const steel = new Group().add(
    createOutlines(geometry, HERE, THIN_OUTLINE),
    createInstances({ geometry, material: createToonPaint({ map }) }, HERE),
  );
  const lightShape = createLightSword();
  const lightPaint = createSwordPaint();

  return () => ({
    steel: steel.clone(),
    falling: steel.clone(),
    light: new Mesh(lightShape, lightPaint),
  });
}

function isFalling({ action, actionSeconds }: Pose): boolean {
  return action.kind === "supremeRelease" && actionSeconds >= FALL.startsAt;
}

/** The size of the sword of light in his hand, or null while it is not there. */
function lightSizeOf({ action }: Pose, stage: LeafStage | null): number | null {
  if (stage === "emperor") {
    return EMPEROR_SIZE;
  }

  return CONJURING.has(action.kind) ? CONJURED_SIZE : null;
}

/** The katana is in his hand until it falls and becomes a garden or an arena. */
export function holdKatana(body: Object3D, { steel, falling, light }: KatanaParts): Weapons {
  const grip = body.getObjectByName("katanaGrip");
  const palm = body.getObjectByName("leftPalm");

  if (grip === undefined || palm === undefined) {
    throw new Error("The model of the swordsman of the leaves has no marks in the hands.");
  }

  const object = new Group().add(steel, light);

  grip.add(object);
  body.add(falling);
  falling.rotation.x = Math.PI; // with the point down

  return {
    blades: [{ object, hand: "right", trail: KATANA_TRAIL }],
    palm,
    show(pose) {
      const stage = stageOf({ form: pose.form ?? null });
      const size = lightSizeOf(pose, stage);
      const isDropped = isFalling(pose);

      steel.visible = size === null && !isDropped && STEEL_STAGES.has(stage);
      light.visible = size !== null;
      falling.visible = isDropped && pose.actionSeconds < FALL.endsAt;
      object.scale.setScalar(size ?? 1);

      if (falling.visible) {
        const share = MathUtils.inverseLerp(FALL.startsAt, FALL.endsAt, pose.actionSeconds);

        falling.position.set(
          FALL_PLACE.x,
          MathUtils.lerp(FALL_FROM, FALL_TO, share * share),
          FALL_PLACE.z,
        );
      }
    },
  };
}
