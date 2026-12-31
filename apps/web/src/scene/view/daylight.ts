import { landOf, type Phase } from "@nelcota/game";
import { Color, HemisphereLight, MathUtils, type Object3D } from "three";

import { changeSeason, type Season, SEASONS } from "../drawing/season";
import { Sun } from "./sun";
import type { Weather } from "./weather";

const COLORS = ["sun", "sky", "earth", "horizon", "meadow", "leaves"] as const;
const AMOUNTS = [
  "sunStrength",
  "skyStrength",
  "change",
  "fallingLeaves",
  "fireflies",
  "butterflies",
] as const;

/** Closer than this to the next light, nobody sees the difference. */
const ENOUGH = 0.995;

type Colors = Record<(typeof COLORS)[number], Color>;
type Amounts = Record<(typeof AMOUNTS)[number], number>;

function colorsOf(season: Season): Colors {
  return {
    sun: new Color(season.sun),
    sky: new Color(season.sky),
    earth: new Color(season.earth),
    horizon: new Color(season.horizon),
    meadow: new Color(season.meadow),
    leaves: new Color(season.leaves),
  };
}

/** The light, the sky and the colors that change together in each phase. */
export class Daylight {
  readonly sun = new Sun();
  /** Behind everything, where the map ends. */
  readonly horizon = new Color();
  private readonly sky = new HemisphereLight();
  private readonly colors = colorsOf(SEASONS[1]);
  private readonly amounts: Amounts = { ...SEASONS[1] };
  /** Where the light is going to, and how much of the way it already did. */
  private goal: Season | null = null;
  private goalColors = this.colors;
  private done = 0;
  private phase: Phase | null = null;

  get objects(): Object3D[] {
    return [this.sky, this.sun.light, this.sun.light.target];
  }

  /** The day passes little by little, but who arrives in another land finds its own light. */
  show(phase: Phase, { season, pace }: Weather, seconds: number): void {
    const isNewLand = this.phase === null || landOf(this.phase) !== landOf(phase);
    const isBack = this.phase !== null && phase < this.phase;

    this.phase = phase;

    if (season !== this.goal) {
      this.goal = season;
      this.goalColors = colorsOf(season);
      this.done = 0;
    }

    if (this.done === 1) {
      return;
    }

    const share = isNewLand || isBack ? 1 : 1 - Math.exp(-pace * seconds);
    const done = this.done + (1 - this.done) * share;

    this.done = done > ENOUGH ? 1 : done;
    this.move(season, this.done === 1 ? 1 : share);
  }

  private move(season: Season, share: number): void {
    const { colors, amounts, sun, sky } = this;

    for (const name of COLORS) {
      colors[name].lerp(this.goalColors[name], share);
    }

    for (const name of AMOUNTS) {
      amounts[name] = MathUtils.lerp(amounts[name], season[name], share);
    }

    sun.light.color.copy(colors.sun);
    sun.light.intensity = amounts.sunStrength;
    sky.color.copy(colors.sky);
    sky.groundColor.copy(colors.earth);
    sky.intensity = amounts.skyStrength;
    this.horizon.copy(colors.horizon);
    changeSeason({ ...amounts, meadow: colors.meadow, leaves: colors.leaves });
  }
}
