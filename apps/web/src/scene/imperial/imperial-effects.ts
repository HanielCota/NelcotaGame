import { type GroundPoint, SENTENCE, type StrikeKind } from "@nelcota/game";
import { Group } from "three";

import { createFallingBlade } from "./blades/falling-blade";
import { createCelestialBlast, createFinalSlash, createFinalWave } from "./blades/great-lights";
import { Echoes, type Way } from "./blades/lasting";
import { createCrucifixion, createLightPrison } from "./blades/light-prison";

/** At the same time, for the four people of a room. */
const PLACES = 4;

/** What his blades leave in the field after the blow, wherever he goes next. */
export class ImperialEffects {
  readonly object = new Group();
  private readonly echoes: Partial<Readonly<Record<StrikeKind, Echoes>>> = {
    lightPrison: new Echoes(createLightPrison, PLACES),
    crucifixion: new Echoes(createCrucifixion, PLACES),
    celestialBlast: new Echoes(createCelestialBlast, PLACES),
    sentence: new Echoes(createFallingBlade, SENTENCE.swords * 2),
    finalCut: new Echoes(createFinalSlash, 2),
  };
  private readonly waves = new Echoes(createFinalWave, 2);
  /** Where the last cut opens its wave in this picture: at its end, or at the first one that it hits. */
  private opening: { readonly place: GroundPoint; readonly isHit: boolean } | null = null;

  constructor() {
    this.object.add(this.waves.object, ...Object.values(this.echoes).map(({ object }) => object));
  }

  land(strike: StrikeKind, way: Way): void {
    this.echoes[strike]?.start(way);

    if (strike === "finalCut") {
      this.opening = { place: way.to, isHit: false };
    }
  }

  /** Somebody was hit, always after the blow landed. */
  wound(strike: StrikeKind, place: GroundPoint): void {
    if (strike === "finalCut" && this.opening?.isHit === false) {
      this.opening = { place, isHit: true };
    }
  }

  show(seconds: number): void {
    if (this.opening !== null) {
      const { place } = this.opening;

      this.waves.start({ from: place, to: place });
      this.opening = null;
    }

    this.waves.show(seconds);

    for (const echo of Object.values(this.echoes)) {
      echo.show(seconds);
    }
  }
}
