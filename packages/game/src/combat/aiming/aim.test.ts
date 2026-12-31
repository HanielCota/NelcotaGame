import { describe, expect, test } from "bun:test";

import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { type Command, STANDING } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import { placePlayer, type Player } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { stepsIn } from "../../time";
import { SHOTS } from "../bow/bow-skills";
import type { Foe } from "../foe";
import { KATANA_FORM } from "../leaves/leaf-form";
import { SWINGS } from "../skills";
import { landStrike } from "../strikes";
import { aimDash, aimPlace, aimShot, aimSkill, aimSwing } from "./aim";
import { canAttackReach, foeOfAttack } from "./attack";

const HERE: GroundPoint = { x: 0, z: -38 };

function foeAt(meters: number): Foe {
  return { id: "foe", radius: 0.4, ...pointAhead(HERE, 0, meters) };
}

/** Swings once at the foe, and tells if the blade got there. */
function swingHits(foe: Foe): boolean {
  const command = { ...STANDING, target: foe };
  let player = stepPlayer(placePlayer(HERE), { ...command, wants: ["swing"] }, [foe]);
  let hits = 0;

  for (let step = 0; step < stepsIn(SWINGS[0].seconds); step += 1) {
    hits += landStrike(player, [foe], 0)?.hits.length ?? 0;
    player = stepPlayer(player, command, [foe]);
  }

  return hits > 0;
}

test.each([0.9, 2, 3, 3.7, 3.9, 5, 9])(
  "says that a swing reaches a foe %d m away only when it really does",
  (meters) => {
    const foe = foeAt(meters);

    expect(canAttackReach(placePlayer(HERE), foe)).toBe(swingHits(foe));
  },
);

test("a swing reaches who is near and not who is far", () => {
  expect(canAttackReach(placePlayer(HERE), foeAt(2))).toBe(true);
  expect(canAttackReach(placePlayer(HERE), foeAt(9))).toBe(false);
});

describe("who is pointed at comes before who is closer", () => {
  const pointed: Foe = { id: "pointed", radius: 0.4, ...pointAhead(HERE, 0, 3) };

  test("for a swing", () => {
    const closer: Foe = { id: "closer", radius: 0.4, ...pointAhead(HERE, 1, 1.5) };
    const command = { ...STANDING, target: pointed };

    expect(aimSwing(placePlayer(HERE), command, [closer, pointed]).heading).toBeCloseTo(0);
  });

  test("for a shot that would pass beside the closer one", () => {
    const far: Foe = { ...pointed, ...pointAhead(HERE, 0, 10) };
    const closer: Foe = { id: "closer", radius: 0.4, ...pointAhead(HERE, 0.13, 8) };
    const command = { ...STANDING, target: far };

    expect(aimShot(placePlayer(HERE), command, [closer, far])).toBeCloseTo(0);
  });

  test("but not when the attack does not get there", () => {
    const far: Foe = { ...pointed, ...pointAhead(HERE, 0, 6) };
    const closer: Foe = { id: "closer", radius: 0.4, ...pointAhead(HERE, 0.5, 1.5) };
    const command = { ...STANDING, target: far };

    expect(aimSwing(placePlayer(HERE), command, [closer, far]).heading).toBeCloseTo(0.5);
  });
});

describe("who walks away from a foe and points with nothing", () => {
  const behind: Foe = { id: "behind", radius: 0.4, ...pointAhead(HERE, Math.PI, 5) };
  const ahead: Foe = { id: "ahead", radius: 0.4, ...pointAhead(HERE, 0, 7) };
  const leaving: Command = { ...STANDING, walk: { x: 0, z: 1 } };

  test("sends the skills to the foe", () => {
    expect(Math.abs(aimSkill(placePlayer(HERE), leaving, [behind]))).toBeCloseTo(Math.PI);

    const place = aimPlace(placePlayer(HERE), leaving, [behind], 10);

    expect(Math.hypot(place.x - behind.x, place.z - behind.z)).toBeCloseTo(0);
  });

  test("still chooses first who is on the way", () => {
    expect(aimSkill(placePlayer(HERE), leaving, [behind, ahead])).toBeCloseTo(0);
  });

  test("dashes to where they walk, and not back to the foe", () => {
    expect(aimDash(placePlayer(HERE), leaving, [behind])).toBeCloseTo(0);
    expect(aimDash(placePlayer(HERE), leaving, [behind, ahead])).toBeCloseTo(
      headingTo(HERE, ahead),
    );
  });
});

function foeOn(id: string, heading: number, meters: number): Foe {
  return { id, radius: 0.4, ...pointAhead(HERE, heading, meters) };
}

function heroOf(hero: HeroKind): Player {
  return placePlayer(HERE, { hero });
}

test("Caetano only locks onto a distant target after switching from the katana", () => {
  const katana = heroOf("leafSwordsman");
  const petals: Player = { ...katana, form: { ...KATANA_FORM, stage: "leaves" } };
  const foe = foeAt(7);
  const command = { ...STANDING, target: foe };

  expect(canAttackReach(katana, foe)).toBe(false);
  expect(foeOfAttack(katana, command, [foe])).toBeNull();
  expect(canAttackReach(petals, foe)).toBe(true);
  expect(foeOfAttack(petals, command, [foe])).toBe(foe);
});

describe("a pointer that is almost on somebody", () => {
  test.each(["swordswoman", "iceArcher"] as const)("is enough for the attack of the %s", (hero) => {
    const wanted = foeOn("wanted", 0.6, 3);
    const closer = foeOn("closer", 0, 1.8);
    const beside = pointAhead(wanted, 0.6 + Math.PI / 2, 1.5);
    const command: Command = { ...STANDING, target: beside };

    expect(foeOfAttack(heroOf(hero), command, [closer, wanted])?.id).toBe("wanted");
  });

  test("still shoots at the ground when nobody is close to it", () => {
    const foe = foeOn("foe", 0.6, 6);
    const target = pointAhead(HERE, 0, 6);

    expect(foeOfAttack(heroOf("iceArcher"), { ...STANDING, target }, [foe])).toBeNull();
    expect(aimShot(placePlayer(HERE), { ...STANDING, target }, [foe])).toBeCloseTo(0);
  });
});

describe("a pointer that is far from everybody", () => {
  const target = pointAhead(HERE, 0, 10);

  test("sends the swing to who is in its direction, and not to who is a little closer", () => {
    const ahead = foeOn("ahead", 0.05, 2.6);
    const aside = foeOn("aside", 1, 1.8);

    expect(
      aimSwing(placePlayer(HERE), { ...STANDING, target }, [aside, ahead]).heading,
    ).toBeCloseTo(0.05);
  });

  test("sends the shot to who is in its line, and not to who is closer beside it", () => {
    const ahead = foeOn("ahead", 0.01, 7);
    const aside = foeOn("aside", 0.13, 5);

    expect(aimShot(placePlayer(HERE), { ...STANDING, target }, [aside, ahead])).toBeCloseTo(0.01);
  });

  test("still defends from who is much closer", () => {
    const ahead = foeOn("ahead", 0.05, 3.6);
    const aside = foeOn("aside", 0.6, 1);

    expect(
      aimSwing(placePlayer(HERE), { ...STANDING, target }, [ahead, aside]).heading,
    ).toBeCloseTo(0.6);
  });
});

describe("who an attack goes to", () => {
  test("is who the swing turns to, or nobody", () => {
    const player = heroOf("swordswoman");
    const near = foeOn("near", 0.4, 2);
    const command: Command = { ...STANDING, target: pointAhead(HERE, 0, 8) };

    expect(foeOfAttack(player, command, [near])?.id).toBe("near");
    expect(foeOfAttack(player, command, [foeOn("far", 0.4, 8)])).toBeNull();
    expect(foeOfAttack(player, command, [])).toBeNull();
  });

  test("is only who the aim is locked on, and only when the attack gets there", () => {
    const player = heroOf("swordswoman");
    const near = foeOn("near", 0, 1.5);
    const command: Command = { ...STANDING, lockedOn: "locked" };

    expect(foeOfAttack(player, command, [near, foeOn("locked", 1, 3)])?.id).toBe("locked");
    expect(foeOfAttack(player, command, [near, foeOn("locked", 1, 9)])).toBeNull();
  });
});

test("who shoots standing still follows a foe that walks, until the arrow leaves", () => {
  const command: Command = { ...STANDING, target: pointAhead(HERE, 0, 6), wants: ["swing"] };
  const before = foeOn("foe", 0, 6);
  const after = { ...before, x: before.x + 0.8 };
  const drawn = stepPlayer(heroOf("iceArcher"), command, [before]);
  const followed = stepPlayer(drawn, { ...command, wants: [] }, [after]);

  expect(drawn.heading).toBeCloseTo(0);
  expect(followed.heading).toBeCloseTo(headingTo(HERE, after));
  expect(followed.speed).toBe(0);

  let shot = followed;

  for (let step = 0; step < stepsIn(SHOTS[0].releasesAt); step += 1) {
    shot = stepPlayer(shot, { ...command, wants: [] }, [after]);
  }

  // The arrow is already gone, and the body rests as it was.
  expect(stepPlayer(shot, { ...command, wants: [] }, [before]).heading).toBeCloseTo(shot.heading);
});
