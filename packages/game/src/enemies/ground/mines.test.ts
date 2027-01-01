import { expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import { stepsIn } from "../../time";
import { hangEnemy } from "../enemy";
import { type EnemyDeed, Horde } from "../horde";
import { MINE } from "./mines";

const FIELD: GroundPoint = PLACES.stoneCircle;
const ID = "queen";
const FAR: GroundPoint = pointAhead(FIELD, Math.PI / 2, 60);

/** The queen has just thrown her mines around this place. */
function mined(): Horde {
  const queen = hangEnemy({
    id: ID,
    kind: "queenNut",
    phase: 1,
    perch: { ...FIELD, height: 0 },
    home: FIELD,
    heading: 0,
  });
  const target = pointAhead(FIELD, 0, 5);
  const horde = new Horde([
    {
      ...queen,
      action: { kind: "windup", steps: 0, attack: "landMines", from: FIELD, target, left: 0 },
    },
  ]);

  run(horde, 1.6, []);

  return horde;
}

function run(horde: Horde, seconds: number, preys: readonly GroundPoint[]): EnemyDeed[] {
  return Array.from({ length: stepsIn(seconds) }, () => horde.step(preys)).flat();
}

function blasts(deeds: readonly EnemyDeed[]): EnemyDeed[] {
  return deeds.filter((deed) => deed.kind === "blast" && deed.attack === null);
}

function firstOf(horde: Horde): GroundPoint {
  const [mine] = horde.mines;

  if (mine === undefined) {
    throw new Error("There is no mine.");
  }

  return { x: mine.x, z: mine.z };
}

test("they stay on the ground after the attack, each with its own name", () => {
  const { mines } = mined();

  expect(mines).toHaveLength(6);
  expect(new Set(mines.map(({ id }) => id)).size).toBe(6);
});

test("who comes close lights one, and it blows up a moment later", () => {
  const horde = mined();
  const place = firstOf(horde);

  run(horde, MINE.armsAfter, [FAR]);

  expect(blasts(run(horde, MINE.fuseSeconds - 0.1, [place]))).toEqual([]);
  expect(blasts(run(horde, 0.2, [FAR]))).toMatchObject([{ foe: ID, ...place }]);
  expect(horde.mines).toHaveLength(5);
});

test("who falls on one before it is ready has time to leave", () => {
  const horde = mined();
  const place = firstOf(horde);

  run(horde, 0.3, [place]);

  expect(horde.mines.every(({ fuseSteps }) => fuseSteps === null)).toBe(true);
});

test("the ones that nobody touched blow up by themselves", () => {
  const horde = mined();

  expect(blasts(run(horde, MINE.lasts + MINE.fuseSeconds + 0.1, [FAR]))).toHaveLength(6);
  expect(horde.mines).toEqual([]);
});

test("they go away in peace with the one who left them", () => {
  const horde = mined();

  horde.hurt(ID, { who: "ana", strike: "swing", damage: 10_000, from: FIELD });

  expect(blasts(run(horde, 1, [firstOf(horde)]))).toEqual([]);
  expect(horde.mines).toEqual([]);
});
