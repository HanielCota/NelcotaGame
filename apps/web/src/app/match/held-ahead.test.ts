import { describe, expect, test } from "bun:test";

import {
  createMatch,
  type GroundPoint,
  HURL,
  metersBetween,
  placePlayer,
  type Player,
  throwTarget,
} from "@nelcota/game";

import { HeldAhead } from "./held-ahead";
import { ME, playerBetween, type ShownMatch, worldBetween } from "./shown-match";

type Seen = Pick<ShownMatch, "player" | "enemies" | "grasps">;

const FRAME = 1 / 60;
const world = worldBetween({
  before: { ...createMatch(1).readSurroundings(), friends: [] },
  after: { ...createMatch(1).readSurroundings(), friends: [] },
  share: 1,
  lag: 0,
});
const [first] = world.enemies;

if (first === undefined) {
  throw new Error("The first phase has no enemy.");
}

const foe = { ...first, height: 0, action: { kind: "rest", steps: 0 } } as const;
const { id } = foe;
const HERO = { x: foe.x, z: foe.z + 4 };

function holding(place: GroundPoint): Partial<Player> {
  return {
    action: { kind: "levitation", steps: 30 },
    carried: { foe: id, x: place.x, z: place.z, height: 1.5, steps: 30 },
  };
}

/** A picture where the server still has the enemy in this place. */
function pictureOf(
  player: Partial<Player>,
  { at = foe, isInAir = true }: { at?: GroundPoint; isInAir?: boolean } = {},
): Seen {
  const after = { ...placePlayer(HERO, { hero: "gravityMage" }), ...player };
  const grasp = { id: "grasp", owner: ME, foe: id, thing: null, steps: 9, seconds: 0.2 } as const;

  return {
    player: playerBetween({ before: after, after, share: 1, lag: 0 }),
    enemies: [{ ...foe, x: at.x, z: at.z }],
    grasps: isInAir ? [{ ...grasp, x: at.x, z: at.z, height: 0 }] : [],
  };
}

function drawnIn({ enemies: [enemy] }: Seen): GroundPoint {
  if (enemy === undefined) {
    throw new Error("The enemy is not in the picture.");
  }

  return enemy;
}

function watch(held: HeldAhead, picture: () => Seen, frames: number): Seen {
  const seen = Array.from({ length: frames }, () => held.follow(picture(), FRAME)).at(-1);

  return seen ?? picture();
}

describe("who the person of this page holds", () => {
  const place = { x: foe.x + 3, z: foe.z };

  test("leaves the place of the server without a jump, and gets to the hand at once", () => {
    const held = new HeldAhead();
    const start = held.follow(pictureOf(holding(place)), FRAME);

    expect(metersBetween(drawnIn(start), foe)).toBeCloseTo(0);

    const later = watch(held, () => pictureOf(holding(place)), 30);

    expect(metersBetween(drawnIn(later), place)).toBeLessThan(0.05);
    expect(later.grasps[0]).toMatchObject({ x: later.enemies[0]?.x, z: later.enemies[0]?.z });
  });

  test("flies before the server says it, and then stays where the server has it", () => {
    const held = new HeldAhead();
    const target = throwTarget(HERO, place, foe);
    const landed = { x: foe.x + 8, z: foe.z };

    watch(held, () => pictureOf(holding(place)), 30);

    const flying = (): Seen => pictureOf({ action: { kind: "hurl", steps: 4, target } });
    const away = drawnIn(watch(held, flying, 16));

    expect(metersBetween(away, place)).toBeGreaterThan(HURL.metersPerSecond * 0.12);

    const rest = (): Seen => pictureOf({}, { at: landed, isInAir: false });

    expect(metersBetween(drawnIn(watch(held, rest, 90)), landed)).toBeLessThan(0.05);
  });

  test("slides back when it was let go, and nothing else ever moves", () => {
    const held = new HeldAhead();

    watch(held, () => pictureOf(holding(place)), 30);

    const first = watch(held, () => pictureOf({}), 1);

    expect(metersBetween(drawnIn(first), place)).toBeLessThan(0.05);
    expect(metersBetween(drawnIn(watch(held, () => pictureOf({}), 60)), foe)).toBeLessThan(0.02);

    const free = pictureOf({});

    expect(new HeldAhead().follow(free, FRAME)).toBe(free);
  });
});
