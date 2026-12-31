import { describe, expect, test } from "bun:test";

import type { BossKind } from "@nelcota/game";
import { Bone, Box3, Group } from "three";

import { type Stance, STANDING } from "../pose";
import { BossJoints } from "./boss-joints";
import type { Course } from "./limbs";
import { createCactusBody } from "./made/cactus";
import { createCoconutKingBody } from "./made/coconut-king";
import { createCrabBody } from "./made/crab";
import { createSerpentBody } from "./made/serpent";

const NEEDED = ["body", "chest", "head", "armLeft", "foreLeft", "armRight", "foreRight"];

const STILL: Course = { ahead: 0, up: 0, turning: 0 };
const PICTURE = 1 / 60;

const BONES = [
  "chest",
  "head",
  "armLeft",
  "foreLeft",
  "armRight",
  "foreRight",
  "legLeft",
  "shinLeft",
  "legRight",
  "shinRight",
  "cape",
];

/** A body with only its bones, after some pictures in the same pose. */
function pose(stance: Partial<Stance>, course: Course = STILL, pictures = 90) {
  const model = new Group();
  const bones = new Map(BONES.map((name) => [name, new Bone()]));

  for (const [name, bone] of bones) {
    bone.name = name;
    model.add(bone);
  }

  const joints = new BossJoints(model, "kingCashew");

  for (let picture = 0; picture < pictures; picture += 1) {
    joints.move({ ...STANDING, ...stance }, course, 0, PICTURE);
  }

  return (name: string) => bones.get(name)?.rotation ?? new Bone().rotation;
}

/** The names in the file of a model, which keeps its description before the shapes. */
async function namesIn(kind: BossKind): Promise<string> {
  const file = kind.replace(/[A-Z]/u, (letter) => `-${letter.toLowerCase()}`);
  const url = new URL(`../../../../assets/models/enemies/${file}.glb`, import.meta.url);
  const bytes = await Bun.file(url).bytes();
  const length = new DataView(bytes.buffer).getUint32(12, true);

  return new TextDecoder().decode(bytes.subarray(20, 20 + length));
}

test.each(["stoneCashew", "mudCashew", "goldCashew", "queenNut", "kingCashew"] as const)(
  "the model of the %s has the bones that its body bends",
  async (kind) => {
    const names = await namesIn(kind);

    expect(NEEDED.slice(1).filter((name) => !names.includes(`"${name}"`))).toEqual([]);
  },
);

test.each([
  ["crab", createCrabBody],
  ["cactus", createCactusBody],
  ["king of the coconuts", createCoconutKingBody],
  ["serpent", createSerpentBody],
])("the body of the %s stands on the ground and has the bones that it bends", (_, create) => {
  const body = create();
  const box = new Box3().setFromObject(body);

  expect(NEEDED.filter((name) => body.getObjectByName(name) === undefined)).toEqual([]);
  expect(box.min.y).toBeGreaterThan(-0.12);
  expect(box.max.y).toBeGreaterThan(1.3);
  expect(box.max.y).toBeLessThan(1.7);
});

describe("the arms", () => {
  test("go over the head before a blow, and down in front with it", () => {
    expect(pose({ fling: -1 })("armLeft").x).toBeLessThan(-2.2);
    expect(pose({ fling: 1 })("armLeft").x).toBeGreaterThan(-0.8);
    expect(pose({ fling: 1 })("armLeft").x).toBeLessThan(-0.2);
  });

  test("throw one at a time, while the chest turns to that side", () => {
    const turns = pose({ fling: 1, lead: 1 });

    expect(turns("armLeft").x).toBeLessThan(-1.2);
    expect(turns("armRight").x).toBeGreaterThan(-0.4);
    expect(turns("chest").y).toBeLessThan(-0.3);
  });
});

test("only the leg that stays behind bends its knee", () => {
  const turns = pose({ steps: 1 });

  expect(turns("shinLeft").x).toBeGreaterThan(0.5);
  expect(turns("shinRight").x).toBeCloseTo(0);
});

test("the face still looks ahead when the body leans", () => {
  expect(pose({ tilt: 0.5 })("head").x).toBeLessThan(pose({})("head").x - 0.2);
});

test("the cape flies behind who runs or falls, and arrives a little later", () => {
  const running: Course = { ahead: 9, up: 0, turning: 0 };
  const falling: Course = { ahead: 0, up: -9, turning: 0 };

  expect(pose({}, running)("cape").x).toBeGreaterThan(0.6);
  expect(pose({}, falling)("cape").x).toBeGreaterThan(0.5);
  expect(pose({}, running, 3)("cape").x).toBeLessThan(0.3);
});
