import type { Burst } from "./bursts";

const DUST = ["#f1dfb8", "#e0c392", "#caa06e"] as const;
const LEAVES = ["#74bd42", "#5aa83a", "#96cf52"] as const;
const PETALS = ["#f79cc0", "#ffb9d3", "#e97fab"] as const;
const SKY = ["#ffffff", "#d8f3ff", "#8fd0f5"] as const;
const ICE = ["#e6faff", "#a9e4ff", "#58b8f8"] as const;
const SNOW = ["#ffffff", "#e6faff", "#cdf0ff"] as const;
const STEEL = ["#ffffff", "#ffe9a8", "#ffc535", "#f08a1c"] as const;
const JUICE = ["#ffc42e", "#f58a1f", "#ea4a2a"] as const;
const GREEN_JUICE = ["#d6e04a", "#a9cc3a", "#74a72c"] as const;
const CURE = ["#ffffff", "#ff9db0", "#f0445a"] as const;
const SHELL = ["#a08a7c", "#7d6a60", "#c2ad9d"] as const;
const STRAW = ["#f0c65f", "#e2b34f", "#c08d33"] as const;

/** What each thing throws around. */
export const BURSTS = {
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
  manyLeaves: {
    shape: "petal",
    tones: LEAVES,
    count: 14,
    speed: 3.4,
    rise: 0.9,
    size: 0.24,
    seconds: 1,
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
