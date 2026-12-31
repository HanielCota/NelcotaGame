import type { GroundPoint } from "@nelcota/game";
import { Group } from "three";

import { createStarFlash } from "./star-flash";

const FLASHES = 10; // the five crystals may hit together, and so may the small eclipses

const HIT_HEIGHT = 1.2;

/** The stars that open where the moon and the eclipse hit. */
export class EclipseEffects {
  readonly object = new Group();
  private readonly flashes = Array.from({ length: FLASHES }, createStarFlash);
  private next = 0;

  constructor() {
    this.object.add(...this.flashes.map(({ object }) => object));
  }

  show(seconds: number): void {
    for (const flash of this.flashes) {
      flash.show(seconds);
    }
  }

  flash(place: GroundPoint, size: number): void {
    this.flashes[this.next]?.flash(place, { height: HIT_HEIGHT, size, turn: 0 });
    this.next = (this.next + 1) % FLASHES;
  }
}
