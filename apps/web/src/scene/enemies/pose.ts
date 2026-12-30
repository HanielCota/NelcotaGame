import { MathUtils } from "three";

/** How the body of an enemy is in this instant. */
export interface Stance {
  /** Meters above the place that the match gives. */
  lift: number;
  /** Compared with the grown enemy. */
  size: number;
  /** More than 1 is tall and thin, and less is short and fat. */
  stretch: number;
  /** An angle: half a turn is upside down, as fruit hangs. */
  flip: number;
  /** Around itself, besides where it looks, in radians. */
  turn: number;
  /** Forward, in radians. */
  tilt: number;
  /** To the sides, in radians. */
  sway: number;
  /** From 0, hidden inside the fruit, to 1. */
  limbs: number;
  /** The legs, from -1 to 1: which one is ahead, and how much. */
  steps: number;
  /** From 0, with the arms down, to 1, with both fists up. */
  fists: number;
  /** The arms, from -1, behind the body, to 1, in front of it. */
  fling: number;
  /** Which arm throws: 1 the left one, -1 the right one, 0 both. */
  lead: number;
  /** How far the mouth is open, or the head thrown back, from 0 to 1. */
  voice: number;
  /** The chest over the legs, forward, in radians. Only who has a waist does it. */
  bow: number;
  /** The head to a side, in radians. */
  look: number;
}

export const STANDING: Stance = {
  lift: 0,
  size: 1,
  stretch: 1,
  flip: 0,
  turn: 0,
  tilt: 0,
  sway: 0,
  limbs: 1,
  steps: 0,
  fists: 0,
  fling: 0,
  lead: 0,
  voice: 0,
  bow: 0,
  look: 0,
};

/** A hill from 0 to 1 and back, between two moments. */
export function hill(share: number, start: number, end: number): number {
  return Math.sin(MathUtils.clamp((share - start) / (end - start), 0, 1) * Math.PI);
}

/** The body after a landing: it shakes like a jelly, and stops. */
export function jelly(seconds: number, force: number): number {
  return 1 - Math.exp(-seconds * 7) * Math.cos(seconds * 24) * force;
}
