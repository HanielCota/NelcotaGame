import { describe, expect, test } from "bun:test";

import { ROSTERS } from "../enemies/bosses";
import { type Enemy, isInReach } from "../enemies/enemy";
import { Fight } from "../fight";
import { type GroundPoint, pointAhead } from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import type { MatchEvent } from "../match-event";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";
import type { Phase } from "../phase";
import { STANDING } from "../players/command";
import { placePlayer } from "../players/player";
import { stepsIn } from "../time";
import { isGuest } from "./guests";
import { altarOf, RITUAL } from "./ritual";

const DOWN = { health: 0, action: { kind: "fallen", steps: 0 } } as const;

/** The four trees are free, and everybody is on the sun. */
function gather(people: readonly string[], phase: Phase = 1): Fight {
  const fight = new Fight(phase);

  fight.progress.defeatedBosses = ROSTERS[phase].minis;
  fight.ritual.trees.now = fight.ritual.trees.now.map(({ boss }) => ({ boss, bark: 0 }));

  for (const id of people) {
    fight.place(id, placePlayer(altarOf(phase)));
  }

  return fight;
}

function send(fight: Fight, id: string, place: GroundPoint): void {
  fight.place(id, placePlayer(place));
}

function run(fight: Fight, seconds: number): MatchEvent[] {
  const events: MatchEvent[] = [];

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    events.push(...fight.step());
  }

  return events;
}

function isKingAway(fight: Fight): boolean {
  return fight.enemies.at(-1)?.action.kind === "gone";
}

function shareOf(fight: Fight): number {
  return fight.readSurroundings().rite.share;
}

/** The guests that a blade can reach. */
function guestsOf(fight: Fight): Enemy[] {
  return fight.enemies.filter(isGuest).filter(isInReach);
}

function firstGuestOf(fight: Fight): Enemy {
  const [guest] = guestsOf(fight);

  if (guest === undefined) {
    throw new Error("Nobody came to stop the ritual.");
  }

  return guest;
}

function clearGuests(fight: Fight): void {
  for (const guest of guestsOf(fight)) {
    Object.assign(guest, { health: 0, action: { kind: "gone", steps: 0 } });
  }
}

describe("the ritual", () => {
  test("does not start while one tree is still bound", () => {
    const fight = gather(["ana"]);

    fight.ritual.trees.now = [...fight.ritual.trees.now.slice(1), { boss: "queenNut", bark: 1 }];
    run(fight, 6);

    expect(shareOf(fight)).toBe(0);
    expect(isKingAway(fight)).toBe(true);
  });

  test("takes 5 seconds with the whole group, and then the last boss comes", () => {
    const fight = gather(["ana", "bia"]);

    run(fight, RITUAL.groupSeconds - 0.1);
    expect(shareOf(fight)).toBeLessThan(1);

    const events = run(fight, 0.2);

    expect(events.map(({ kind }) => kind)).toContain("sunFilled");
    expect(isKingAway(fight)).toBe(true);

    run(fight, RITUAL.wakingSeconds);
    expect(isKingAway(fight)).toBe(false);
  });

  test.each([
    ["far away", placePlayer(landOf(1).places.lagoon)],
    ["on the ground, even over the sun", { ...placePlayer(altarOf(1)), ...DOWN }],
  ])("takes 15 seconds with somebody %s", (_, bia) => {
    const fight = gather(["ana"]);

    fight.place("bia", bia);
    run(fight, RITUAL.partSeconds - 0.1);
    expect(shareOf(fight)).toBeLessThan(1);

    run(fight, 0.2);
    expect(shareOf(fight)).toBe(1);
  });

  test("goes faster when who was missing arrives", () => {
    const fight = gather(["ana"]);

    send(fight, "bia", landOf(1).places.lagoon);
    run(fight, RITUAL.partSeconds / 2);
    expect(shareOf(fight)).toBeCloseTo(0.5);

    send(fight, "bia", altarOf(1));
    run(fight, RITUAL.groupSeconds / 2 + 0.1);
    expect(shareOf(fight)).toBe(1);
  });

  test("starts again from nothing when everybody leaves the sun", () => {
    const fight = gather(["ana"]);

    run(fight, 3);
    send(fight, "ana", landOf(1).places.lagoon);
    run(fight, 0.1);

    expect(shareOf(fight)).toBe(0);
  });

  test("ends once the sun is full, wherever everybody goes", () => {
    const fight = gather(["ana"]);

    run(fight, RITUAL.groupSeconds + 0.1);
    send(fight, "ana", landOf(1).places.lagoon);
    run(fight, RITUAL.wakingSeconds);

    expect(shareOf(fight)).toBe(1);
    expect(isKingAway(fight)).toBe(false);
  });
});

describe("the cashews that try to stop it", () => {
  test("do not come in the first phase", () => {
    const fight = gather(["ana"]);

    run(fight, 4);

    expect(fight.enemies.filter(isGuest)).toEqual([]);
  });

  test.each([
    [["ana"], 2],
    [["ana", "bia"], 4],
    [["ana", "bia", "caio"], 6],
    [["ana", "bia", "caio", "davi"], 8],
  ])("are few for who is alone, and more for a group: %p", (people, most) => {
    const fight = gather(people, 2);

    expect(guestsOf(fight)).toHaveLength(0);
    run(fight, 4);

    expect(guestsOf(fight)).toHaveLength(most);
  });

  test("come again only in the place of who fell, and never after the ritual", () => {
    const fight = gather(["ana"], 2);

    send(fight, "bia", landOf(2).places.lagoon);
    run(fight, 3);

    clearGuests(fight);
    expect(guestsOf(fight)).toHaveLength(0);
    run(fight, 5);
    expect(guestsOf(fight)).toHaveLength(4);

    fight.remove("ana");
    clearGuests(fight);
    run(fight, 60);
    expect(guestsOf(fight)).toHaveLength(0);
  });

  test.each([2, 4, 5] as const)("fall on free ground in the phase %i", (phase) => {
    const guests = new Fight(phase).enemies.filter(isGuest);

    expect(guests).toHaveLength(8);
    expect(guests.filter(({ home }) => !hasFloor(home))).toEqual([]);
    expect(guests.filter(({ home }) => isInsideSolid(home, 0.6))).toEqual([]);
  });

  test("give no coins", () => {
    const fight = gather(["ana"], 2);

    run(fight, 4);

    const guest = firstGuestOf(fight);

    Object.assign(guest, { health: 1 });
    fight.place("ana", placePlayer(pointAhead(guest, 0, 1.2)));
    fight.wish("ana", { ...STANDING, target: guest, wants: ["swing"] });

    const defeats = run(fight, 0.6).filter((event) => event.kind === "defeated");

    expect(defeats.map(({ coins }) => coins)).toEqual([0]);
    expect(fight.players.get("ana")?.purse).toBe(0);
  });
});
