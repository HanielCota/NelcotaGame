import { expect, test } from "bun:test";

import { type Enemy } from "../enemies/enemy";
import { growEnemies, Horde } from "../enemies/horde";
import { pointAhead } from "../geometry/shapes";
import { LANDS } from "../map/lands/lands";
import { PLACES } from "../map/places";
import { BODY_RADIUS, fitsBody } from "../movement/body";
import { PHASES } from "../phase";
import { stepsIn } from "../time";
import { ALTAR, altarOf } from "./altar";
import { fall, gather, playerOf, riseAlone, run, send, SUN, whoRose } from "./rebirth-sample";

test("the altar is in the middle of the last fight of each land", () => {
  expect(altarOf(4)).toEqual({ x: LANDS.beach.arena.x, z: LANDS.beach.arena.z });
  expect(altarOf(5)).toEqual({ x: LANDS.backlands.arena.x, z: LANDS.backlands.arena.z });
});

test.each(PHASES)("in the phase %d there is room to stand on the whole altar", (phase) => {
  const altar = altarOf(phase);
  const border = [0, 1, 2, 3].map((side) =>
    pointAhead(altar, (side * Math.PI) / 2, ALTAR.radius - 0.4),
  );

  for (const spot of [altar, ...border]) {
    expect(fitsBody(spot, BODY_RADIUS)).toBe(true);
  }
});

test("who fell is born again on the altar after a friend stays there for five seconds", () => {
  const fight = gather(["ana", "bia"]);

  fall(fight, "ana");
  send(fight, "bia", SUN);

  expect(whoRose(run(fight, ALTAR.vigilSeconds - 0.1))).toEqual([]);
  expect(whoRose(run(fight, 0.2))).toEqual(["ana"]);
  expect(playerOf(fight, "ana")).toMatchObject({ health: 90, action: { kind: "free" } });
  expect(
    Math.hypot(playerOf(fight, "ana").x - SUN.x, playerOf(fight, "ana").z - SUN.z),
  ).toBeLessThan(ALTAR.radius);
  expect(fight.readSurroundings().hope).toMatchObject({ rebirthsLeft: 2, vigilSteps: 0 });
});

test("nobody stands again by asking for it", () => {
  const fight = gather(["ana", "bia"]);

  expect(whoRose(riseAlone(fight))).toEqual([]);
  expect(playerOf(fight, "ana").action.kind).toBe("fallen");
});

test("a friend out of the altar brings nobody back, and leaving it starts the time again", () => {
  const fight = gather(["ana", "bia"]);

  fall(fight, "ana");
  send(fight, "bia", pointAhead(SUN, 0, ALTAR.radius + 0.1));
  expect(whoRose(run(fight, ALTAR.vigilSeconds + 1))).toEqual([]);

  send(fight, "bia", SUN);
  run(fight, ALTAR.vigilSeconds - 1);
  send(fight, "bia", PLACES.crossroads);
  run(fight, 0.1);
  send(fight, "bia", SUN);
  expect(whoRose(run(fight, ALTAR.vigilSeconds - 0.1))).toEqual([]);
});

test("a blow starts the time again for who took it", () => {
  const boss = growEnemies(1).filter(({ kind }) => kind === "stoneCashew");
  const near = boss.map((enemy): Enemy => {
    const home = pointAhead(SUN, 0, 1.6);

    return { ...enemy, ...home, home, action: { kind: "chase", steps: 0 } };
  });
  const fight = gather(["ana", "bia"], new Horde(near));

  fall(fight, "ana");
  send(fight, "bia", SUN);

  const steps = Array.from({ length: stepsIn(ALTAR.vigilSeconds) }, () => ({
    kinds: fight.step().map(({ kind }) => kind),
    vigilSteps: fight.readSurroundings().hope.vigilSteps,
  }));
  const blow = steps.findIndex(({ kinds }) => kinds.includes("hurt"));

  expect(steps[blow - 1]?.vigilSteps).toBeGreaterThan(0);
  expect(steps[blow]?.vigilSteps).toBe(0);
});

test("each one comes back in their turn, who fell first before the others", () => {
  const fight = gather(["ana", "bia", "caio"]);

  fall(fight, "ana", { kind: "fallen", steps: stepsIn(2) });
  fall(fight, "bia", { kind: "fallen", steps: stepsIn(9) });
  send(fight, "caio", SUN);

  expect(whoRose(run(fight, ALTAR.vigilSeconds + 0.1))).toEqual(["bia"]);
  expect(whoRose(run(fight, ALTAR.vigilSeconds + 0.1))).toEqual(["ana"]);
});

test("the three rebirths are of everybody, and after them nobody comes back", () => {
  const fight = gather(["ana", "bia"]);

  send(fight, "bia", SUN);

  for (const health of [90, 80, 70]) {
    fall(fight, "ana");
    run(fight, ALTAR.vigilSeconds + 0.1);
    expect(playerOf(fight, "ana").health).toBe(health);
  }

  fall(fight, "ana");
  expect(whoRose(run(fight, ALTAR.vigilSeconds * 2))).toEqual([]);
  expect(fight.readSurroundings().hope.rebirthsLeft).toBe(0);
});

test("who falls for the first time in the third rebirth of the group comes back with 90", () => {
  const fight = gather(["ana", "bia"]);

  send(fight, "bia", SUN);

  for (const _ of [1, 2]) {
    fall(fight, "ana");
    run(fight, ALTAR.vigilSeconds + 0.1);
  }

  send(fight, "ana", SUN);
  fall(fight, "bia");
  run(fight, ALTAR.vigilSeconds + 0.1);

  expect(playerOf(fight, "bia").health).toBe(90);
  expect(playerOf(fight, "ana").rebirths).toBe(2);
});

test("when the last friend leaves, who is on the ground may stand again alone", () => {
  const fight = gather(["ana", "bia"]);

  fall(fight, "ana");
  fight.remove("bia");

  expect(whoRose(riseAlone(fight))).toEqual(["ana"]);
});
