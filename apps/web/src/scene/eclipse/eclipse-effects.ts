import {
  CRUSH,
  DARK_NOVA,
  type GroundPoint,
  HURL,
  REPULSION,
  SLAM,
  type StrikeKind,
} from "@nelcota/game";
import { Group } from "three";

import type { Flash } from "../effects/flash";
import { FLIGHT_HEIGHT } from "../ice/ice-arrow";
import { createCrownFlash, createGroundWave, createStarFlash } from "./star-flash";

const STARS = 10; // the five fires may hit together
const WAVES = 4;
const CROWNS = 8; // the beam breaks many seals at once

const HIT_HEIGHT = 1.2;
const SHARD_HEIGHT = 0.7;
const WAVE_HEIGHT = 0.14;

/** The drawing goes a little past the circle, where the points are. */
const PAST_THE_WAVE = 1.16;

/** The first shards of a boss open a small light, and the last ones a big one. */
const SHARD_LIGHT = { least: 0.7, forDamage: 0.035, most: 1.7 } as const;

/** How far the circle on the ground runs, in meters. */
const WAVE_METERS: Partial<Readonly<Record<StrikeKind, number>>> = {
  darkNova: DARK_NOVA.reach,
  lastShard: 1.8,
  eclipseBurst: 1.5,
  slam: SLAM.reach * 1.5,
  hurl: HURL.reach,
  barrel: HURL.barrelReach,
  repulsion: REPULSION.reach,
  collapse: CRUSH.reach,
};

/** Drawings that take turns, because each one is free again in an instant. */
class Turns {
  readonly flashes: readonly Flash[];
  private next = 0;

  constructor(create: () => Flash, count: number) {
    this.flashes = Array.from({ length: count }, create);
  }

  flash(place: GroundPoint, look: { height: number; size: number }): void {
    this.flashes[this.next]?.flash(place, { ...look, turn: 0 });
    this.next = (this.next + 1) % this.flashes.length;
  }
}

/** The lights that open where the moon, the void, the eclipse and the gravity hit. */
export class EclipseEffects {
  readonly object = new Group();
  private readonly stars = new Turns(createStarFlash, STARS);
  private readonly waves = new Turns(createGroundWave, WAVES);
  private readonly crowns = new Turns(createCrownFlash, CROWNS);
  private readonly all = [this.stars, this.waves, this.crowns].flatMap(({ flashes }) => flashes);

  constructor() {
    this.object.add(...this.all.map(({ object }) => object));
  }

  show(seconds: number): void {
    for (const flash of this.all) {
      flash.show(seconds);
    }
  }

  /** The light where a blow hits a body. */
  flash(place: GroundPoint, size: number): void {
    this.stars.flash(place, { height: HIT_HEIGHT, size });
  }

  /** Where a strike of a mage arrives, with the size of the star of a shot that stops there. */
  land(strike: StrikeKind, place: GroundPoint, star: number | null): void {
    const meters = WAVE_METERS[strike];

    if (star !== null) {
      this.stars.flash(place, { height: FLIGHT_HEIGHT, size: star });
    }

    if (meters !== undefined) {
      this.waves.flash(place, { height: WAVE_HEIGHT, size: meters * PAST_THE_WAVE });
    }
  }

  /** A shard that breaks. Each one of a boss hurts more than the one before, and shines more. */
  breakShard(place: GroundPoint, damage: number): void {
    const { least, forDamage, most } = SHARD_LIGHT;

    this.stars.flash(place, {
      height: SHARD_HEIGHT,
      size: Math.min(least + damage * forDamage, most),
    });
  }

  /** The small eclipse over somebody that breaks. */
  crown(place: GroundPoint): void {
    this.crowns.flash(place, { height: HIT_HEIGHT, size: 1.7 });
    this.land("eclipseBurst", place, null);
  }
}
