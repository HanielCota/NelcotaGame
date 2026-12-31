import { pointAhead } from "../../../geometry/shapes";
import { type AttackTraits, headingOf, land, pointsAround, runOver, STILL } from "../attack";
import { circle, lane, ring, slice } from "../shape";

const ROLL_SECONDS = 0.62;

/** Meters to the side of each line of needles. The ones of the second time go between the first. */
const FIRST_LINES = [-3.2, 0, 3.2];
const SECOND_LINES = [-1.6, 1.6];
const NEEDLE_LANE = { meters: 13, halfWidth: 0.75 };
const NEAR_THORNS = 4;
const FAR_THORNS = 7;

/** The cactus never hurries: it fills the ground with needles and waits for somebody to run. */
export const CACTUS_ATTACKS = {
  /** Three lines of needles, and then the two ways between them. */
  needleWall: {
    nearest: 2,
    farthest: 12,
    windupSeconds: 0.75,
    seconds: 1.2,
    repeats: 1,
    motion: STILL,
    ailment: "poisoned",
    zones: (aim) => {
      const heading = headingOf(aim);
      const shoot = (side: number, isSecond: boolean) =>
        land(
          isSecond ? 1.05 : 0.2,
          lane(pointAhead(aim.from, heading + Math.PI / 2, side), heading, NEEDLE_LANE),
          { warns: isSecond ? 0.8 : Infinity, share: 0.9 },
        );

      return [
        ...FIRST_LINES.map((side) => shoot(side, false)),
        ...SECOND_LINES.map((side) => shoot(side, true)),
      ];
    },
  },
  /** Its thorns jump out all around it, first close and then far. */
  spikeBurst: {
    nearest: 0,
    farthest: 5.5,
    windupSeconds: 0.7,
    seconds: 1.3,
    repeats: 1,
    motion: STILL,
    zones: ({ from }) => [
      land(0.2, circle(from, 3.2)),
      land(1.1, ring(from, 3, 6.8), { warns: 0.8, share: 0.9 }),
    ],
  },
  /** Small cactuses break the ground in two circles around somebody, the one outside first. */
  thornGarden: {
    nearest: 2.5,
    farthest: 11,
    windupSeconds: 0.65,
    seconds: 1.6,
    repeats: 1,
    motion: STILL,
    ailment: "rooted",
    zones: (aim) => {
      const heading = headingOf(aim);

      return [
        ...pointsAround(aim.target, { count: FAR_THORNS, meters: 4.6, heading }).map((place) =>
          land(0.4, circle(place, 1.3), { share: 0.8 }),
        ),
        ...pointsAround(aim.target, { count: NEAR_THORNS, meters: 1.9, heading }).map((place) =>
          land(1.35, circle(place, 1.5), { warns: 0.85, share: 0.8 }),
        ),
      ];
    },
  },
  /** One arm comes down in front of it, and the other one turns behind. */
  armHammer: {
    nearest: 0,
    farthest: 4.4,
    windupSeconds: 0.65,
    seconds: 1.15,
    repeats: 1,
    motion: STILL,
    zones: (aim) => [
      land(0.15, slice(aim.from, headingOf(aim), { radius: 5.8, halfAngle: 0.8 }), { share: 1.1 }),
      land(0.95, slice(aim.from, headingOf(aim) + Math.PI, { radius: 5.2, halfAngle: 1.5 }), {
        warns: 0.75,
      }),
    ],
  },
  /** Falls on its side and rolls over the field, with all its thorns. */
  thornRoll: {
    nearest: 3,
    farthest: 10,
    windupSeconds: 0.75,
    seconds: ROLL_SECONDS + 0.2,
    repeats: 2,
    motion: { kind: "charge", seconds: ROLL_SECONDS, beyond: 2.5, farthest: 12, backAt: null },
    zones: (aim) => runOver(aim, { halfWidth: 1.3, startsAt: 0, seconds: ROLL_SECONDS }),
  },
} as const satisfies Record<string, AttackTraits>;
