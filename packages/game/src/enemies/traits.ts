import type { AilmentKind } from "../players/vitals/ailments";
import type { AttackKind } from "./attacks/attacks";
import { WILD_PARTS } from "./attacks/bosses/wild-attacks";

/**
 * Who grows in the trees. The ripe one leaps over people. The green one, a maturi, stays far and
 * throws nuts. The bomb runs to somebody and blows up with them. The one with a shield stops the
 * common blows that come from its front, the roller crosses the field as a ball, the thorny one
 * throws poison, and the healer gives health back to its friends.
 */
export type FruitKind =
  "cashew" | "greenNut" | "bombCashew" | "shieldCashew" | "rollerCashew" | "thornNut" | "healerNut";

/**
 * Each mini boss guards one place, awake, and has its own way to fight: the stone one breaks the
 * ground, the muddy one spreads mud, the golden one crosses the field in straight lines, and the
 * queen fights from far and leaves traps. The crab lives on the beach and the cactus in the backlands.
 */
export type MiniBossKind =
  "stoneCashew" | "mudCashew" | "goldCashew" | "queenNut" | "crabCashew" | "cactusCashew";

/**
 * Who waits for the last fight of a phase: the king of the farm, the one of the grove, the serpent and,
 * inside the oldest tree, the wild cashew who made all the others.
 */
export type LastBossKind = "kingCashew" | "coconutKing" | "fireSerpent" | "cajuBravo";

export type BossKind = MiniBossKind | LastBossKind;

export type EnemyKind = FruitKind | BossKind;

/** The great moment of a boss. It comes with half of its health, and again after a while. */
export interface Outburst {
  /** One right after the other. Nothing hurts the boss until the last one ends. */
  readonly attacks: readonly AttackKind[];
  /** And then it rests for this long, and every blow hurts more. */
  readonly tiredSeconds: number;
}

export interface EnemyTraits {
  readonly health: number;
  readonly radius: number;
  /** Meters per second. */
  readonly speed: number;
  /** Notices people from here, in meters. */
  readonly sight: number;
  /** Backs away from who is closer than this. */
  readonly comfort: number;
  readonly damage: number;
  readonly restSeconds: number;
  /** Everything it knows how to do. The next one is chosen by how far somebody is. */
  readonly attacks: readonly AttackKind[];
  /** An attack that comes at once against who still has what another one left on them. */
  readonly punishes: { readonly ailment: AilmentKind; readonly attack: AttackKind } | null;
  readonly outburst: Outburst | null;
  /** From the second phase on, how long its marks warn compared with the first one. */
  readonly laterWarning: number;
  /** After it is defeated, another one takes this long to come. A boss never does in the same phase. */
  readonly returnSeconds: number;
  /** Stops the common blows from its front while it stands ready. */
  readonly hasShield: boolean;
  /** Heals the friends around it instead of attacking, when one of them is hurt. */
  readonly heals: boolean;
  /** Radians per second, more or less, that it turns to follow somebody. */
  readonly turnPace: number;
  /** Its attack is its own end: it lands where it stands, and nobody gets coins for it. */
  readonly explodes: boolean;
  /** Stands still under the blows and the wind, and gets angry with half of its health. */
  readonly isBoss: boolean;
  /** Grows out of the wall: it never walks, nothing pushes it, and it goes after everybody in its land. */
  readonly isRooted: boolean;
}

const PLAIN = {
  hasShield: false,
  heals: false,
  turnPace: 8,
  isRooted: false,
  punishes: null,
  outburst: null,
  laterWarning: 1,
} as const;

/** What the fruits of the trees have in common. */
const FRUIT = {
  ...PLAIN,
  explodes: false,
  returnSeconds: 45,
  isBoss: false,
} as const;

const BOSS = { ...PLAIN, comfort: 0, explodes: false, isBoss: true } as const;

const LAST_BOSS = { ...BOSS, sight: 14, returnSeconds: Infinity } as const;

/** What the mini bosses have in common. The short sight lets a group choose when to fight. */
const MINI_BOSS = { ...BOSS, sight: 8, returnSeconds: Infinity } as const;

export const ENEMIES = {
  cashew: {
    ...FRUIT,
    health: 85,
    radius: 0.5,
    speed: 3.7,
    sight: 9,
    comfort: 0,
    damage: 21,
    restSeconds: 0.8,
    attacks: ["pounce"],
  },
  greenNut: {
    ...FRUIT,
    health: 55,
    radius: 0.42,
    speed: 3.1,
    sight: 12,
    comfort: 4,
    damage: 18,
    restSeconds: 0.6, // and then a walk to the side
    attacks: ["toss"],
  },
  /** Almost as fast as a run, so who does not sprint, roll or cut it down in time gets the blast. */
  bombCashew: {
    ...FRUIT,
    explodes: true,
    health: 45,
    radius: 0.46,
    speed: 5,
    sight: 11,
    comfort: 0,
    damage: 34,
    restSeconds: 1,
    attacks: ["explosion"],
  },
  /** It turns slowly, so who goes around it finds its back. */
  shieldCashew: {
    ...FRUIT,
    hasShield: true,
    turnPace: 2.4,
    health: 110,
    radius: 0.55,
    speed: 3.1,
    sight: 9,
    comfort: 0,
    damage: 24,
    restSeconds: 1.3,
    attacks: ["shieldBash"],
  },
  /** Dizzy after each roll, which is the time to hit it. */
  rollerCashew: {
    ...FRUIT,
    health: 75,
    radius: 0.5,
    speed: 3.4,
    sight: 11,
    comfort: 0,
    damage: 25,
    restSeconds: 1.4,
    attacks: ["roll"],
  },
  thornNut: {
    ...FRUIT,
    health: 60,
    radius: 0.42,
    speed: 3,
    sight: 12,
    comfort: 4.5,
    damage: 14,
    restSeconds: 0.8,
    attacks: ["thornSpit"],
  },
  /** The weakest blow and the fastest feet: it wants to live. */
  healerNut: {
    ...FRUIT,
    heals: true,
    health: 65,
    radius: 0.42,
    speed: 3.5,
    sight: 12,
    comfort: 5.5,
    damage: 12,
    restSeconds: 1,
    attacks: ["toss"],
  },
  stoneCashew: {
    ...MINI_BOSS,
    health: 560,
    radius: 1.15,
    speed: 2.8,
    damage: 36,
    restSeconds: 1.4,
    attacks: ["quake", "boulder", "doubleFist", "cracks", "rockfall"],
    punishes: { ailment: "dazed", attack: "boulder" },
    outburst: { attacks: ["rockCall", "shockwave"], tiredSeconds: 4 },
    laterWarning: 0.8,
  },
  mudCashew: {
    ...MINI_BOSS,
    health: 460,
    radius: 0.95,
    speed: 3.9,
    damage: 26,
    restSeconds: 1.5,
    attacks: ["bellyHops", "mudSlide", "mudSpit", "geysers", "mudSpin"],
    punishes: { ailment: "poisoned", attack: "geysers" },
    outburst: { attacks: ["mudFrenzy", "greatCroak"], tiredSeconds: 4 },
    laterWarning: 0.85,
  },
  goldCashew: {
    ...MINI_BOSS,
    health: 500,
    radius: 1,
    speed: 3.6,
    damage: 32,
    restSeconds: 1,
    attacks: ["meteor", "tripleDash", "coinFan", "goldenCross", "coinBoard"],
  },
  queenNut: {
    ...MINI_BOSS,
    health: 420,
    radius: 0.95,
    speed: 3.1,
    damage: 26,
    restSeconds: 1.3,
    attacks: ["royalShot", "landMines", "thornCage", "thornFan", "nutRain", "petalBurst"],
  },
  crabCashew: {
    ...MINI_BOSS,
    health: 480,
    radius: 1.05,
    speed: 3.8,
    damage: 29,
    restSeconds: 1.2,
    attacks: ["clawSnap", "sideScuttle", "bubbleRain", "tideRings", "crossedClaws"],
  },
  cactusCashew: {
    ...MINI_BOSS,
    health: 540,
    radius: 1.05,
    speed: 2.9,
    damage: 32,
    restSeconds: 1.3,
    attacks: ["needleWall", "spikeBurst", "thornGarden", "armHammer", "thornRoll"],
  },
  kingCashew: {
    ...LAST_BOSS,
    health: 1150,
    radius: 1.7,
    speed: 3.4,
    damage: 40,
    restSeconds: 1.4,
    attacks: [
      "royalQuake",
      "royalLeap",
      "royalRush",
      "crownRays",
      "royalMines",
      "royalFists",
      "cashewHail",
    ],
  },
  coconutKing: {
    ...LAST_BOSS,
    health: 1200,
    radius: 1.75,
    speed: 3.2,
    damage: 40,
    restSeconds: 1.4,
    attacks: [
      "coconutRoll",
      "coconutStorm",
      "palmSweep",
      "sandQuake",
      "rootStar",
      "coconutMines",
      "coconutCrush",
    ],
  },
  fireSerpent: {
    ...LAST_BOSS,
    health: 1250,
    radius: 1.6,
    speed: 3.9,
    damage: 40,
    restSeconds: 1.2,
    attacks: [
      "fireBreath",
      "serpentRush",
      "closingCoils",
      "emberTrail",
      "blindingEyes",
      "fireStar",
      "fireDive",
    ],
  },
  /** Too big to miss a blow, so he needs much more health, and he fights in three parts. */
  cajuBravo: {
    ...LAST_BOSS,
    isRooted: true,
    turnPace: 2,
    health: 1700,
    radius: 5.5,
    speed: 0,
    sight: 40,
    damage: 40,
    restSeconds: 1.6,
    attacks: [...WILD_PARTS[1], ...WILD_PARTS[2], ...WILD_PARTS[3]],
  },
} as const satisfies Record<EnemyKind, EnemyTraits>;

export function outburstOf(kind: EnemyKind): Outburst | null {
  return ENEMIES[kind].outburst;
}
