import { frameOf, type LandGround } from "../land";

const { round } = frameOf("heart");

/** Nobody walks out of the floor of the last fight of all: the roots close it. */
export const HEART_RADIUS = 14;

/** From the middle of the floor to where he is stuck, behind its north edge. */
export const ROOTED_METERS = 17;

/** Bare earth, as dark as a cellar, without a trail or a drop of water. */
export const HEART_GROUND: LandGround = {
  trails: [],
  clearings: [round(0, 0, HEART_RADIUS)],
  pools: [],
  narrowPools: [],
  brooks: [],
  fords: [],
  dark: [round(0, 0, HEART_RADIUS * 2)],
  pale: [],
  gold: [],
};
