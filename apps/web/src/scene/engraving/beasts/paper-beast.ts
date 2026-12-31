import { type BufferGeometry, Group, MathUtils, Mesh, PlaneGeometry, type Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { positionLocal, sin, smoothstep, uniform, uv, vec3 } from "three/tsl";

import { createFlatPaint } from "../../drawing/paint/toon";

/** How high the picture is, in shares of its length. */
const HEIGHT_SHARE = 2 / 3;

/** How far under the back the sheet is as open as it gets, in shares of the height. */
const ROUND_BACK = 0.3;

/** The fold is a little inside the drawing, or its border would let the light pass. */
const UNDER_THE_LINE = 0.04;

/** How a beast is folded. */
export interface Fold {
  /** From the tail to the nose, in meters. */
  readonly meters: number;
  /** From the fold to each side, where the belly is, in meters. */
  readonly halfWidth: number;
  /** The line of its back in the picture, from the tail to the nose, in shares of the height. */
  readonly back: readonly number[];
}

const COLUMNS = 18;
const ROWS = 14;

/** The rows from here up are over the back, where only a horn or a tail may be. */
const BACK_ROW = 0.75;

/** How far a leg goes to each side, in shares of the length, and how high the back jumps. */
const STEP_SHARE = 0.075;
const JUMP_SHARE = 0.02;

/** Paper takes the light of the place, and still is the brightest thing of the fight. */
const SHINE = 0.22;

/** How high the back is there, between two of the places where it was measured. */
function backAt(back: readonly number[], along: number): number {
  const place = along * (back.length - 1);
  const before = back[Math.floor(place)] ?? 0;
  const after = back[Math.ceil(place)] ?? before;

  return MathUtils.lerp(before, after, place - Math.floor(place));
}

/** Bends the rows along the back, so the sheet closes exactly there. */
function heightAt(back: number, row: number): number {
  return row <= BACK_ROW ? (row / BACK_ROW) * back : MathUtils.mapLinear(row, BACK_ROW, 1, back, 1);
}

/** Closed along the back, open at the belly, and closed again at the tail and at the nose. */
function openingAt(back: number, along: number, high: number): number {
  const body = Math.sqrt(MathUtils.clamp((back - high) / ROUND_BACK, 0, 1));
  const legs = 0.72 + 0.28 * MathUtils.smoothstep(high, 0, 0.36);
  const tail = MathUtils.smoothstep(along, 0, 0.26);
  const head = 1 - 0.5 * MathUtils.smoothstep(along, 0.68, 0.86);
  const nose = 1 - MathUtils.smoothstep(along, 0.88, 1);

  return body * legs * tail * head * nose;
}

/** One side of the beast, which looks to the south and stands on the ground. */
function createSide({ meters, halfWidth, back }: Fold, side: 1 | -1): BufferGeometry {
  const shape = new PlaneGeometry(1, 1, COLUMNS, ROWS);
  const places = shape.getAttribute("position");
  const pictures = shape.getAttribute("uv");

  for (let index = 0; index < places.count; index += 1) {
    const along = pictures.getX(index);
    const line = backAt(back, along) - UNDER_THE_LINE;
    const high = heightAt(line, pictures.getY(index));
    const aside = side * halfWidth * openingAt(line, along, high);

    pictures.setY(index, high);
    places.setXYZ(index, aside, high * HEIGHT_SHARE * meters, (along - 0.5) * meters);
  }

  return shape;
}

/** A sheet folded along the back of the beast, so it has two sides from wherever people look. */
function createFoldedSheet(fold: Fold): BufferGeometry {
  const sheet = mergeGeometries([createSide(fold, 1), createSide(fold, -1)]);

  sheet.computeVertexNormals();

  return sheet;
}

export interface PaperBeast {
  object: Group;
  /** The moment of its steps, in radians, and how long they are, from 0 to 1. */
  walk: (phase: number, stride: number) => void;
}

/** Makes beasts of this picture. */
export function createPaperBeastMaker(picture: Texture, fold: Fold): () => PaperBeast {
  const sheet = createFoldedSheet(fold);
  const { meters } = fold;

  return () => {
    const phase = uniform(0);
    const stride = uniform(0);
    const paint = createFlatPaint({
      map: picture,
      alphaTest: 0.5,
      emissive: "#ffffff",
      emissiveMap: picture,
      emissiveIntensity: SHINE,
    });
    const legs = smoothstep(0.34, 0, uv().y);
    // The legs of the front and of the back go against each other, as in a gallop.
    const step = sin(phase.add(uv().x.mul(4.2)))
      .mul(legs)
      .mul(stride)
      .mul(STEP_SHARE * meters);
    const jump = sin(phase.add(uv().x.mul(2.4)))
      .mul(stride)
      .mul(JUMP_SHARE * meters);

    paint.positionNode = positionLocal.add(vec3(0, jump, step));

    const body = new Mesh(sheet, paint);
    const object = new Group().add(body);

    body.castShadow = true;
    object.rotation.order = "YXZ"; // it leans to its own side, wherever it looks

    return {
      object,
      walk(moment, long) {
        phase.value = moment;
        stride.value = long;
      },
    };
  };
}
