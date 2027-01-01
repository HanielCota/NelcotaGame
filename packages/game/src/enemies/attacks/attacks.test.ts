import { describe, expect, test } from "bun:test";

import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { PLACES } from "../../map/places";
import { hasFloor } from "../../movement/floor";
import { isInsideSolid } from "../../movement/solids";
import { SPRINT_METERS_PER_SECOND } from "../../players/step-player";
import { stepsIn } from "../../time";
import { BOSSES } from "../bosses";
import { type Enemy, hangEnemy } from "../enemy";
import { type EnemyDeed, Horde } from "../horde";
import { type BossKind, ENEMIES } from "../traits";
import type { Zone } from "./attack";
import { type AttackKind, ATTACKS, fillOf, isWithin, poseIn } from "./attacks";
import { isInShape, type Shape } from "./shape";

/** Open ground, with nothing to bump into. */
const FIELD: GroundPoint = PLACES.stoneCircle;
const ID = "boss";

const ALL = BOSSES.flatMap((kind) =>
  ENEMIES[kind].attacks.map((attack): [BossKind, AttackKind] => [kind, attack]),
);

/** The one of the wall fights in parts, so its attacks have a test of their own. */
const WALKERS = BOSSES.filter((kind) => !ENEMIES[kind].isRooted);

/** Eyes take this long to understand a mark. */
const REACTION_SECONDS = 0.3;

function boss(kind: BossKind, more: Partial<Enemy> = {}): Horde {
  const enemy = hangEnemy({
    id: ID,
    kind,
    phase: 1,
    perch: { ...FIELD, height: 0 },
    home: FIELD,
    heading: 0,
  });

  return new Horde([{ ...enemy, action: { kind: "chase", steps: 0 }, ...more }]);
}

function only(horde: Horde): Enemy {
  const enemy = horde.find(ID);

  if (enemy === undefined) {
    throw new Error("The boss is not there.");
  }

  return enemy;
}

/** Steps until the attack is over, and tells what happened. */
function perform(kind: BossKind, attack: AttackKind, prey: GroundPoint) {
  const horde = boss(kind, {
    action: { kind: "windup", steps: 0, attack, from: FIELD, target: prey, left: 0 },
  });
  const { windupSeconds, seconds } = ATTACKS[attack];
  const deeds: EnemyDeed[] = [];
  const poses: Enemy[] = [];

  for (let step = 0; step < stepsIn(windupSeconds + seconds) + 2; step += 1) {
    deeds.push(...horde.step([]));
    poses.push(only(horde));
  }

  return { horde, deeds, poses };
}

/** What kind of picture an attack makes: its marks, and if something flies to them. */
function pictureOf(attack: AttackKind): string {
  const zones = ATTACKS[attack].zones({ from: FIELD, target: pointAhead(FIELD, 0, 5) });
  const shapes = zones.map(({ shape }) => describeShape(shape));

  const flying = zones.some(({ isThrown }) => isThrown === true) ? "thrown " : "";

  return `${flying}${[...new Set(shapes)].toSorted().join("+")}x${zones.length}`;
}

function describeShape(shape: Shape): string {
  if (shape.kind === "lane") {
    return "lane";
  }

  const isWhole = shape.halfAngle >= Math.PI;

  return isWhole ? `${shape.inner > 0 ? "ring" : "circle"}` : "slice";
}

test.each(BOSSES)("the %s has at least five attacks, and each one draws something else", (kind) => {
  const { attacks } = ENEMIES[kind];

  expect(attacks.length).toBeGreaterThanOrEqual(5);
  expect(new Set(attacks.map(pictureOf)).size).toBe(attacks.length);
});

test.each(BOSSES)("the %s always has two attacks to choose from, wherever somebody is", (kind) => {
  const gaps = Array.from({ length: 33 }, (_, index) => index * 0.25);
  const lonely = gaps.filter(
    (gap) => ENEMIES[kind].attacks.filter((attack) => isWithin(attack, gap)).length < 2,
  );

  expect(lonely).toEqual([]);
});

/** The attacks of a boss in a long fight, in order. Each one of a row counts once. */
function attacksOf(kind: BossKind, seconds: number): AttackKind[] {
  const horde = boss(kind);

  return Array.from({ length: stepsIn(seconds) }, (_, step) => {
    const { attacksDone } = only(horde);

    // Somebody who goes away and comes back, always on the side of the middle of the field, so the
    // boss never walks out of the open ground.
    const from = only(horde);

    horde.step([pointAhead(from, headingTo(from, FIELD), 4 + 3.6 * Math.sin(step / 210))]);

    const { action, attacksDone: now } = only(horde);
    const isNew =
      action.kind === "windup" &&
      now > attacksDone &&
      action.left === ATTACKS[action.attack].repeats - 1;

    return isNew ? [action.attack] : [];
  }).flat();
}

test.each(WALKERS)("the %s never repeats an attack, and shows all of them in a fight", (kind) => {
  const seen = attacksOf(kind, 120);

  expect(seen.filter((attack, index) => attack === seen[index - 1])).toEqual([]);
  expect(new Set(seen)).toEqual(new Set(ENEMIES[kind].attacks));
});

/** If who stands there when the mark appears has no way to leave it in time. */
function isTrapped(place: GroundPoint, zones: readonly Zone[], warning: number): boolean {
  const [first] = zones
    .filter(({ shape }) => isInShape(shape, place))
    .toSorted((one, other) => one.landsAt - other.landsAt);

  if (first === undefined) {
    return false;
  }

  const seconds = Math.min(first.warns, warning + first.landsAt) - REACTION_SECONDS;
  const together = zones.filter(({ landsAt }) => Math.abs(landsAt - first.landsAt) < 0.05);
  const exits = Array.from({ length: 24 }, (_, turn) =>
    pointAhead(place, (turn / 24) * Math.PI * 2, seconds * SPRINT_METERS_PER_SECOND),
  );

  return exits.every((exit) => together.some(({ shape }) => isInShape(shape, exit)));
}

/** The biggest distance that a body went in one step. */
function longestStep(poses: readonly Enemy[]): number {
  return Math.max(
    ...poses.map((pose, index) => metersBetween(pose, poses[Math.max(index - 1, 0)] ?? pose)),
  );
}

describe.each(ALL)("the %s in the %s", (kind, attack) => {
  const prey = pointAhead(FIELD, 0, 5);
  const { windupSeconds, seconds, zones } = ATTACKS[attack];
  const all = zones({ from: FIELD, target: prey });

  test("lands every blow once, when its mark is full", () => {
    const { deeds } = perform(kind, attack, prey);

    expect(deeds.filter((deed) => deed.kind === "blast")).toHaveLength(all.length);
    expect(all.filter((zone) => fillOf(zone, zone.landsAt, windupSeconds) !== 1)).toEqual([]);
    expect(Math.max(...all.map(({ landsAt }) => landsAt))).toBeLessThanOrEqual(seconds);
  });

  test("warns for long enough to read each mark", () => {
    const warnings = all.map(({ landsAt, warns }) => Math.min(warns, windupSeconds + landsAt));

    expect(Math.min(...warnings)).toBeGreaterThanOrEqual(0.6);
  });

  test("leaves a way out for who runs from any place of it", () => {
    const places = Array.from({ length: 12 * 8 }, (_, index) =>
      pointAhead(FIELD, (index % 12) * (Math.PI / 6), 1 + Math.floor(index / 12)),
    );
    const caught = places.filter((place) => isTrapped(place, all, windupSeconds));

    expect(caught).toEqual([]);
  });

  test("moves the body without a jump, and leaves it on the ground", () => {
    const { poses } = perform(kind, attack, prey);

    expect(longestStep(poses)).toBeLessThan(0.6);
    expect(poses.at(-1)?.height).toBe(0);
  });
});

/** If a boss that walks is over something that it cannot stand on. */
function isLost({ action, x, z, radius }: Enemy): boolean {
  const isWalking = action.kind === "chase" || action.kind === "rest";

  return isWalking && (!hasFloor({ x, z }) || isInsideSolid({ x, z }, radius * 0.65));
}

test.each(BOSSES)("no attack of the %s leaves it inside the ancient tree", (kind) => {
  const horde = boss(kind);
  const prey = pointAhead(FIELD, Math.PI, 9);
  const places = Array.from({ length: stepsIn(60) }, () => {
    horde.step([prey]);

    return only(horde);
  });

  expect(places.filter(isLost)).toEqual([]);
});

function middleToBorder(shape: Shape): number {
  return shape.kind === "arc" ? shape.radius : shape.halfWidth;
}

test("the quake jumps three times, each one higher and over more ground", () => {
  const aim = { from: FIELD, target: FIELD };
  const zones = ATTACKS.quake.zones(aim);
  const sizes = zones.map(({ shape }) => middleToBorder(shape));
  const heights = [0.2, 0.825, 1.675].map((seconds) => poseIn("quake", aim, seconds).height);

  expect(zones).toHaveLength(3);
  expect(sizes).toEqual(sizes.toSorted((one, other) => one - other));
  expect(heights).toEqual(heights.toSorted((one, other) => one - other));
  expect(Math.min(...heights)).toBeGreaterThan(1);
});

test("the slide comes back to where it started", () => {
  const aim = { from: FIELD, target: pointAhead(FIELD, 1, 8) };
  const { seconds } = ATTACKS.mudSlide;

  expect(metersBetween(poseIn("mudSlide", aim, 0.8), aim.target)).toBeCloseTo(0);
  expect(metersBetween(poseIn("mudSlide", aim, seconds), FIELD)).toBeCloseTo(0);
});

function metersOf(shape: Shape): number {
  return shape.kind === "lane" ? shape.meters : 0;
}

test.each([
  ["boulder", 1],
  ["royalRush", 1],
  ["tripleDash", 1],
  ["cracks", 3],
  ["mudSlide", 2],
] as const)("each piece of the %s knows its whole way, and it has %i", (attack, ways) => {
  const zones = ATTACKS[attack].zones({ from: FIELD, target: pointAhead(FIELD, 0, 8) });
  const runs = new Set(zones.map(({ run }) => run));

  expect(runs.has(null)).toBe(false);
  expect(runs.size).toBe(ways);

  for (const run of runs) {
    const pieces = zones.filter((zone) => zone.run === run);
    const meters = pieces.reduce((sum, { shape }) => sum + metersOf(shape), 0);

    expect(run?.way.meters).toBeCloseTo(meters);
    expect(Number(run?.startsAt) + Number(run?.seconds)).toBeCloseTo(
      Math.max(...pieces.map(({ landsAt }) => landsAt)),
    );
  }
});
