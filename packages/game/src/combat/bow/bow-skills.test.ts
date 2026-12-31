import { describe, expect, test } from "bun:test";

import { Horde } from "../../enemies/horde";
import { Fight } from "../../fight";
import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { DUMMY_SPOTS } from "../../map/training-yard";
import type { MatchEvent } from "../../match-event";
import { type Command, STANDING, type Want } from "../../players/command";
import { FULL_HEALTH, placePlayer, type Player } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { HAUL } from "../../rebirth/haul";
import { stepsIn } from "../../time";
import { stand } from "../eclipse/test-mage";
import { SKY_SWORD } from "../skills";
import { ARROWS } from "./arrow-kinds";
import type { FlyingArrow } from "./arrows";
import { SHOTS, STEADY_SHOT, WALKING_SHOT } from "./bow-skills";

const HERE: GroundPoint = { x: 0, z: -38 };
const [STRAW] = DUMMY_SPOTS;

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** The archer in front of a dummy, looking at it from the north. */
function standBy(dummy: GroundPoint, meters: number, power = 0): Fight {
  const fight = new Fight();
  const archer = placePlayer(pointAhead(dummy, Math.PI, meters), { hero: "iceArcher" });

  fight.place("ana", { ...archer, power });

  return fight;
}

function archerOf(fight: Fight): Player {
  const player = fight.players.get("ana");

  if (player === undefined) {
    throw new Error("The archer left the fight.");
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
    const fight = new Fight(1, new Horde([stand(5)]));

    fight.place("ana", placePlayer(HERE, { hero: "iceArcher" }));

    const seconds = SHOTS.reduce((sum, shot) => sum + shot.seconds, 0) + 0.1;
    const events = Array.from({ length: stepsIn(seconds) }, () => {
      fight.wish("ana", { ...STANDING, wants: ["swing"] });

      return fight.step();
    }).flat();

    const light = Math.round(ARROWS.iceArrow.damage * STEADY_SHOT.damageShare);
    const strong = Math.round(ARROWS.strongIceArrow.damage * STEADY_SHOT.damageShare);

    expect(events.filter(isHit).map(({ strike, damage }) => [strike, damage])).toEqual([
      ["iceArrow", light],
      ["iceArrow", light],
      ["strongIceArrow", strong],
    ]);
    expect(archerOf(fight).power).toBe(light * 2 + strong);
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
        placePlayer(HERE, { hero: "iceArcher" }),
        { ...STANDING, target: pointAhead(HERE, heading, 5), wants: ["swing"] },
        [foe],
      );

    expect(shoot(0).heading).toBeCloseTo(0.1);
    expect(shoot(1).heading).toBeCloseTo(1);
  });
});

describe("who walks while shooting", () => {
  const EAST = { x: 1, z: 0 };

  /**
   * Every arrow of somebody who shoots for this long, at the moment when it leaves the bow. Nobody
   * is on the way, because who comes close is aimed at instead of the pointer.
   */
  function shootFor(seconds: number, walk: GroundPoint): { fight: Fight; arrows: FlyingArrow[] } {
    const fight = new Fight(1, new Horde([]));

    fight.place("ana", placePlayer(HERE, { hero: "iceArcher" }));

    const arrows = Array.from({ length: stepsIn(seconds) }, () => {
      const target = pointAhead(archerOf(fight), 0, 10); // the pointer goes along with them

      fight.wish("ana", { ...STANDING, walk, target, wants: ["swing"] });
      fight.step();

      return fight.called.arrows.filter(({ steps }) => steps === 1);
    }).flat();

    return { fight, arrows };
  }

  test("goes on walking, slower than in a run, and looks at the target", () => {
    const { fight } = shootFor(1, EAST);
    const { x, z, heading } = archerOf(fight);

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
    expect(arrows[0]?.kind).toBe("iceArrow");
    expect(arrows[0]?.damage).toBe(Math.round(ARROWS.iceArrow.damage * WALKING_SHOT.damageShare));
    expect(arrows.some(({ isSteady }) => isSteady)).toBe(false);
  });

  test("shoots straight and harder when they stop", () => {
    const { arrows } = shootFor(3, STANDING.walk);

    expect(arrows.every(({ isSteady }) => isSteady)).toBe(true);
    expect(arrows.every(({ heading }) => heading === 0)).toBe(true);
    expect(arrows[0]?.kind).toBe("iceArrow");
    expect(arrows[0]?.damage).toBe(Math.round(ARROWS.iceArrow.damage * STEADY_SHOT.damageShare));
  });

  test("still shoots at who is behind, without a pointer", () => {
    const foe = { id: "foe", radius: 0.4, ...pointAhead(HERE, Math.PI, 5) };
    const walk = { x: 0, z: 1 };
    const player = stepPlayer(
      placePlayer(HERE, { hero: "iceArcher" }),
      { ...STANDING, walk, wants: ["swing"] },
      [foe],
    );

    expect(Math.abs(turnBetween(player.heading, Math.PI))).toBeLessThan(0.01);
    expect(player.z).toBeGreaterThan(HERE.z);
  });
});

test("the arrow of the winter asks for the whole power and spends it", () => {
  const weak = standBy(STRAW, 5, SKY_SWORD.damageToFill - 1);

  expect(press(weak, "skySword", 1).filter(isHit)).toEqual([]);

  const strong = standBy(STRAW, 5, SKY_SWORD.damageToFill);

  expect(press(strong, "skySword", 1).filter(isHit)[0]?.damage).toBe(ARROWS.winterArrow.damage);
  expect(archerOf(strong).power).toBe(0);
});

test("who falls rises as the same hero", () => {
  const fight = standBy(STRAW, 5);

  fight.place("ana", { ...archerOf(fight), health: 0, action: { kind: "fallen", steps: 600 } });
  run(fight, HAUL.laysAt + 0.1);

  expect(archerOf(fight).hero).toBe("iceArcher");
  expect(archerOf(fight).health).toBe(FULL_HEALTH - 10);
});
