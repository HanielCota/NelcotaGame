import type { Burst, Splash } from "../effects/bursts";
import type { ClashStar } from "./clash-star";

/** What a blow that goes from one place to another leaves on its way. */
interface Trail {
  burst: Burst;
  height: number;
  /** From 0, where it started, to 1. */
  shares: readonly number[];
}

/** What who gives a blow feels when it hits somebody. */
interface Impact {
  /** How much the camera trembles. */
  shake: number;
  /** For how long the blade stays in what it hits. */
  biteSeconds: number;
}

/** How a blow is drawn, apart from the drawing of its own skill. */
export interface StrikeLook {
  trail: Trail | null;
  /** What it raises where it arrives. */
  landing: readonly Splash[];
  /** How strong the camera trembles when it arrives, even if it hits nobody. */
  landingShake: number;
  landingFlash: Parameters<ClashStar["flash"]>[1] | null;
  /**
   * Null for the ones that hurt again and again, or everybody at once: so many lights would hide the
   * fight.
   */
  impact: Impact | null;
  /** The snowflake that opens where a blow of ice hits, in meters. Null when it is not one. */
  snowflake: number | null;
  /** The star of four points that opens where the moon or the eclipse hits, in meters. */
  star: number | null;
  /** The same star, but where a shot stops: on the skin that it hits, or on a wall. */
  landingStar: number | null;
  /** A fire hits with its own flames, and not with the sparks of the steel. */
  isFire: boolean;
  /** A blade that wounds, or only drops, for what hurts again and again. */
  wound: "deep" | "drops" | null;
}

export const SHAKE = 0.3;

/** The camera feels these ones less, because they are the most common. */
export const LIGHT_SHAKE = 0.18;

/** What most blows have in common. */
export const PLAIN: StrikeLook = {
  trail: null,
  landing: [],
  landingShake: 0,
  landingFlash: null,
  impact: null,
  snowflake: null,
  star: null,
  landingStar: null,
  isFire: false,
  wound: null,
};
