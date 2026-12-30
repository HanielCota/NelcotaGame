import { describe, expect, test } from "bun:test";

import { Fight } from "../../fight";
import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { DUMMY_SPOTS } from "../../map/training-yard";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING, type Want } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import { FULL_HEALTH, placePlayer, type Player } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { type AimedSkill, reachOfSkill } from "../aiming/skill-reach";
import { SKY_SWORD } from "../skills";
import { RAINS } from "./arrow-rain";
import { type ArrowKind, ARROWS, type FlyingArrow } from "./arrows";
import { LEAP_SHOT, QUICK_SHOTS, SHOTS, STEADY_SHOT, WALKING_SHOT } from "./bow-skills";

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

    const light = Math.round(ARROWS.arrow.damage * STEADY_SHOT.damageShare);
    const strong = Math.round(ARROWS.strongArrow.damage * STEADY_SHOT.damageShare);

    expect(events.filter(isHit).map(({ strike, damage }) => [strike, damage])).toEqual([
      ["arrow", light],
      ["arrow", light],
      ["strongArrow", strong],
    ]);
    expect(hunterOf(fight).power).toBe(light * 2 + strong);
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

describe.each<[HeroKind, ArrowKind]>([
  ["hunter", "arrow"],
  ["iceArcher", "iceArrow"],
])("the %s who walks while shooting", (hero, first) => {
  const EAST = { x: 1, z: 0 };

  /** Every arrow of somebody who shoots for this long, at the moment when it leaves the bow. */
  function shootFor(seconds: number, walk: GroundPoint): { fight: Fight; arrows: FlyingArrow[] } {
    const fight = new Fight();

    fight.place("ana", placePlayer(HERE, hero));

    const arrows = Array.from({ length: stepsIn(seconds) }, () => {
      const target = pointAhead(hunterOf(fight), 0, 10); // the pointer goes along with them

      fight.wish("ana", { ...STANDING, walk, target, wants: ["swing"] });
      fight.step();

      return fight.arrows.filter(({ steps }) => steps === 1);
    }).flat();

    return { fight, arrows };
  }

  test("goes on walking, slower than in a run, and looks at the target", () => {
    const { fight } = shootFor(1, EAST);
    const { x, z, heading } = hunterOf(fight);

    expect(x - HERE.x).toBeGreaterThan(WALKING_SHOT.metersPerSecond * 0.8);
    expect(x - HERE.x).toBeLessThan(WALKING_SHOT.metersPerSecond * 1.05);
    expect(z).toBeCloseTo(HERE.z);
    expect(Math.abs(heading)).toBeLessThan(0.05);
  });

  test("shoots weaker arrows that leave their way a little, and never too much", () => {
    const { arrows } = shootFor(8, EAST);
    const away = arrows.map(({ heading }) => Math.abs(heading));

    expect(arrows.length).toBeGreaterThan(12);
    expect(Math.max(...away)).toBeGreaterThan(WALKING_SHOT.spread * 0.4);
    expect(Math.max(...away)).toBeLessThanOrEqual(WALKING_SHOT.spread);
    expect(arrows[0]?.kind).toBe(first);
    expect(arrows[0]?.damage).toBe(Math.round(ARROWS[first].damage * WALKING_SHOT.damageShare));
    expect(arrows.some(({ isSteady }) => isSteady)).toBe(false);
  });

  test("shoots straight and harder when they stop", () => {
    const { arrows } = shootFor(3, STANDING.walk);

    expect(arrows.every(({ isSteady }) => isSteady)).toBe(true);
    expect(arrows.every(({ heading }) => heading === 0)).toBe(true);
    expect(arrows[0]?.kind).toBe(first);
    expect(arrows[0]?.damage).toBe(Math.round(ARROWS[first].damage * STEADY_SHOT.damageShare));
  });

  test("still shoots at who is behind, without a pointer", () => {
    const foe = { id: "foe", radius: 0.4, ...pointAhead(HERE, Math.PI, 5) };
    const walk = { x: 0, z: 1 };
    const player = stepPlayer(placePlayer(HERE, hero), { ...STANDING, walk, wants: ["swing"] }, [
      foe,
    ]);

    expect(Math.abs(turnBetween(player.heading, Math.PI))).toBeLessThan(0.01);
    expect(player.z).toBeGreaterThan(HERE.z);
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
  expect(onStraw.every(({ damage }) => damage === RAINS.arrowRain.damage)).toBe(true);
  expect(fight.arrowRains).toEqual([]);
});

test("the arrow of the sun asks for the whole power and spends it", () => {
  const weak = standBy(STRAW, 5, SKY_SWORD.damageToFill - 1);

  expect(press(weak, "skySword", 1).filter(isHit)).toEqual([]);

  const strong = standBy(STRAW, 5, SKY_SWORD.damageToFill);

  expect(press(strong, "skySword", 1).filter(isHit)[0]?.damage).toBe(ARROWS.sunArrow.damage);
  expect(hunterOf(strong).power).toBe(0);
});

describe("the quick shots", () => {
  /** Shoots all the time, and tells how many arrows arrived. */
  function shoot(fight: Fight, seconds: number): number {
    return Array.from({ length: stepsIn(seconds) }, () => {
      fight.wish("ana", { ...STANDING, wants: ["swing"] });

      return fight.step();
    })
      .flat()
      .filter(isHit).length;
  }

  test("shoot more arrows in the same time, for some seconds", () => {
    const { lasts, rate, shootsAt } = QUICK_SHOTS;
    const usual = shoot(standBy(STRAW, 5), lasts);
    const fight = standBy(STRAW, 5);

    press(fight, "parry", shootsAt);

    const quick = shoot(fight, lasts - shootsAt);

    expect(quick / usual).toBeGreaterThan(rate - 0.3);
    expect(quick / usual).toBeLessThan(rate + 0.1);
    expect(hunterOf(fight).quickSteps).toBe(0);

    run(fight, 1);

    expect(shoot(fight, lasts)).toBe(usual);
  });

  test("go on when a roll cuts the gesture, and ask for a wait", () => {
    const fight = standBy(STRAW, 5);

    press(fight, "parry", 0.05);
    press(fight, "dodge", 0.05);

    expect(hunterOf(fight).action.kind).toBe("dodge");
    expect(hunterOf(fight).quickSteps).toBe(stepsIn(QUICK_SHOTS.lasts - 0.1));

    press(fight, "parry", 1);

    expect(hunterOf(fight).quickSteps).toBe(stepsIn(QUICK_SHOTS.lasts - 1.1));
    expect(hunterOf(fight).waits.parry).toBeGreaterThan(0);
  });

  test("do not hold any blow", () => {
    const fight = standBy(STRIKER, 1.6);
    const events = Array.from({ length: stepsIn(8) }, () =>
      press(fight, "parry", STEP_SECONDS),
    ).flat();

    expect(events.some(({ kind }) => kind === "hurt")).toBe(true);
    expect(events.some(({ kind }) => kind === "deflected")).toBe(false);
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
