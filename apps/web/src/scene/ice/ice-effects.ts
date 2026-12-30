import type { GroundPoint, StrikeKind } from "@nelcota/game";
import { Group } from "three";

import type { ShownArrow } from "../arrows/flying-arrow";
import { BURSTS } from "../effects/burst-kinds";
import type { Burst } from "../effects/bursts";
import type { Splash } from "../enemies/splashes";
import type { ShownEnemy } from "../enemies/stance";
import { createFrostFlash } from "./frost-flash";
import { createFrostNova } from "./ground/frost-nova";
import { createIcePath } from "./ground/ice-path";

const FLASHES = 8; // the volley hits many times in a moment
const NOVAS = 4; // one for each person of a room

/** The snowflake that opens where each blow of ice hits, in meters. */
const FLASH_SIZES: Partial<Record<StrikeKind, number>> = {
  iceArrow: 0.8,
  strongIceArrow: 1.3,
  volleyArrow: 0.6,
  winterArrow: 1.7,
};

const HIT_HEIGHT = 1.15;

const FREEZING: readonly Splash[] = [
  { burst: BURSTS.manyIceShards, height: 0.5 },
  { burst: BURSTS.manyGlints, height: 0.6 },
];

const CHIPS: readonly Splash[] = [
  { burst: BURSTS.iceShards, height: 1.3 },
  { burst: BURSTS.glints, height: 1.3 },
];

const LANDINGS: Partial<Record<StrikeKind, readonly Splash[]>> = {
  iceArrow: CHIPS,
  strongIceArrow: CHIPS,
  volleyArrow: CHIPS,
  winterArrow: [
    { burst: BURSTS.manyIceShards, height: 1 },
    { burst: BURSTS.manyGlints, height: 1.2 },
  ],
  iceRain: FREEZING,
  frostNova: FREEZING,
};

const BREAKING: readonly Splash[] = [
  { burst: BURSTS.manyIceShards, height: 0.8 },
  { burst: BURSTS.glints, height: 1 },
];

type Throw = (burst: Burst, place: GroundPoint, height: number) => void;

/** What the blows of ice raise, and the ice that stays for a while in the world. */
export class IceEffects {
  readonly object = new Group();
  private readonly throwBurst: Throw;
  private readonly flashes = Array.from({ length: FLASHES }, createFrostFlash);
  private readonly novas = Array.from({ length: NOVAS }, createFrostNova);
  private readonly path = createIcePath();
  /** Who was inside the ice in the last picture. */
  private readonly iced = new Set<string>();
  private nextFlash = 0;
  private nextNova = 0;

  constructor(throwBurst: Throw) {
    this.throwBurst = throwBurst;
    this.object.add(...[...this.flashes, ...this.novas, this.path].map(({ object }) => object));
  }

  show(arrows: readonly ShownArrow[], enemies: readonly ShownEnemy[], seconds: number): void {
    for (const effect of [...this.flashes, ...this.novas]) {
      effect.show(seconds);
    }

    this.path.show(arrows, seconds);
    this.breakIce(enemies);
  }

  land(strike: StrikeKind, to: GroundPoint): void {
    this.splash(LANDINGS[strike] ?? [], to);

    if (strike === "frostNova") {
      this.novas[this.nextNova]?.burst(to);
      this.nextNova = (this.nextNova + 1) % NOVAS;
    }
  }

  /** Draws the hit when it is of ice, and says if it was. */
  hit(strike: StrikeKind, place: GroundPoint, turn: number): boolean {
    const size = FLASH_SIZES[strike];

    if (size === undefined) {
      return false;
    }

    this.flashes[this.nextFlash]?.flash(place, { height: HIT_HEIGHT, size, turn });
    this.nextFlash = (this.nextFlash + 1) % FLASHES;

    return true;
  }

  /** The pieces fly when somebody leaves the ice, alive or not. */
  private breakIce(enemies: readonly ShownEnemy[]): void {
    for (const enemy of enemies) {
      if (enemy.action.kind === "frozen") {
        this.iced.add(enemy.id);
        continue;
      }

      if (this.iced.delete(enemy.id)) {
        this.splash(BREAKING, enemy);
      }
    }
  }

  private splash(splashes: readonly Splash[], place: GroundPoint): void {
    for (const { burst, height } of splashes) {
      this.throwBurst(burst, place, height);
    }
  }
}
