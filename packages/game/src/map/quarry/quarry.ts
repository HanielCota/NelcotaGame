import { type Placement, pointAhead } from "../../geometry/shapes";
import { QUARRY } from "../places";

/** How much higher each step is than the one in front of it. The stones are cut to this size. */
const STEP_METERS = 2;

/** Meters along the steps from one stone to the next. They are a little wider, so no gap is left. */
const METERS_BETWEEN_STONES = 2.9;

/** Where the boss came out of the wall: the two lower steps stop on both sides of it. */
const MOUTH = { heading: 3.27, halfMeters: 5.1 };

/** The hoist needs a deeper floor than one step, so the stones behind it were cut once more. */
const HOIST = { heading: 2.62, halfMeters: 2.6 };

/** From the east to the northwest. The south stays open for the camera, and the west for the trail. */
const ROWS = [
  { meters: 10.5, from: 1.66, to: 4.02 },
  { meters: 12.4, from: 1.74, to: 3.96 },
  { meters: 14.3, from: 1.82, to: 3.9 },
] as const;

type Row = (typeof ROWS)[number];

function isNear(
  { heading, halfMeters }: typeof MOUTH,
  stone: { heading: number; meters: number },
): boolean {
  return Math.abs(stone.heading - heading) * stone.meters < halfMeters;
}

function cutRow({ meters, from, to }: Row, level: number): Placement[] {
  const count = Math.ceil(((to - from) * meters) / METERS_BETWEEN_STONES) + 1;

  return Array.from({ length: count }, (_, index) => ({
    meters,
    heading: from + ((to - from) * index) / (count - 1),
    // Two tops at the same height would flicker where the stones meet.
    uneven: ((index * 2) % 5) * 0.09,
  }))
    .filter((stone) => level === ROWS.length - 1 || !isNear(MOUTH, stone))
    .map(({ heading, uneven }) => ({
      ...pointAhead(QUARRY, heading, meters + uneven),
      y:
        Math.max(level - Number(level === 1 && isNear(HOIST, { heading, meters })), 0) *
          STEP_METERS -
        uneven,
      turn: heading + Math.PI,
    }));
}

function standAt(
  heading: number,
  meters: number,
  more: Omit<Placement, "x" | "z"> = {},
): Placement {
  return { turn: heading + Math.PI, ...pointAhead(QUARRY, heading, meters), ...more };
}

const [LOW_STEP, MIDDLE_STEP, TOP_STEP] = ROWS.map(cutRow);

/** What people cut and left in the quarry, around the open floor where the Caju de Pedra fights. */
export const QUARRY_THINGS = {
  cutStone: [...(LOW_STEP ?? []), ...(MIDDLE_STEP ?? [])],
  grassyStone: TOP_STEP ?? [],
  quarryMouth: [standAt(MOUTH.heading, 11)],
  // One to the first step, and another from there to the second.
  ladder: [standAt(3.86, 9.1), standAt(3.72, 11, { y: STEP_METERS - 0.1 })],
  mineCart: [{ x: QUARRY.x - 8.5, z: QUARRY.z + 6.4, turn: 0.95 }],
} satisfies Record<string, readonly Placement[]>;

/** On the first step, over the floor. */
export const QUARRY_HOIST: Placement = standAt(HOIST.heading, 11.5, {
  y: STEP_METERS - 0.2,
  scale: 1.25,
});
