import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { BoxGeometry, Group } from "three";

import { dye } from "../drawing/shapes/dye";
import { FACING_CAMERA } from "../view/camera";
import { birdAt, laughAt } from "./chase";
import { createPart } from "./pet-part";

const INK = "#fff8e2";
const LINE_METERS = 0.045;
const LETTER_METERS = 0.24;

const WORDS = 3;
const WORD_SECONDS = 1.2;
const RISE_METERS = 0.7;
const OVER_HEAD_METERS = 0.55;

export interface Laughter {
  readonly object: Group;
  show: (seconds: number, middle: GroundPoint) => void;
}

function createLine(length: number, lean: number, x: number, y: number): BoxGeometry {
  return new BoxGeometry(LINE_METERS, length, LINE_METERS).rotateZ(lean).translate(x, y, 0);
}

/** "HA", in straight lines, so it needs no letters from a file. */
function createWord(): Group {
  const lines = [
    createLine(LETTER_METERS, 0, -0.21, 0),
    createLine(LETTER_METERS, 0, -0.07, 0),
    createLine(0.14, Math.PI / 2, -0.14, 0),
    createLine(LETTER_METERS, -0.32, 0.09, 0),
    createLine(LETTER_METERS, 0.32, 0.165, 0),
    createLine(0.09, Math.PI / 2, 0.128, -0.035),
  ];
  const word = createPart(
    lines.map((line) => dye(line, INK)),
    [0, 0, 0],
  );

  word.quaternion.copy(FACING_CAMERA);

  for (const drawing of word.children) {
    drawing.castShadow = false; // a word is not a thing
  }

  return word;
}

/** What he laughs goes up from where he was, and disappears. */
export function createLaughter(): Laughter {
  const words = Array.from({ length: WORDS }, createWord);

  return {
    object: new Group().add(...words),
    show(seconds, middle) {
      words.forEach((word, index) => {
        const age = (((seconds / WORD_SECONDS + index / WORDS) % 1) + 1) % 1;
        const born = seconds - age * WORD_SECONDS;
        const size = Math.sin(age * Math.PI) * laughAt(born);
        const { height, ...flight } = birdAt(born);
        const [x, z] = [middle.x + flight.x, middle.z + flight.z];

        word.visible = size > 0.01;
        word.scale.setScalar(Math.max(size, 0.01));
        word.position.set(
          x,
          floorHeightAt({ x, z }) + height + OVER_HEAD_METERS + age * RISE_METERS,
          z,
        );
      });
    },
  };
}
