import { expect, test } from "bun:test";

import { BOSSES } from "./enemies/bosses";
import { type Enemy, fullHealthOf, hangEnemy } from "./enemies/enemy";
import { Horde } from "./enemies/horde";
import { prizeOf } from "./enemies/prizes";
import { Fight } from "./fight";
import { FINALE } from "./finale/finale";
import { type GroundPoint, pointAhead } from "./geometry/shapes";
import { LANDS } from "./map/lands/lands";
import type { DummySpot } from "./map/training-yard";
import { PHASE_REST_SECONDS } from "./phase";
import { STANDING } from "./players/command";
import { FULL_HEALTH, NO_KIT, placePlayer } from "./players/player";
import type { Tally } from "./tallies";
import { stepsIn } from "./time";

/** The last phase with a village. */
const { dummies, places } = LANDS.backlands;
const HERE = places.stoneCircle;

function dummyOf(wanted: DummySpot["kind"]): GroundPoint {
  return dummies.find(({ kind }) => kind === wanted) ?? HERE;
}

/** A cashew of the last phase, on its feet in front of somebody in the stone circle. */
function standCashew(): Enemy {
  const home = pointAhead(HERE, 0, 1.2);
  const fruit = hangEnemy({
    id: "enemy",
    kind: "cashew",
    phase: 5,
    home,
    perch: { ...home, height: 2 },
    heading: 0,
  });

  return { ...fruit, height: 0, action: { kind: "chase", steps: 0 } };
}

function run(fight: Fight, steps: number): void {
  for (let step = 0; step < steps; step += 1) {
    fight.step();
  }
}

function healthOfCashew({ enemies }: Fight): number {
  return enemies.find(({ id }) => id === "enemy")?.health ?? 0;
}

/** Only the last fight ends in results. */
function finish(fight: Fight): ReadonlyMap<string, Tally> {
  fight.progress.defeatedBosses = BOSSES;
  run(fight, stepsIn(PHASE_REST_SECONDS));
  fight.progress.defeatedBosses = BOSSES;
  run(fight, stepsIn(FINALE.seedSeconds + FINALE.bloomSeconds + 0.1));

  return fight.results ?? new Map();
}

test("the damage and the defeat are of who struck, and the coins are of everybody", () => {
  const cashew = standCashew();
  const fight = new Fight(5, new Horde([cashew]));

  fight.enter("ana", "ranch", { hero: "swordswoman", ...NO_KIT });
  fight.enter("bia", "ranch", { hero: "iceArcher", ...NO_KIT });
  fight.place("ana", { ...placePlayer(HERE), safeSteps: stepsIn(60) });

  while (healthOfCashew(fight) > 0) {
    fight.wish("ana", { ...STANDING, wants: ["swing"] });
    fight.step();
  }

  const results = finish(fight);
  const coins = prizeOf("cashew", 5);

  // The last blow takes only what was left.
  expect(results.get("ana")).toEqual({
    damage: fullHealthOf({ ...cashew, party: 2 }),
    defeats: 1,
    falls: 0,
    care: 0,
    coins,
  });
  expect(results.get("bia")).toEqual({ damage: 0, defeats: 0, falls: 0, care: 0, coins });
});

test("the dummies of the ranch give no damage to the results", () => {
  const straw = dummyOf("straw");
  const fight = new Fight(5, new Horde([]));

  fight.enter("ana", "ranch", { hero: "swordswoman", ...NO_KIT });
  fight.place("ana", placePlayer(pointAhead(straw, Math.PI, 1.6)));
  fight.wish("ana", { ...STANDING, wants: ["swing"] });
  run(fight, stepsIn(0.5));

  expect(finish(fight).get("ana")?.damage).toBe(0);
});

test("each fall counts, and going to another place does not forget it", () => {
  const striker = dummyOf("striker");
  const fight = new Fight(5, new Horde([]));

  fight.enter("ana", "ranch", { hero: "swordswoman", ...NO_KIT });
  fight.place("ana", { ...placePlayer(pointAhead(striker, 0, 1.4)), health: 1 });

  while (fight.players.get("ana")?.action.kind !== "fallen") {
    fight.step();
  }

  fight.place("ana", { ...placePlayer(HERE), health: FULL_HEALTH });

  expect(finish(fight).get("ana")?.falls).toBe(1);
});

test("the health that somebody gives back is theirs in the results", () => {
  const fight = new Fight(5, new Horde([]));

  fight.enter("ana", "ranch", { hero: "bonfireMage", ...NO_KIT });
  fight.enter("bia", "ranch", { hero: "swordswoman", ...NO_KIT });
  fight.place("ana", placePlayer(HERE, { hero: "bonfireMage" }));
  fight.place("bia", { ...placePlayer(HERE), health: 95, breathlessSteps: stepsIn(60) });
  fight.wish("ana", { ...STANDING, target: HERE, wants: ["whirlwind"] });
  run(fight, stepsIn(2));

  const results = finish(fight);

  expect(results.get("ana")?.care).toBe(5);
  expect(results.get("bia")?.care).toBe(0);
});
