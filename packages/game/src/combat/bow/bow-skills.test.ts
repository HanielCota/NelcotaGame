import { describe, expect, test } from "bun:test";

import { Fight } from "../../fight";
import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { DUMMY_SPOTS } from "../../map/training-yard";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING, type Want } from "../../players/command";
import { FULL_HEALTH, placePlayer, type Player } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { stepsIn } from "../../time";
import { DUMMY_STRIKE } from "../../training/dummies";
import { type AimedSkill, reachOfSkill } from "../aiming/skill-reach";
import { SKY_SWORD } from "../skills";
import { RAIN } from "./arrow-rain";
import { ARROWS } from "./arrows";
import { BLOCK, LEAP_SHOT, SHOTS } from "./bow-skills";

const HERE: GroundPoint = { x: 0, z: -38 };
const [STRAW, , STRIKER] = DUMMY_SPOTS;

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** A hunter in front of a dummy, looking at it from the north. */
function standBy(dummy: GroundPoint, meters: number, power = 0): Fight {
  const fight = new Fight();
  const hunter = placePlayer(pointAhead(dummy, Math.PI, meters), "hunter");

  fight.place("ana", { ...hunter, power });

  return fight;
}

function hunterOf(fight: Fight): Player {
  const player = fight.players.get("ana");

  if (player === undefined) {
    throw new Error("The hunter left the fight.");
  }

  return player;
}

function run(fight: Fight, seconds: number): MatchEvent[] {
  return Array.from({ length: stepsIn(seconds) }, () => fight.step()).flat();
}

function press(
  fight: Fight,
  want: Want,
  seconds: number,
  more: Partial<Command> = {},
): MatchEvent[] {
  fight.wish("ana", { ...STANDING, ...more, wants: [want] });

  return run(fight, seconds);
}

function isHit(event: MatchEvent): event is EventOf<"hit"> {
  return event.kind === "hit";
}

describe("the shots", () => {
  test("follow each other while the button is held, and the last one is the strongest", () => {
    const fight = standBy(STRAW, 5);
    const seconds = SHOTS.reduce((sum, shot) => sum + shot.seconds, 0) + 0.1;
    const events = Array.from({ length: stepsIn(seconds) }, () => {
      fight.wish("ana", { ...STANDING, wants: ["swing"] });

      return fight.step();
    }).flat();

    expect(events.filter(isHit).map(({ strike, damage }) => [strike, damage])).toEqual([
      ["arrow", ARROWS.arrow.damage],
      ["arrow", ARROWS.arrow.damage],
      ["strongArrow", ARROWS.strongArrow.damage],
    ]);
    expect(hunterOf(fight).power).toBe(ARROWS.arrow.damage * 2 + ARROWS.strongArrow.damage);
  });

  test("an arrow that left the bow arrives even if the shot is cut", () => {
    const fight = standBy(STRAW, 5);

    press(fight, "swing", SHOTS[0].releasesAt + 0.02);

    expect(press(fight, "dodge", 0.5).filter(isHit)).toHaveLength(1);
  });

  test("a shot that is cut before its arrow leaves shoots nothing", () => {
    const fight = standBy(STRAW, 5);

    press(fight, "swing", SHOTS[0].releasesAt - 0.05);

    expect(press(fight, "dodge", 0.8).filter(isHit)).toEqual([]);
  });

  test("turn to who is near the pointer, and obey it when nobody is", () => {
    const foe = { id: "foe", radius: 0.4, ...pointAhead(HERE, 0.1, 6) };
    const shoot = (heading: number): Player =>
      stepPlayer(
        placePlayer(HERE, "hunter"),
        { ...STANDING, target: pointAhead(HERE, heading, 5), wants: ["swing"] },
        [foe],
      );

    expect(shoot(0).heading).toBeCloseTo(0.1);
    expect(shoot(1).heading).toBeCloseTo(1);
  });
});

test("the leap goes away from the foe, and its arrow goes to them", () => {
  const fight = new Fight();
  const before = placePlayer(HERE, "hunter");

  fight.place("ana", before);

  const events = press(fight, "dash", LEAP_SHOT.seconds + 0.2, { target: pointAhead(HERE, 0, 3) });
  const after = hunterOf(fight);
  const moved = Math.hypot(after.x - before.x, after.z - before.z);

  expect(moved).toBeCloseTo(LEAP_SHOT.meters, 1);
  expect(Math.abs(turnBetween(headingTo(before, after), Math.PI))).toBeLessThan(0.01);
  expect(after.heading).toBeCloseTo(0);
  expect(after.waits.dash).toBeGreaterThan(0);
  expect(events.map(({ kind }) => kind)).toEqual(["started"]);

  const close = standBy(STRAW, 1.5);

  expect(press(close, "dash", 1).filter(isHit)[0]?.strike).toBe("leapArrow");
});

test("the rain falls on the place that was pointed, after the arrows go up", () => {
  const fight = standBy(STRAW, 6);
  const hits = press(fight, "whirlwind", 4, { target: STRAW }).filter(isHit);
  const onStraw = hits.filter(({ foe }) => foe === hits[0]?.foe);

  expect(onStraw).toHaveLength(6);
  expect(onStraw.every(({ damage }) => damage === RAIN.damage)).toBe(true);
  expect(fight.arrowRains).toEqual([]);
});

test("the arrow of the sun asks for the whole power and spends it", () => {
  const weak = standBy(STRAW, 5, SKY_SWORD.damageToFill - 1);

  expect(press(weak, "skySword", 1).filter(isHit)).toEqual([]);

  const strong = standBy(STRAW, 5, SKY_SWORD.damageToFill);

  expect(press(strong, "skySword", 1).filter(isHit)[0]?.damage).toBe(ARROWS.sunArrow.damage);
  expect(hunterOf(strong).power).toBe(0);
});

describe("the guard with the bow", () => {
  /** Waits for the blow of the dummy with the guard raised this long before it, and tells what came of it. */
  function guard(early: number): { fight: Fight; events: MatchEvent[] } {
    const fight = standBy(STRIKER, 1.6);
    const probe = standBy(STRIKER, 1.6);
    let steps = 0;

    while (!probe.step().some(({ kind }) => kind === "hurt")) {
      steps += 1;
    }

    for (let step = 0; step < steps - stepsIn(early); step += 1) {
      fight.step();
    }

    const events = press(fight, "parry", early + 0.8);
    const giver = events.find(({ kind }) => kind === "deflected");

    // The push also takes the dummies beside the one that gave the blow.
    return {
      fight,
      events: events.filter(
        (event) => !isHit(event) || (giver?.kind === "deflected" && event.foe === giver.foe),
      ),
    };
  }

  test("holds the blow and gives it back to who gave it", () => {
    const { fight, events } = guard(BLOCK.windowSeconds - 0.05);

    expect(events.some(({ kind }) => kind === "deflected")).toBe(true);
    expect(events.filter(isHit).map(({ strike, damage }) => [strike, damage])).toEqual([
      ["shove", BLOCK.damage + DUMMY_STRIKE.damage * BLOCK.returnedShare],
    ]);
    expect(hunterOf(fight).health).toBe(FULL_HEALTH);
  });

  test("gives back more when it is raised at the last moment", () => {
    const { events } = guard(BLOCK.perfectSeconds - 0.05);

    expect(events.filter(isHit).map(({ damage }) => damage)).toEqual([
      BLOCK.perfectDamage + DUMMY_STRIKE.damage * BLOCK.perfectReturnedShare,
    ]);
  });

  test("leaves the body open when it is raised too early", () => {
    const { fight, events } = guard(BLOCK.windowSeconds + 0.05);

    expect(events.some(({ kind }) => kind === "deflected")).toBe(false);
    expect(hunterOf(fight).health).toBe(FULL_HEALTH - DUMMY_STRIKE.damage);
  });
});

test("who falls rises as the same hero", () => {
  const fight = standBy(STRAW, 5);

  fight.place("ana", { ...hunterOf(fight), health: 0, action: { kind: "fallen", steps: 600 } });
  press(fight, "rise", 0.1);

  expect(hunterOf(fight).hero).toBe("hunter");
  expect(hunterOf(fight).health).toBe(FULL_HEALTH);
});

test.each<[AimedSkill, number]>([
  ["dash", 0],
  ["whirlwind", 0],
  ["skySword", SKY_SWORD.damageToFill],
])("what the page shows before the skill %s is who it hits", (skill, power) => {
  const fight = standBy(STRAW, 6, power);
  const command = { ...STANDING, target: { x: STRAW.x, z: STRAW.z } };
  const { foes, isReady } = reachOfSkill(hunterOf(fight), skill, command, fight.dummies);
  const hit = new Set(
    press(fight, skill, 3.5, command)
      .filter(isHit)
      .map(({ foe }) => foe),
  );

  expect(isReady).toBe(true);
  expect(hit.size).toBeGreaterThan(0);
  expect([...hit].toSorted()).toEqual([...foes].toSorted());
});
