import type { GroundPoint } from "../../geometry/shapes";
import type { Want } from "../../players/command";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import type { StormMark, Triangle } from "./storm-marks";
import {
  ASCENSION,
  DIVINE_SPEED,
  MARK,
  MARKED_DAGGER,
  type StormStep,
  THUNDER_TOP,
} from "./storm-skills";

/** Everything that only the runner of the storm has to remember. */
export interface StormForm {
  /** Steps until the supreme form ends. 0 when he is the usual one. */
  readonly ascendedSteps: number;
  /** The next cut, and for how many steps it waits. */
  readonly cut: { readonly next: StormStep; readonly steps: number };
  /** The daggers that he may still throw, and the steps until the next one comes back. */
  readonly daggers: number;
  readonly daggerSteps: number;
  readonly marks: readonly StormMark[];
  /** The name of the next mark. */
  readonly nextMark: number;
  /** What the jumps gave him, and for how many steps. */
  readonly speed: { readonly charges: number; readonly steps: number };
  /** Steps since the top of thunder is in his hand, or null when the hand is empty. */
  readonly topSteps: number | null;
  /** Steps in which a spinning top hurts more, because he has just jumped. */
  readonly jumpedSteps: number;
  /** Where the last jump started, while the way back is open. */
  readonly back: (GroundPoint & { readonly steps: number }) | null;
  /** Steps until a roll takes him back again. */
  readonly backWait: number;
  /** Steps in which every blow misses him, in the supreme form. */
  readonly guardSteps: number;
  readonly guardWait: number;
  /** Steps until a jump of the supreme form bursts again. */
  readonly burstWait: number;
  /** Who gave the last blow that missed him, until he answers it. */
  readonly missedBy: string | null;
  readonly cage: { readonly corners: Triangle; readonly steps: number } | null;
  /** Steps until three daggers close another cage. */
  readonly cageWait: number;
}

export const CALM_STORM: StormForm = {
  ascendedSteps: 0,
  cut: { next: 0, steps: 0 },
  daggers: MARKED_DAGGER.charges,
  daggerSteps: 0,
  marks: [],
  nextMark: 1,
  speed: { charges: 0, steps: 0 },
  topSteps: null,
  jumpedSteps: 0,
  back: null,
  backWait: 0,
  guardSteps: 0,
  guardWait: 0,
  burstWait: 0,
  missedBy: null,
  cage: null,
  cageWait: 0,
};

type Stormy = Pick<Player, "storm">;

export function isAscended({ storm }: Stormy): boolean {
  return storm !== null && storm.ascendedSteps > 0;
}

/** If the jumps already gave him this many charges. */
export function hasSpeed({ storm }: Stormy, charges: number): boolean {
  return storm !== null && storm.speed.charges >= charges;
}

/** How fast he walks, compared with everybody. */
export function stormPace(player: Stormy): number {
  const jumps = hasSpeed(player, 1) ? DIVINE_SPEED.walkShare : 1;

  return jumps * (isAscended(player) ? ASCENSION.speedShare : 1);
}

/** The share of the usual wait of a skill. */
export function stormWaitShare(player: Stormy): number {
  return hasSpeed(player, 4) ? DIVINE_SPEED.waitShare : 1;
}

export function mostMarks(player: Stormy): number {
  return isAscended(player) ? MARK.mostAscended : MARK.most;
}

/** If a button has something to act on now: a mark to go to, or somebody who carries one. */
export function hasUseFor({ storm }: Stormy, want: Want): boolean {
  if (storm === null) {
    return true;
  }

  if (want === "parry") {
    return storm.marks.length > 0;
  }

  return want !== "form" || isAscended({ storm }) || storm.marks.some(({ foe }) => foe !== null);
}

/** Him with one more charge of speed, the way back open and the next top stronger. */
export function afterJump(storm: StormForm, from: GroundPoint, openSteps: number): StormForm {
  return {
    ...storm,
    speed: {
      charges: Math.min(storm.speed.charges + 1, DIVINE_SPEED.most),
      steps: stepsIn(DIVINE_SPEED.lasts),
    },
    jumpedSteps: stepsIn(THUNDER_TOP.jumpSeconds),
    back: { x: from.x, z: from.z, steps: openSteps },
  };
}

/** The usual one again, with an empty hand, and the power starts from nothing. */
export function endAscension(player: Player): Player {
  const { storm } = player;

  return storm === null
    ? player
    : { ...player, power: 0, storm: { ...storm, ascendedSteps: 0, guardSteps: 0, guardWait: 0 } };
}

/** White hair, every dagger in the hand and no wait left. */
export function ascend(player: Player): Player {
  const { storm, waits } = player;

  return storm === null
    ? player
    : {
        ...player,
        waits: { ...waits, whirlwind: 0, dash: 0, parry: 0, form: 0 },
        storm: {
          ...storm,
          ascendedSteps: stepsIn(ASCENSION.lasts),
          daggers: MARKED_DAGGER.charges,
          daggerSteps: 0,
          backWait: 0,
          guardWait: 0,
        },
      };
}
