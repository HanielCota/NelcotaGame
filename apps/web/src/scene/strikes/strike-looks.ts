import type { StrikeKind } from "@nelcota/game";

import { BONFIRE_BURSTS } from "../bonfire/bonfire-bursts";
import { BURSTS } from "../effects/burst-kinds";
import type { Burst, Splash } from "../effects/bursts";
import { IMPERIAL_BURSTS } from "../imperial/imperial-bursts";
import { PAPER_BURSTS } from "../paper/paper-bursts";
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
interface StrikeLook {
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

const SHAKE = 0.3;

/** The camera feels these ones less, because they are the most common. */
const LIGHT_SHAKE = 0.18;

/** What most blows have in common. */
const PLAIN: StrikeLook = {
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

const CHIPS: readonly Splash[] = [
  { burst: BURSTS.iceShards, height: 1.3 },
  { burst: BURSTS.glints, height: 1.3 },
];

const FREEZING: readonly Splash[] = [
  { burst: BURSTS.manyIceShards, height: 0.5 },
  { burst: BURSTS.manyGlints, height: 0.6 },
];

const STAR_CHIPS: readonly Splash[] = [
  { burst: BURSTS.starShards, height: 1.35 },
  { burst: BURSTS.starDust, height: 1.35 },
];

const ABYSS_CHIPS: readonly Splash[] = [
  { burst: BURSTS.abyssFlames, height: 1.3 },
  { burst: BURSTS.abyssEmbers, height: 1.3 },
];

/** What the fire of the bonfire mage has in common. */
const BONFIRE_FIRE: StrikeLook = { ...PLAIN, isFire: true };

const FLAME_CHIPS: readonly Splash[] = [
  { burst: BONFIRE_BURSTS.bonfireFlames, height: 1.3 },
  { burst: BONFIRE_BURSTS.bonfireEmbers, height: 1.3 },
];

/** Many of them may blow up at once, so each one throws only a few pieces. */
const SMALL_BLAST: readonly Splash[] = [
  { burst: PAPER_BURSTS.fewScraps, height: 1.2 },
  { burst: PAPER_BURSTS.fewFlames, height: 1.2 },
];

const BLAST: readonly Splash[] = [
  { burst: PAPER_BURSTS.scraps, height: 0.7 },
  { burst: PAPER_BURSTS.flames, height: 0.7 },
];

/** Everything about the look of each blow, so a new one is a new line here and nothing is forgotten. */
export const STRIKE_LOOKS: Record<StrikeKind, StrikeLook> = {
  swing: { ...PLAIN, impact: { shake: LIGHT_SHAKE, biteSeconds: 0.045 } },
  spin: {
    ...PLAIN,
    landing: [{ burst: BURSTS.spinDust, height: 0.12 }],
    impact: { shake: SHAKE, biteSeconds: 0.06 },
  },
  dash: {
    ...PLAIN,
    trail: { burst: BURSTS.petals, height: 0.9, shares: [0.15, 0.5, 0.85] },
    landingShake: 0.35,
    impact: { shake: SHAKE, biteSeconds: 0.05 },
  },
  counter: {
    ...PLAIN,
    trail: { burst: BURSTS.petals, height: 1, shares: [0.35, 0.8] },
    landingShake: 0.45,
    impact: { shake: SHAKE, biteSeconds: 0.045 },
  },
  finish: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.perfectSparks, height: 1 },
      { burst: BURSTS.manyPetals, height: 0.9 },
    ],
    landingShake: 0.8,
    landingFlash: { height: 0.9, size: 3, turn: 0.5 },
    impact: { shake: SHAKE, biteSeconds: 0.08 },
  },
  whirlwind: PLAIN,
  skySword: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.skyDust, height: 0.25 },
      { burst: BURSTS.skyLight, height: 0.4 },
      { burst: BURSTS.manyPetals, height: 0.6 },
    ],
    landingShake: 1,
  },
  iceArrow: {
    ...PLAIN,
    landing: CHIPS,
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
    snowflake: 0.8,
  },
  strongIceArrow: {
    ...PLAIN,
    landing: CHIPS,
    impact: { shake: SHAKE, biteSeconds: 0 },
    snowflake: 1.3,
  },
  volleyArrow: { ...PLAIN, landing: CHIPS, snowflake: 0.6 },
  winterArrow: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.manyIceShards, height: 1 },
      { burst: BURSTS.manyGlints, height: 1.2 },
    ],
    landingShake: 0.8,
    impact: { shake: SHAKE, biteSeconds: 0 },
    snowflake: 1.7,
  },
  iceRain: { ...PLAIN, landing: FREEZING, landingShake: 0.5 },
  frostNova: { ...PLAIN, landing: FREEZING, landingShake: 0.45 },
  cleave: { ...PLAIN, impact: { shake: LIGHT_SHAKE, biteSeconds: 0.055 } },
  reap: {
    ...PLAIN,
    landing: [{ burst: BURSTS.spinDust, height: 0.12 }],
    landingShake: 0.2,
    impact: { shake: SHAKE, biteSeconds: 0.08 },
    wound: "deep",
  },
  thrownAxe: { ...PLAIN, impact: { shake: LIGHT_SHAKE, biteSeconds: 0 }, wound: "deep" },
  batPounce: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.skyDust, height: 0.2 },
      { burst: BURSTS.nightLeaves, height: 0.7 },
    ],
    landingShake: 0.6,
    landingFlash: { height: 0.6, size: 2.2, turn: 0.4 },
    impact: { shake: SHAKE, biteSeconds: 0.07 },
  },
  batBite: { ...PLAIN, wound: "drops" },
  nightfall: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.manyNightLeaves, height: 0.6 },
      { burst: BURSTS.blood, height: 0.4 },
    ],
    landingShake: 0.9,
  },
  bleeding: { ...PLAIN, wound: "drops" },
  astralDart: {
    ...PLAIN,
    landing: STAR_CHIPS,
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
    landingStar: 0.9,
  },
  strongDart: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.manyStarShards, height: 1.3 },
      { burst: BURSTS.starDust, height: 1.35 },
    ],
    landingShake: 0.16,
    impact: { shake: SHAKE, biteSeconds: 0 },
    landingStar: 1.6,
  },
  darkNova: PLAIN,
  shardBreak: { ...PLAIN, landing: [{ burst: BURSTS.starShards, height: 0.7 }] },
  lastShard: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.manyStarShards, height: 0.7 },
      { burst: BURSTS.moonDust, height: 0.5 },
    ],
    landingShake: 0.4,
  },
  starCrystal: { ...PLAIN, landing: ABYSS_CHIPS, landingStar: 0.95 },
  abyssFire: { ...PLAIN, landing: [{ burst: BURSTS.abyssSparks, height: 1.1 }] },
  riftPulse: { ...PLAIN, landingShake: 0.12 },
  riftImplosion: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.manyStarShards, height: 0.5 },
      { burst: BURSTS.moonDust, height: 0.4 },
    ],
    landingShake: 0.35,
  },
  lunarSeal: { ...PLAIN, landing: [{ burst: BURSTS.moonDust, height: 0.3 }], landingShake: 0.2 },
  // It hurts again and again, so each blow is almost only the light at the end of the beam.
  eclipseBeam: {
    ...PLAIN,
    landing: [{ burst: BURSTS.starDust, height: 1.6 }],
    landingShake: 0.14,
    star: 0.6,
  },
  eclipseBurst: { ...PLAIN, landingShake: 0.5 },
  spark: {
    ...BONFIRE_FIRE,
    landing: [{ burst: BONFIRE_BURSTS.bonfireFlames, height: 1.3 }],
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
  },
  strongSpark: {
    ...BONFIRE_FIRE,
    landing: FLAME_CHIPS,
    landingShake: 0.14,
    impact: { shake: SHAKE, biteSeconds: 0 },
  },
  blaze: { ...BONFIRE_FIRE, landing: [{ burst: BONFIRE_BURSTS.bonfireEmbers, height: 1.1 }] },
  hearth: { ...BONFIRE_FIRE, landing: [{ burst: BONFIRE_BURSTS.bonfireEmbers, height: 0.7 }] },
  flameLane: {
    ...BONFIRE_FIRE,
    trail: { burst: BONFIRE_BURSTS.bonfireEmbers, height: 0.5, shares: [0.25, 0.6, 0.95] },
    landingShake: 0.35,
    impact: { shake: SHAKE, biteSeconds: 0 },
  },
  lavaMeteor: {
    ...BONFIRE_FIRE,
    landing: [
      { burst: BONFIRE_BURSTS.lavaRocks, height: 0.5 },
      { burst: BONFIRE_BURSTS.lavaFlames, height: 0.5 },
      { burst: BURSTS.skyDust, height: 0.25 },
    ],
    landingShake: 1,
  },
  lava: { ...BONFIRE_FIRE, landing: [{ burst: BONFIRE_BURSTS.lavaDrops, height: 0.3 }] },
  paperStar: {
    ...PLAIN,
    landing: [{ burst: PAPER_BURSTS.fewScraps, height: 1.3 }],
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
  },
  butterflyBurst: { ...PLAIN, landing: SMALL_BLAST },
  origamiBurst: { ...PLAIN, landing: SMALL_BLAST },
  burialBurst: {
    ...PLAIN,
    landing: [
      { burst: PAPER_BURSTS.manyScraps, height: 1.2 },
      { burst: PAPER_BURSTS.manyFlames, height: 1 },
      { burst: BURSTS.spinDust, height: 0.15 },
    ],
    landingShake: 0.6,
    landingFlash: { height: 1.3, size: 3.2, turn: 0.3 },
  },
  sheetDance: {
    ...PLAIN,
    landing: [{ burst: PAPER_BURSTS.scraps, height: 1.2 }],
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
  },
  cloneBurst: {
    ...PLAIN,
    landing: [
      ...BLAST,
      { burst: PAPER_BURSTS.scraps, height: 1.6 },
      { burst: BURSTS.fewDust, height: 0.2 },
    ],
    landingShake: 0.35,
    landingFlash: { height: 1.2, size: 2.4, turn: 0.5 },
  },
  bombBurst: { ...PLAIN, landing: BLAST, landingShake: 0.2 },
  // Five times in each second and everywhere: the sea of sheets draws its own explosions.
  oceanBlast: PLAIN,
  oceanEnd: {
    ...PLAIN,
    landing: [
      { burst: PAPER_BURSTS.manyScraps, height: 2 },
      { burst: PAPER_BURSTS.manyScraps, height: 0.6 },
      { burst: PAPER_BURSTS.manyFlames, height: 1 },
      { burst: BURSTS.skyDust, height: 0.25 },
    ],
    landingShake: 1,
    landingFlash: { height: 1.6, size: 5, turn: 0.2 },
  },
  nobleCut: {
    ...PLAIN,
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0.045 },
  },
  nobleFinish: {
    ...PLAIN,
    landing: [
      { burst: BURSTS.spinDust, height: 0.12 },
      { burst: IMPERIAL_BURSTS.bladePetals, height: 1.1 },
    ],
    impact: { shake: SHAKE, biteSeconds: 0.065 },
  },
  whiteRay: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.goldenSparks, height: 1.4 }],
    landingShake: 0.14,
    impact: { shake: SHAKE, biteSeconds: 0 },
  },
  leafWave: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.bladePetals, height: 1.3 }],
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
  },
  seaWave: {
    ...PLAIN,
    landing: [
      { burst: IMPERIAL_BURSTS.bladePetals, height: 1.3 },
      { burst: IMPERIAL_BURSTS.goldenSparks, height: 1.3 },
    ],
    impact: { shake: SHAKE, biteSeconds: 0 },
  },
  floatingBlade: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.goldenSparks, height: 1.3 }],
    impact: { shake: SHAKE, biteSeconds: 0 },
  },
  // Many times in each second, and the leaves already say it.
  leafSwarm: PLAIN,
  leafStorm: PLAIN,
  extermination: PLAIN,
  conjuredCut: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.bladePetals, height: 1.1 }],
    landingShake: 0.3,
    impact: { shake: SHAKE, biteSeconds: 0.08 },
  },
  lightPrison: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.goldenSparks, height: 1.3 }],
    landingShake: 0.25,
    landingFlash: { height: 1.3, size: 2.2, turn: 0.4 },
  },
  crucifixion: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.goldenSparks, height: 1.2 }],
    landingShake: 0.4,
    landingFlash: { height: 1.1, size: 2.6, turn: 0.2 },
  },
  celestialBlast: {
    ...PLAIN,
    landing: [
      { burst: IMPERIAL_BURSTS.manyBladePetals, height: 0.8 },
      { burst: BURSTS.skyLight, height: 0.7 },
    ],
    landingShake: 0.6,
  },
  execution: {
    ...PLAIN,
    landing: [{ burst: IMPERIAL_BURSTS.bladePetals, height: 1.2 }],
    landingShake: 0.2,
    impact: { shake: SHAKE, biteSeconds: 0.05 },
  },
  sentence: {
    ...PLAIN,
    landing: [
      { burst: IMPERIAL_BURSTS.goldenSparks, height: 0.5 },
      { burst: BURSTS.fewDust, height: 0.2 },
    ],
    landingShake: 0.3,
  },
  finalCut: {
    ...PLAIN,
    trail: { burst: IMPERIAL_BURSTS.manyBladePetals, height: 1.1, shares: [0.1, 0.4, 0.75] },
    landingShake: 1,
  },
  ember: { ...PLAIN, landing: [{ burst: BURSTS.fewFlames, height: 1 }] },
  thunder: { ...PLAIN, landing: [{ burst: BURSTS.skyLight, height: 0.5 }], landingShake: 0.4 },
};
