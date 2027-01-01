import { isEnemy } from "../enemies/enemy";
import { turnBetween } from "../geometry/blend";
import { type GroundPoint, headingTo } from "../geometry/shapes";
import type { Player } from "../players/player";
import { type Action, isNow } from "./action";
import { isAxeAction } from "./axe/axe-action";
import { landAxeBlow } from "./axe/axe-strikes";
import { landFlameLane } from "./bonfire/flame-lane";
import type { ArrowKind } from "./bow/arrow-kinds";
import { FROST_LEAP } from "./bow/ice-skills";
import { type Foe, gapTo, gapToWay } from "./foe";
import { isLeafAction } from "./leaves/leaf-action";
import { landLeafBlow } from "./leaves/leaf-strikes";
import { landDance } from "./paper/sheet-dance";
import { COUNTER, DASH, FINISH, SWINGS } from "./skills";
import { isStormAction } from "./storm/storm-action";
import { landStormBlow } from "./storm/storm-strikes";

/** Everything that hurts, by the name of its effect on the screen. */
export type StrikeKind =
  | "swing"
  | "spin"
  | "dash"
  | "counter"
  | "finish"
  | "whirlwind"
  | "skySword"
  | ArrowKind
  | "iceRain"
  | "frostNova"
  | "cleave"
  | "reap"
  | "thrownAxe"
  | "batPounce"
  | "batBite"
  | "nightfall"
  | "bleeding"
  | "darkNova"
  | "lunarSeal"
  | "shardBreak"
  | "lastShard"
  | "abyssFire"
  | "riftPulse"
  | "riftImplosion"
  | "eclipseBeam"
  | "eclipseBurst"
  | "hearth"
  | "flameLane"
  | "lavaMeteor"
  | "lava"
  | "blaze"
  | "butterflyBurst"
  | "origamiBurst"
  | "burialBurst"
  | "sheetDance"
  | "cloneBurst"
  | "bombBurst"
  | "oceanBlast"
  | "oceanEnd"
  | "nobleCut"
  | "nobleFinish"
  | "conjuredCut"
  | "leafSwarm"
  | "leafStorm"
  | "lightPrison"
  | "celestialBlast"
  | "extermination"
  | "crucifixion"
  | "execution"
  | "sentence"
  | "finalCut"
  | "stormCut"
  | "stormFinish"
  | "goldenCut"
  | "markedDagger"
  | "thunderTop"
  | "heavyTop"
  | "greatTop"
  | "markJump"
  | "absoluteJump"
  | "stormReturn"
  | "stormExecution"
  | "stormBurst"
  | "massacre"
  | "stormAnswer"
  | "stormCage"
  | "judgementCut"
  | "judgement"
  | "ember"
  | "thunder";

/** What a blow does besides its damage. */
interface StrikeEffect {
  /** Meters per second that it gives to who takes it. The wind carries instead of pushing. */
  readonly push: number;
  /** A common cut or arrow hurts who is about to attack, and only a strong blow stops the attack. */
  readonly isLight: boolean;
  /** For how long its cold makes somebody slow. Who leaves the ice is still cold for a while. */
  readonly chillSeconds: number;
  /** For how long it keeps somebody inside the ice. Never a boss, which is only slow. */
  readonly freezeSeconds: number;
  /** What spends the power, and the second answer of a guard, do not fill it. */
  readonly givesPower: boolean;
  /** It hurts and does nothing else: who takes it does not even notice. */
  readonly isQuiet: boolean;
  /** It opens a wound that goes on hurting. */
  readonly bleeds: boolean;
  /** It leaves a fire that goes on hurting for a moment. */
  readonly burns: boolean;
  /** It leaves the fire of the bonfire mage, which is another one. */
  readonly blazes: boolean;
  /** For how long something holds the feet of who is too big to be stopped. */
  readonly slowSeconds: number;
  /** For how long it leaves somebody dizzy. Almost nothing does it to a boss. */
  readonly dizzySeconds: number;
  /** In the night of the bat, it gives health back to who gave it. */
  readonly feeds: boolean;
  /** It is blood or teeth, which hurt more in the night of the bat. */
  readonly growsAtNight: boolean;
}

const STEEL = {
  isLight: false,
  chillSeconds: 0,
  freezeSeconds: 0,
  givesPower: true,
  isQuiet: false,
  bleeds: false,
  burns: false,
  blazes: false,
  slowSeconds: 0,
  dizzySeconds: 0,
  feeds: false,
  growsAtNight: false,
} as const;

/** What comes from Margot, but not the blow that opens her night. */
const AXE = { ...STEEL, feeds: true } as const;

const SPELL = { ...STEEL, givesPower: false } as const;

/** It holds somebody in their place. */
const HOLD = { ...STEEL, push: 0 } as const;

export const STRIKE_EFFECTS: Record<StrikeKind, StrikeEffect> = {
  swing: { ...STEEL, push: 4, isLight: true },
  spin: { ...STEEL, push: 9 },
  dash: { ...STEEL, push: 5 },
  counter: { ...STEEL, push: 3 },
  finish: { ...STEEL, push: 11, givesPower: false },
  whirlwind: { ...STEEL, push: 0 },
  skySword: { ...STEEL, push: 20, givesPower: false },
  iceArrow: { ...STEEL, push: 2, isLight: true, chillSeconds: 2 },
  strongIceArrow: { ...STEEL, push: 6, chillSeconds: 2.5 },
  volleyArrow: { ...STEEL, push: 0.6, isLight: true, chillSeconds: 1.5 },
  winterArrow: { ...STEEL, push: 14, chillSeconds: 3, givesPower: false },
  iceRain: { ...STEEL, push: 0, chillSeconds: 4, freezeSeconds: 2.5 },
  frostNova: { ...STEEL, push: 0, chillSeconds: 3, freezeSeconds: 1.4 },
  cleave: { ...AXE, push: 4.5, isLight: true, bleeds: true },
  reap: { ...AXE, push: 10, bleeds: true },
  thrownAxe: { ...AXE, push: 2, bleeds: true },
  batPounce: { ...AXE, push: 3, dizzySeconds: 0.8 },
  batBite: {
    ...AXE,
    push: 0,
    isLight: true,
    isQuiet: true,
    bleeds: true,
    growsAtNight: true,
  },
  nightfall: { ...STEEL, push: 12, givesPower: false },
  // Whatever opens it, it grows with the throw.
  bleeding: {
    ...AXE,
    push: 0,
    isLight: true,
    isQuiet: true,
    givesPower: false,
    growsAtNight: true,
  },
  // Time fills the power of the mage, and not her blows.
  astralDart: { ...SPELL, push: 2, isLight: true },
  strongDart: { ...SPELL, push: 4, isLight: true },
  darkNova: { ...SPELL, push: 1.5, isLight: true },
  lunarSeal: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  shardBreak: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  lastShard: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  starCrystal: { ...SPELL, push: 1.5, isLight: true, burns: true },
  abyssFire: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  // Without a push, or each pulse would throw out who the hole is pulling.
  riftPulse: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  riftImplosion: { ...SPELL, push: 0 },
  eclipseBeam: { ...SPELL, push: 1 },
  eclipseBurst: { ...SPELL, push: 9 },
  spark: { ...STEEL, push: 2, isLight: true },
  strongSpark: { ...STEEL, push: 4, isLight: true, blazes: true },
  // Without a push, or nobody would stay on the fire.
  hearth: { ...STEEL, push: 0, isLight: true, isQuiet: true, blazes: true },
  flameLane: { ...STEEL, push: 5, blazes: true },
  lavaMeteor: { ...SPELL, push: 14, blazes: true },
  lava: { ...SPELL, push: 0, isLight: true, isQuiet: true, blazes: true },
  blaze: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  paperStar: { ...STEEL, push: 1.5, isLight: true },
  butterflyBurst: { ...STEEL, push: 0, isLight: true },
  origamiBurst: { ...STEEL, push: 1, isLight: true },
  burialBurst: { ...STEEL, push: 10 },
  // Without a push, or the dance would send away who it is cutting.
  sheetDance: { ...STEEL, push: 0, isLight: true },
  cloneBurst: { ...STEEL, push: 7 },
  // Many of them blow up together, and one alone does not throw anybody far.
  bombBurst: { ...STEEL, push: 2.5 },
  oceanBlast: { ...SPELL, push: 0, isLight: true, isQuiet: true },
  oceanEnd: { ...SPELL, push: 16, dizzySeconds: 1.5 },
  nobleCut: { ...STEEL, push: 4, isLight: true },
  nobleFinish: { ...STEEL, push: 10 },
  leafWave: { ...STEEL, push: 3, isLight: true },
  seaWave: { ...STEEL, push: 6 },
  floatingBlade: { ...STEEL, push: 4 },
  whiteRay: { ...STEEL, push: 6 },
  conjuredCut: { ...STEEL, push: 12 },
  // Without a push, or the leaves would send away who they are cutting.
  leafSwarm: { ...STEEL, push: 0, isLight: true, isQuiet: true },
  leafStorm: { ...STEEL, push: 0, isLight: true, isQuiet: true },
  lightPrison: { ...HOLD, dizzySeconds: 3, slowSeconds: 3 },
  celestialBlast: { ...STEEL, push: 12 },
  extermination: { ...HOLD, dizzySeconds: 0.4, slowSeconds: 0.4 },
  crucifixion: { ...HOLD, dizzySeconds: 2, slowSeconds: 2 },
  execution: { ...STEEL, push: 3 },
  sentence: { ...STEEL, push: 0, givesPower: false },
  finalCut: { ...STEEL, push: 16, dizzySeconds: 3, givesPower: false },
  stormCut: { ...STEEL, push: 3, isLight: true },
  stormFinish: { ...STEEL, push: 7 },
  goldenCut: { ...STEEL, push: 0, isLight: true, isQuiet: true },
  markedDagger: { ...STEEL, push: 2, isLight: true },
  thunderTop: { ...STEEL, push: 8 },
  // It slides for four meters.
  heavyTop: { ...STEEL, push: 36 },
  greatTop: { ...STEEL, push: 36 },
  markJump: { ...STEEL, push: 1 },
  absoluteJump: { ...STEEL, push: 4 },
  stormReturn: { ...STEEL, push: 6 },
  stormExecution: { ...STEEL, push: 0 },
  stormBurst: { ...STEEL, push: 10 },
  massacre: { ...STEEL, push: 0 },
  stormAnswer: { ...STEEL, push: 5 },
  // Without a push, or it would throw out who it holds.
  stormCage: { ...HOLD, isLight: true, isQuiet: true, slowSeconds: 0.6 },
  judgementCut: { ...SPELL, push: 0 },
  judgement: { ...SPELL, push: 16, dizzySeconds: 3 },
  ember: { ...STEEL, push: 0, isLight: true, givesPower: false },
  thunder: { ...STEEL, push: 6, givesPower: false },
};

/** A blade that reached its place in this step, with who was there. */
export interface Strike {
  readonly kind: StrikeKind;
  /** The way that the blade opened. Both ends are the same when it did not travel. */
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly hits: readonly { readonly foe: Foe; readonly damage: number }[];
}

function strike(
  kind: StrikeKind,
  way: { from: GroundPoint; to: GroundPoint },
  reached: readonly Foe[],
  damage: number,
): Strike {
  return { kind, ...way, hits: reached.map((foe) => ({ foe, damage })) };
}

function landCounter(
  { x, z }: Player,
  action: Extract<Action, { kind: "counter" }>,
  foes: readonly Foe[],
  blowDamage: number,
): Strike | null {
  const here = { x, z };

  if (isNow(action, COUNTER.cutsAt)) {
    // Who gave the blow always takes the answer, even when a tree stopped the way.
    const reached = foes.filter(
      (foe) => foe.id === action.foe || gapToWay(action.from, here, foe) <= COUNTER.halfWidth,
    );

    return strike(
      "counter",
      { from: action.from, to: here },
      reached,
      COUNTER.damage + blowDamage * COUNTER.returnedShare,
    );
  }

  if (!action.isPerfect || !isNow(action, FINISH.landsAt)) {
    return null;
  }

  const target = foes.find(({ id }) => id === action.foe) ?? here;

  return strike(
    "finish",
    { from: here, to: { x: target.x, z: target.z } }, // only the place: pages refuse a message with more
    foes.filter((foe) => foe.id === action.foe || gapTo(here, foe) <= FINISH.reach),
    FINISH.damage + blowDamage * FINISH.returnedShare,
  );
}

/** Only who is in front takes a cut. */
function landSwing(
  player: Player,
  action: Extract<Action, { kind: "swing" }>,
  foes: readonly Foe[],
): Strike | null {
  const { landsAt, reach, halfArc, damage } = SWINGS[action.combo];
  const here = { x: player.x, z: player.z };
  const isInFront = (foe: Foe): boolean =>
    Math.abs(turnBetween(player.heading, headingTo(player, foe))) <= halfArc;

  return isNow(action, landsAt)
    ? strike(
        action.combo === 2 ? "spin" : "swing",
        { from: here, to: here },
        foes.filter((foe) => gapTo(player, foe) <= reach && isInFront(foe)),
        damage,
      )
    : null;
}

/** It cuts the whole way that it opened. */
function landDash(
  { x, z }: Player,
  action: Extract<Action, { kind: "dash" }>,
  foes: readonly Foe[],
): Strike | null {
  const here = { x, z };

  return isNow(action, DASH.landsAt)
    ? strike(
        "dash",
        { from: action.from, to: here },
        foes.filter((foe) => gapToWay(action.from, here, foe) <= DASH.halfWidth),
        DASH.damage,
      )
    : null;
}

/** The ice that stays where a leap started. */
function landFrost(
  { x, z }: Player,
  action: Extract<Action, { kind: "frostLeap" }>,
  foes: readonly Foe[],
): Strike | null {
  const here = { x, z };

  return isNow(action, FROST_LEAP.freezesAt)
    ? strike(
        "frostNova",
        { from: here, to: here },
        foes.filter((foe) => gapTo(here, foe) <= FROST_LEAP.reach),
        FROST_LEAP.damage,
      )
    : null;
}

/** The blow that a player lands in this step, or null. The skills that fly alone are not here. */
export function landStrike(
  player: Player,
  foes: readonly Foe[],
  blowDamage: number,
): Strike | null {
  const { action } = player;

  if (action.kind === "swing") {
    return landSwing(player, action, foes);
  }

  if (action.kind === "dash") {
    return landDash(player, action, foes);
  }

  if (isAxeAction(action)) {
    return landAxeBlow(player, action, foes);
  }

  if (isLeafAction(action)) {
    return landLeafBlow(player, action, foes);
  }

  if (isStormAction(action)) {
    return landStormBlow(player, action, foes);
  }

  if (action.kind === "frostLeap") {
    return landFrost(player, action, foes);
  }

  if (action.kind === "flameLane") {
    return landFlameLane(player, foes);
  }

  if (action.kind === "counter") {
    return landCounter(player, action, foes, blowDamage);
  }

  return action.kind === "sheetDance" ? landDance(player, foes) : null;
}

/** What a strike adds to the strongest skill of who gave it. A dummy gives nothing. */
export function powerFrom(strike: Strike): number {
  if (!STRIKE_EFFECTS[strike.kind].givesPower) {
    return 0;
  }

  return strike.hits.reduce((sum, { foe, damage }) => sum + (isEnemy(foe) ? damage : 0), 0);
}
