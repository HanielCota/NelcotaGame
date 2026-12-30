import type { GroundPoint } from "@nelcota/game";
import { Group } from "three";

import { BURSTS } from "../effects/burst-kinds";
import type { Burst, Splash } from "../effects/bursts";
import type { ShownEnemy } from "../enemies/stance";
import { createFrostFlash } from "./frost-flash";
import { createFrostNova } from "./ground/frost-nova";
import { createIcePath } from "./ground/ice-path";
import type { ShownArrow } from "./ice-arrow";

const FLASHES = 8; // the volley hits many times in a moment
const NOVAS = 4; // one for each person of a room

const HIT_HEIGHT = 1.15;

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

  /** The ice that stays where somebody leaped from. */
  freeze(place: GroundPoint): void {
    this.novas[this.nextNova]?.burst(place);
    this.nextNova = (this.nextNova + 1) % NOVAS;
  }

  /** The snowflake that opens where a blow of ice hits. */
  flash(place: GroundPoint, size: number, turn: number): void {
    this.flashes[this.nextFlash]?.flash(place, { height: HIT_HEIGHT, size, turn });
    this.nextFlash = (this.nextFlash + 1) % FLASHES;
  }

  /** The pieces fly when somebody leaves the ice, alive or not. */
  private breakIce(enemies: readonly ShownEnemy[]): void {
    this.forgetGone(enemies);

    for (const enemy of enemies) {
      if (enemy.action.kind === "frozen") {
        this.iced.add(enemy.id);
        continue;
      }

      // Back in the tree it is another enemy, of a new match or phase, with the same name.
      if (this.iced.delete(enemy.id) && enemy.action.kind !== "hanging") {
        this.splash(BREAKING, enemy);
      }
    }
  }

  private forgetGone(enemies: readonly ShownEnemy[]): void {
    for (const id of this.iced) {
      if (!enemies.some((enemy) => enemy.id === id)) {
        this.iced.delete(id);
      }
    }
  }

  private splash(splashes: readonly Splash[], place: GroundPoint): void {
    for (const { burst, height } of splashes) {
      this.throwBurst(burst, place, height);
    }
  }
}
