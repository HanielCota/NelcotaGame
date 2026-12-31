import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import { wayToWall } from "../../aiming/straight-way";
import type { Foe } from "../../foe";
import type { Strike } from "../../strikes";
import { burstAt } from "./burst";

/** A sheet that waits on the ground, on a wall or on somebody. */
export const PAPER_BOMB = {
  lasts: 30,
  /** Of each person. One more takes the place of the oldest one. */
  most: 20,
  damage: 25,
  reach: 1.8,
  /** Another explosion of his this close lights it too. */
  chainMeters: 2.6,
  chainAfter: 0.08,
} as const;

const LAST_STEP = stepsIn(PAPER_BOMB.lasts);
/** What stops this much before the place where he points stopped on a wall. */
const WALL_METERS = 0.3;
const OUT_OF_THE_WALL = 0.15;

export interface PaperBomb extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  /** To where it looks: out of the wall, or out of the body that it is on. */
  readonly heading: number;
  readonly steps: number;
  readonly foe: string | null;
  readonly isOnWall: boolean;
  /** Steps until it blows up, or null while nothing lit it. */
  readonly fuse: number | null;
}

/** Where a sheet that leaves his hand stops. */
export function stickBomb(
  owner: string,
  from: GroundPoint,
  { target, foe }: { readonly target: GroundPoint; readonly foe: string | null },
): Omit<PaperBomb, "id"> {
  const back = headingTo(target, from);
  const thrown = { owner, heading: back, steps: 0, fuse: null };

  if (foe !== null) {
    return { ...thrown, x: target.x, z: target.z, foe, isOnWall: false };
  }

  const meters = metersBetween(from, target);
  const { to } = wayToWall({ x: from.x, z: from.z }, headingTo(from, target), meters);
  const isOnWall = metersBetween(from, to) < meters - WALL_METERS;
  const place = isOnWall ? pointAhead(to, back, OUT_OF_THE_WALL) : target;

  return { ...thrown, x: place.x, z: place.z, foe: null, isOnWall };
}

/** Keeps only the newest ones of who has too many. */
export function addBomb(bombs: readonly PaperBomb[], bomb: PaperBomb): PaperBomb[] {
  const mine = bombs.filter(({ owner }) => owner === bomb.owner);
  const oldest = mine.length < PAPER_BOMB.most ? undefined : mine[0];

  return [...bombs.filter((other) => other !== oldest), bomb];
}

/** Null when its time is over, or when it has just blown up. */
export function stepBomb(before: PaperBomb, foes: readonly Foe[]): PaperBomb | null {
  const steps = before.steps + 1;

  if (steps > LAST_STEP || before.fuse === 0) {
    return null;
  }

  const foe = foes.find(({ id }) => id === before.foe);
  const fuse = before.fuse === null ? null : before.fuse - 1;

  // When who it was on is gone, it falls right there.
  return foe === undefined
    ? { ...before, steps, fuse, foe: null }
    : { ...before, steps, fuse, x: foe.x, z: foe.z };
}

/** The ones of his that an explosion in this place lights. */
export function lightBombs(
  bombs: readonly PaperBomb[],
  owner: string,
  { to }: Pick<Strike, "to">,
  meters: number,
): PaperBomb[] {
  return bombs.map((bomb) =>
    bomb.owner === owner && bomb.fuse === null && metersBetween(bomb, to) <= meters
      ? { ...bomb, fuse: stepsIn(PAPER_BOMB.chainAfter) }
      : bomb,
  );
}

/** All the ones of his, at the same time: in the step that comes. */
export function detonateBombs(bombs: readonly PaperBomb[], owner: string): PaperBomb[] {
  return bombs.map((bomb) => (bomb.owner === owner ? { ...bomb, fuse: 1 } : bomb));
}

export function landBomb(bomb: PaperBomb, foes: readonly Foe[]): Strike | null {
  return bomb.fuse === 0 ? burstAt(bomb, { kind: "bombBurst", ...PAPER_BOMB }, foes) : null;
}
