import { stepsIn } from "../time";
import { BLESSING_NUMBERS } from "./blessings";

interface Fire {
  readonly who: string;
  /** Of each bite. */
  readonly damage: number;
  readonly steps: number;
}

/** A fire that hurts in this step. */
export interface Bite {
  readonly who: string;
  readonly foe: string;
  readonly damage: number;
}

/** Who is on fire. Each foe has one fire, from the last person who lit it. */
export class Embers {
  private fires = new Map<string, Fire>();

  light(foe: string, who: string, level: number): void {
    const { damage, everySeconds } = BLESSING_NUMBERS.embers;
    const before = this.fires.get(foe);

    this.fires.set(foe, {
      who,
      damage: damage * level,
      // The bites keep their pace, or quick blows would never let one come.
      steps: before === undefined ? 0 : before.steps % stepsIn(everySeconds),
    });
  }

  /** Lets one step pass. */
  step(): Bite[] {
    const { everySeconds, seconds } = BLESSING_NUMBERS.embers;
    const bites: Bite[] = [];

    for (const [foe, { who, damage, steps: before }] of this.fires) {
      const steps = before + 1;

      if (steps % stepsIn(everySeconds) === 0) {
        bites.push({ who, foe, damage });
      }

      if (steps >= stepsIn(seconds)) {
        this.fires.delete(foe);
        continue;
      }

      this.fires.set(foe, { who, damage, steps });
    }

    return bites;
  }

  putOut(foe: string): void {
    this.fires.delete(foe);
  }
}
