import {
  ABSOLUTE_JUMP,
  GREAT_TOP,
  JUDGEMENT,
  STORM_EXECUTION,
  STORM_RETURN,
  type StrikeKind,
  THUNDER_TOP,
} from "@nelcota/game";
import { Group } from "three";

import { Echoes, type Way } from "../../imperial/blades/lasting";
import { createStormBlast } from "./storm-blast";

/** At the same time, for the four people of a room. */
const PLACES = 4;

/** What his blows leave on the ground, wherever he jumps next. */
export class StormEffects {
  readonly object = new Group();
  private readonly echoes: Partial<Readonly<Record<StrikeKind, Echoes>>> = {
    thunderTop: this.blasts({ reach: 2, height: 0.9, seconds: 0.42, rays: 5 }),
    heavyTop: this.blasts({
      reach: THUNDER_TOP.stages[2].reach,
      height: 1.7,
      seconds: 0.6,
      rays: 8,
    }),
    greatTop: this.blasts({ reach: GREAT_TOP.reach, height: 3, seconds: 0.8, rays: 11 }),
    absoluteJump: this.blasts({ reach: ABSOLUTE_JUMP.reach, height: 1.4, seconds: 0.5, rays: 7 }),
    stormReturn: this.blasts({ reach: STORM_RETURN.reach, height: 1.2, seconds: 0.5, rays: 7 }),
    stormBurst: this.blasts({
      reach: STORM_EXECUTION.burstReach,
      height: 1.9,
      seconds: 0.6,
      rays: 8,
    }),
    judgement: new Echoes(
      () => createStormBlast({ reach: JUDGEMENT.reach, height: 4.6, seconds: 1.3, rays: 16 }),
      2,
    ),
  };

  constructor() {
    this.object.add(...Object.values(this.echoes).map(({ object }) => object));
  }

  land(strike: StrikeKind, way: Way): void {
    this.echoes[strike]?.start(way);
  }

  show(seconds: number): void {
    for (const echo of Object.values(this.echoes)) {
      echo.show(seconds);
    }
  }

  private blasts(look: Parameters<typeof createStormBlast>[0]): Echoes {
    return new Echoes(() => createStormBlast(look), PLACES);
  }
}
