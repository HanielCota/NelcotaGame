import type { Phase } from "@nelcota/game";
import { Color, HemisphereLight, type Object3D } from "three";

import { changeSeason, SEASONS } from "../drawing/season";
import { Sun } from "./sun";

/** The light, the sky and the colors that change together in each phase. */
export class Daylight {
  readonly sun = new Sun();
  /** Behind everything, where the map ends. */
  readonly horizon = new Color();
  private readonly sky = new HemisphereLight();
  private shown: Phase | null = null;

  get objects(): Object3D[] {
    return [this.sky, this.sun.light, this.sun.light.target];
  }

  show(phase: Phase): void {
    if (phase === this.shown) {
      return;
    }

    const season = SEASONS[phase];

    this.shown = phase;
    this.sun.light.color.set(season.sun);
    this.sun.light.intensity = season.sunStrength;
    this.sky.color.set(season.sky);
    this.sky.groundColor.set(season.earth);
    this.sky.intensity = season.skyStrength;
    this.horizon.set(season.horizon);
    changeSeason(phase);
  }
}
