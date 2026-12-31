import type { AilmentKind } from "@nelcota/game";

import type { Burst } from "./bursts";

const DUST = ["#f1dfb8", "#e0c392", "#caa06e"] as const;
const LEAVES = ["#74bd42", "#5aa83a", "#96cf52"] as const;
const PETALS = ["#f79cc0", "#ffb9d3", "#e97fab"] as const;
const SKY = ["#ffffff", "#d8f3ff", "#8fd0f5"] as const;
const ICE = ["#e6faff", "#a9e4ff", "#58b8f8"] as const;
const SNOW = ["#ffffff", "#e6faff", "#cdf0ff"] as const;
const STEEL = ["#ffffff", "#ffe9a8", "#ffc535", "#f08a1c"] as const;
const FIRE = ["#fff2a8", "#ffb52e", "#ff5a1f"] as const;
const JUICE = ["#ffc42e", "#f58a1f", "#ea4a2a"] as const;
const GREEN_JUICE = ["#d6e04a", "#a9cc3a", "#74a72c"] as const;
const BLOOD = ["#ff4a55", "#d81f35", "#9c0f28"] as const;
const CURE = ["#ffffff", "#ff9db0", "#f0445a"] as const;
const SHELL = ["#a08a7c", "#7d6a60", "#c2ad9d"] as const;
const ROCK = ["#9aa3b8", "#7b8399", "#c3cad8"] as const;
const MUD = ["#6b4a2a", "#84603a", "#4f3620"] as const;
const COINS = ["#fff3b0", "#ffd23d", "#ffb01f"] as const;
const THORNS = ["#c6f03a", "#8ccf2f", "#c869e6"] as const;
const RED_LEAVES = ["#d3283a", "#a3182c", "#f2702f"] as const;
const BUBBLES = ["#ffffff", "#c9f4ff", "#7fd6ee"] as const;
const STRAW = ["#f0c65f", "#e2b34f", "#c08d33"] as const;

const BLEEDING = ["#ff4a5f", "#d8163a", "#8f0f2c"] as const;
const STARS = ["#ffffff", "#e3d0ff", "#a66bff"] as const;
const AMETHYST = ["#d3b5ff", "#a66bff", "#6a2fd6"] as const;
const BLACK_ROCK = ["#2b2340", "#544776", "#a66bff"] as const;
const ABYSS = ["#7536d6", "#b787f5", "#4a1fa0"] as const;
const EMBERS = ["#ff7733", "#ffb066", "#b787f5"] as const;
const NIGHT = ["#c2183f", "#7a1033", "#3a1330"] as const;

/** What each thing throws around. */
export const BURSTS = {
  /** A blow of a boss lands in many places at once, so each place throws only a few pieces. */
  chips: { shape: "shard", tones: ROCK, count: 5, speed: 4, rise: 0.9, size: 0.1, seconds: 0.45 },
  rocks: { shape: "shard", tones: ROCK, count: 6, speed: 5, rise: 1.3, size: 0.2, seconds: 0.7 },
  fewDust: { shape: "puff", tones: DUST, count: 5, speed: 3, rise: 0.3, size: 0.2, seconds: 0.55 },
  mud: { shape: "puff", tones: MUD, count: 8, speed: 4.4, rise: 1.2, size: 0.15, seconds: 0.6 },
  sand: { shape: "puff", tones: DUST, count: 7, speed: 4.6, rise: 1.1, size: 0.22, seconds: 0.65 },
  bubbles: {
    shape: "puff",
    tones: BUBBLES,
    count: 8,
    speed: 3.6,
    rise: 1.5,
    size: 0.13,
    seconds: 0.75,
  },
  coins: { shape: "glint", tones: COINS, count: 7, speed: 4.5, rise: 1.3, size: 0.3, seconds: 0.7 },
  thorns: {
    shape: "shard",
    tones: THORNS,
    count: 6,
    speed: 4.6,
    rise: 1.5,
    size: 0.17,
    seconds: 0.6,
  },
  redLeaves: {
    shape: "petal",
    tones: RED_LEAVES,
    count: 7,
    speed: 4.6,
    rise: 1.2,
    size: 0.28,
    seconds: 0.8,
  },
  blood: {
    shape: "puff",
    tones: BLOOD,
    count: 9,
    speed: 4.6,
    rise: 0.9,
    size: 0.085,
    seconds: 0.5,
  },
  bloodDrops: {
    shape: "puff",
    tones: BLOOD,
    count: 3,
    speed: 2.4,
    rise: 0.8,
    size: 0.07,
    seconds: 0.4,
  },
  nightLeaves: {
    shape: "petal",
    tones: NIGHT,
    count: 12,
    speed: 4.4,
    rise: 0.9,
    size: 0.26,
    seconds: 0.8,
  },
  manyNightLeaves: {
    shape: "petal",
    tones: NIGHT,
    count: 30,
    speed: 7.5,
    rise: 1,
    size: 0.3,
    seconds: 1.2,
  },
  starShards: {
    shape: "shard",
    tones: AMETHYST,
    count: 5,
    speed: 4.6,
    rise: 0.9,
    size: 0.085,
    seconds: 0.5,
  },
  manyStarShards: {
    shape: "shard",
    tones: AMETHYST,
    count: 16,
    speed: 7,
    rise: 1.2,
    size: 0.15,
    seconds: 0.8,
  },
  blackRocks: {
    shape: "shard",
    tones: BLACK_ROCK,
    count: 8,
    speed: 5.2,
    rise: 1.3,
    size: 0.16,
    seconds: 0.65,
  },
  manyBlackRocks: {
    shape: "shard",
    tones: BLACK_ROCK,
    count: 22,
    speed: 8,
    rise: 1.7,
    size: 0.25,
    seconds: 0.95,
  },
  starDust: {
    shape: "glint",
    tones: STARS,
    count: 6,
    speed: 2.8,
    rise: 0.9,
    size: 0.14,
    seconds: 0.6,
  },
  /** The fire of the abyss when it hits, and each time that it hurts. */
  abyssFlames: {
    shape: "puff",
    tones: ABYSS,
    count: 7,
    speed: 3.6,
    rise: 0.9,
    size: 0.13,
    seconds: 0.45,
  },
  abyssEmbers: {
    shape: "glint",
    tones: EMBERS,
    count: 7,
    speed: 4.4,
    rise: 1.5,
    size: 0.12,
    seconds: 0.7,
  },
  abyssSparks: {
    shape: "glint",
    tones: EMBERS,
    count: 4,
    speed: 1.8,
    rise: 1.8,
    size: 0.1,
    seconds: 0.55,
  },
  moonDust: {
    shape: "glint",
    tones: STARS,
    count: 22,
    speed: 5,
    rise: 0.5,
    size: 0.18,
    seconds: 1,
  },
  startDust: {
    shape: "puff",
    tones: DUST,
    count: 9,
    speed: 2.6,
    rise: 0.35,
    size: 0.13,
    seconds: 0.5,
  },
  cure: { shape: "puff", tones: CURE, count: 16, speed: 5, rise: 0.9, size: 0.14, seconds: 0.8 },
  mend: { shape: "glint", tones: CURE, count: 12, speed: 2.6, rise: 2, size: 0.3, seconds: 1 },
  startLeaves: {
    shape: "petal",
    tones: LEAVES,
    count: 5,
    speed: 2.8,
    rise: 1.1,
    size: 0.2,
    seconds: 0.8,
  },
  windDust: {
    shape: "puff",
    tones: DUST,
    count: 22,
    speed: 6,
    rise: 0.12,
    size: 0.17,
    seconds: 0.7,
  },
  spinDust: {
    shape: "puff",
    tones: DUST,
    count: 10,
    speed: 4.6,
    rise: 0.12,
    size: 0.11,
    seconds: 0.45,
  },
  petals: { shape: "petal", tones: PETALS, count: 9, speed: 3, rise: 1, size: 0.22, seconds: 0.9 },
  manyPetals: {
    shape: "petal",
    tones: PETALS,
    count: 18,
    speed: 5,
    rise: 0.8,
    size: 0.24,
    seconds: 1.1,
  },
  hitSparks: {
    shape: "spark",
    tones: STEEL,
    count: 7,
    speed: 6.5,
    rise: 0.5,
    size: 0.04,
    seconds: 0.3,
  },
  straw: {
    shape: "petal",
    tones: STRAW,
    count: 7,
    speed: 3.6,
    rise: 0.8,
    size: 0.19,
    seconds: 0.75,
  },
  juice: {
    shape: "puff",
    tones: JUICE,
    count: 7,
    speed: 3.8,
    rise: 0.9,
    size: 0.09,
    seconds: 0.45,
  },
  greenJuice: {
    shape: "puff",
    tones: GREEN_JUICE,
    count: 7,
    speed: 3.8,
    rise: 0.9,
    size: 0.09,
    seconds: 0.45,
  },
  bleeding: {
    shape: "puff",
    tones: BLEEDING,
    count: 8,
    speed: 3.6,
    rise: 1,
    size: 0.09,
    seconds: 0.5,
  },
  manyLeaves: {
    shape: "petal",
    tones: LEAVES,
    count: 14,
    speed: 3.4,
    rise: 0.9,
    size: 0.24,
    seconds: 1,
  },
  /** From the great tree, while the last boss wakes up in it. */
  goldenLeaves: {
    shape: "petal",
    tones: COINS,
    count: 5,
    speed: 1.6,
    rise: 0.1,
    size: 0.42,
    seconds: 2.4,
  },
  shell: {
    shape: "petal",
    tones: SHELL,
    count: 9,
    speed: 4.4,
    rise: 1,
    size: 0.17,
    seconds: 0.7,
  },
  flames: { shape: "puff", tones: FIRE, count: 30, speed: 7, rise: 0.6, size: 0.3, seconds: 0.55 },
  fewFlames: {
    shape: "puff",
    tones: FIRE,
    count: 5,
    speed: 2,
    rise: 1.4,
    size: 0.15,
    seconds: 0.5,
  },
  gift: { shape: "glint", tones: COINS, count: 24, speed: 4, rise: 1.8, size: 0.3, seconds: 1.1 },
  embers: {
    shape: "spark",
    tones: FIRE,
    count: 26,
    speed: 10,
    rise: 0.9,
    size: 0.06,
    seconds: 0.7,
  },
  guardSparks: {
    shape: "spark",
    tones: STEEL,
    count: 18,
    speed: 7.5,
    rise: 0.6,
    size: 0.05,
    seconds: 0.55,
  },
  perfectSparks: {
    shape: "spark",
    tones: STEEL,
    count: 34,
    speed: 8.5,
    rise: 0.7,
    size: 0.055,
    seconds: 0.6,
  },
  skyDust: {
    shape: "puff",
    tones: DUST,
    count: 38,
    speed: 9,
    rise: 0.14,
    size: 0.24,
    seconds: 0.9,
  },
  skyLight: { shape: "spark", tones: SKY, count: 30, speed: 10, rise: 1, size: 0.06, seconds: 0.7 },
  iceShards: {
    shape: "shard",
    tones: ICE,
    count: 6,
    speed: 5,
    rise: 0.9,
    size: 0.1,
    seconds: 0.55,
  },
  manyIceShards: {
    shape: "shard",
    tones: ICE,
    count: 22,
    speed: 7,
    rise: 1.2,
    size: 0.17,
    seconds: 0.85,
  },
  glints: { shape: "glint", tones: SNOW, count: 5, speed: 2.4, rise: 1, size: 0.13, seconds: 0.7 },
  manyGlints: {
    shape: "glint",
    tones: SNOW,
    count: 26,
    speed: 4.6,
    rise: 0.9,
    size: 0.19,
    seconds: 1.5,
  },
  partingPetals: {
    shape: "petal",
    tones: PETALS,
    count: 13,
    speed: 2.2,
    rise: 0.5,
    size: 0.26,
    seconds: 1.3,
  },
} as const satisfies Record<string, Burst>;

/** When something of a boss gets to somebody. */
export const AILMENT_BURSTS: Readonly<Record<AilmentKind, Burst>> = {
  rooted: BURSTS.thorns,
  frozen: BURSTS.manyGlints,
  gilded: BURSTS.coins,
  dazed: BURSTS.rocks,
  poisoned: BURSTS.greenJuice,
  bleeding: BURSTS.bleeding,
};

/** What held the whole body comes apart at its end. */
export const ENDED_AILMENT_BURSTS: Partial<Readonly<Record<AilmentKind, Burst>>> = {
  frozen: BURSTS.manyIceShards,
  gilded: BURSTS.coins,
};
