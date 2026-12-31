import { type Action, isAscended, isStatue, stageOf } from "@nelcota/game";
import type { Texture } from "three";
import { step, texture, uniform, uv, vec2 } from "three/tsl";
import type { Node, TextureNode } from "three/webgpu";

import type { Pose } from "./pose";

/** The faces are side by side in a row under the paint of the body, in this order. */
const FACES = { calm: 0, closed: 1, effort: 2, golden: 3 };
const FACE_WIDTH = 0.25;
const FACES_START = 0.75;

/** What nobody does with a calm face. */
const EFFORTS: ReadonlySet<Action["kind"]> = new Set([
  "swing",
  "whirlwind",
  "dash",
  "skySword",
  "counter",
  "shot",
  "arrowRain",
  "sunShot",
  "iceVolley",
  "frostLeap",
  "cleave",
  "axeThrow",
  "batPounce",
  "nightfall",
  "starThrow",
  "whiteBurial",
  "bombThrow",
  "detonation",
  "oceanCall",
  "nobleCut",
  "conjuredCut",
  "execution",
  "sentence",
  "celestialBlast",
  "stormCut",
  "daggerThrow",
  "thunderTop",
  "stormExecution",
  "judgement",
]);

/** The mouth does not close between two strikes in a row. */
const EFFORT_LASTS = 0.3;
const PAIN_LASTS = 0.22;

/** Two rhythms that do not match, so nobody notices that they repeat. */
const BLINKS = [
  { every: 3.7, lasts: 0.13 },
  { every: 8.3, lasts: 0.11 },
];

/** The last sword and the supreme form. */
function hasEyesOfLight({ form = null, storm = null }: Pose): boolean {
  return stageOf({ form }) === "emperor" || isAscended({ storm });
}

/** Changes the face of a body that has more than one in its picture. */
export class Face {
  private readonly shown = uniform(FACES.calm);
  private seconds = 1; // the first blink is not in the first picture
  private effort = 0;
  private pain = 0;
  private readonly pictures: TextureNode[] = [];

  /** The color of the body, with the face of now. */
  paint(picture: Texture): Node<"vec4"> {
    const isFace = step(FACES_START, uv().y);

    const paint = texture(picture, uv().add(vec2(isFace.mul(this.shown).mul(FACE_WIDTH), 0)));

    this.pictures.push(paint);

    return paint;
  }

  /** The same body in another picture, such as new clothes. */
  repaint(picture: Texture): void {
    for (const paint of this.pictures) {
      paint.value = picture;
    }
  }

  flinch(): void {
    this.pain = PAIN_LASTS;
  }

  update(pose: Pose, seconds: number): void {
    const { action } = pose;

    this.seconds += seconds;
    this.pain -= seconds;
    this.effort = EFFORTS.has(action.kind) ? EFFORT_LASTS : this.effort - seconds;
    this.shown.value = this.faceNow(pose);
  }

  private faceNow(pose: Pose): number {
    // Caught by surprise, and with no time to close the mouth.
    if (isStatue(pose)) {
      return FACES.effort;
    }

    if (pose.action.kind === "fallen" || pose.ailment?.kind === "dazed" || this.pain > 0) {
      return FACES.closed;
    }

    // The eyes of who has the strongest form are only light. Nobody else has this face.
    if (hasEyesOfLight(pose)) {
      return FACES.golden;
    }

    if (this.effort > 0) {
      return FACES.effort;
    }

    const isBlinking = BLINKS.some(({ every, lasts }) => this.seconds % every < lasts);

    return isBlinking ? FACES.closed : FACES.calm;
  }
}
