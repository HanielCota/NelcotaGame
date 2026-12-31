import type { ArrowKind, BossKind, EnemyKind, MatchEvent, Shape, StrikeKind } from "@nelcota/game";
import * as v from "valibot";

import {
  ailmentKind,
  amount,
  blessing,
  coins,
  exactly,
  foeHealth,
  id,
  listOf,
  place,
  point,
} from "../values";
import { attackKind } from "./actions";

const MOVES = [
  "dodge",
  "swing",
  "whirlwind",
  "dash",
  "skySword",
  "parry",
  "counter",
  "shot",
  "arrowRain",
  "sunShot",
  "iceVolley",
  "frostLeap",
  "cleave",
  "axeThrow",
  "batPounce",
  "batCall",
  "nightfall",
  "astralDart",
  "lunarSeal",
  "constellation",
  "umbralStep",
  "totalEclipse",
  "spark",
  "hearthCall",
  "flameLane",
  "emberCloak",
  "meteorCall",
  "arcaneShot",
  "levitation",
  "hurl",
  "repulsion",
  "arcaneMirror",
  "mirrorReturn",
  "collapse",
  "crush",
] as const;

const ARROW_KINDS = [
  "iceArrow",
  "strongIceArrow",
  "volleyArrow",
  "winterArrow",
  "astralDart",
  "strongDart",
  "starCrystal",
  "spark",
  "strongSpark",
  "arcaneBolt",
  "strongArcaneBolt",
  "mirrorBolt",
] as const;

export const arrowKind = exactly<ArrowKind>()(v.picklist(ARROW_KINDS));

const strike = exactly<StrikeKind>()(
  v.picklist([
    "swing",
    "spin",
    "whirlwind",
    "dash",
    "skySword",
    "counter",
    "finish",
    ...ARROW_KINDS,
    "iceRain",
    "frostNova",
    "cleave",
    "reap",
    "thrownAxe",
    "batPounce",
    "batBite",
    "nightfall",
    "bleeding",
    "darkNova",
    "lunarSeal",
    "shardBreak",
    "lastShard",
    "abyssFire",
    "riftPulse",
    "riftImplosion",
    "eclipseBeam",
    "eclipseBurst",
    "hearth",
    "flameLane",
    "lavaMeteor",
    "lava",
    "blaze",
    "slam",
    "hurl",
    "barrel",
    "repulsion",
    "wallCrash",
    "collapse",
    "ember",
    "thunder",
  ]),
);

const BOSS_KINDS = [
  "stoneCashew",
  "mudCashew",
  "goldCashew",
  "queenNut",
  "crabCashew",
  "cactusCashew",
  "kingCashew",
  "coconutKing",
  "fireSerpent",
  "cajuBravo",
] as const;

const enemyKind = exactly<EnemyKind>()(
  v.picklist([
    "cashew",
    "greenNut",
    "bombCashew",
    "shieldCashew",
    "rollerCashew",
    "thornNut",
    "healerNut",
    ...BOSS_KINDS,
  ]),
);

export const bossKind = exactly<BossKind>()(v.picklist(BOSS_KINDS));

const shape = exactly<Shape>()(
  v.variant("kind", [
    v.strictObject({
      kind: v.literal("arc"),
      ...place,
      inner: amount,
      radius: amount,
      heading: amount,
      halfAngle: amount,
    }),
    v.strictObject({
      kind: v.literal("lane"),
      ...place,
      heading: amount,
      meters: amount,
      halfWidth: amount,
    }),
  ]),
);

/** As many as the enemies and the dummies that a page may see. */
const MAX_SOURCES = 400;

/** What happened in the match, for who draws it. */
export const matchEvent = exactly<MatchEvent>()(
  v.variant("kind", [
    v.strictObject({ kind: v.literal("branchShaken"), foe: id, height: amount, ...place }),
    v.strictObject({
      kind: v.picklist(["enemyLanded", "enraged", "blocked"]),
      foe: id,
      ...place,
    }),
    v.strictObject({ kind: v.literal("mended"), foe: id, health: foeHealth, ...place }),
    v.strictObject({
      kind: v.literal("blast"),
      foe: id,
      attack: v.nullable(attackKind),
      shape,
      damage: amount,
      isThrown: v.boolean(),
      ...place,
    }),
    v.strictObject({ kind: v.literal("caught"), who: id, foe: id, ...place }),
    v.strictObject({
      kind: v.literal("defeated"),
      who: id,
      foe: id,
      enemy: enemyKind,
      height: amount,
      coins,
      ...place,
    }),
    v.strictObject({ kind: v.literal("started"), who: id, move: v.picklist(MOVES), ...place }),
    v.strictObject({ kind: v.literal("landed"), who: id, strike, from: point, to: point }),
    v.strictObject({
      kind: v.literal("hit"),
      who: id,
      strike,
      foe: id,
      damage: amount,
      from: point,
      ...place,
    }),
    v.strictObject({
      kind: v.literal("deflected"),
      who: id,
      foe: id,
      isPerfect: v.boolean(),
      ...place,
    }),
    v.strictObject({ kind: v.literal("hurt"), who: id, damage: amount, ...place }),
    v.strictObject({
      kind: v.literal("drained"),
      who: id,
      by: v.picklist(["poisoned", "bleeding"]),
      damage: amount,
      ...place,
    }),
    v.strictObject({ kind: v.literal("afflicted"), who: id, ailment: ailmentKind, ...place }),
    v.strictObject({
      kind: v.picklist(["healed", "drank", "covered", "absorbed"]),
      who: id,
      health: amount,
      ...place,
    }),
    v.strictObject({
      kind: v.literal("fed"),
      who: id,
      health: amount,
      isOpening: v.boolean(),
      sources: v.pipe(listOf(point, MAX_SOURCES), v.readonly()),
      ...place,
    }),
    v.strictObject({ kind: v.picklist(["fell", "rose"]), who: id, ...place }),
    v.strictObject({
      kind: v.literal("barkStruck"),
      who: id,
      boss: bossKind,
      isCracked: v.boolean(),
      ...place,
    }),
    v.strictObject({ kind: v.literal("treeFreed"), who: id, boss: bossKind, ...place }),
    v.strictObject({ kind: v.literal("sunFilled"), ...place }),
    v.strictObject({ kind: v.literal("blessed"), who: id, blessing, ...place }),
    v.strictObject({ kind: v.literal("paid"), who: id, coins }),
    v.strictObject({ kind: v.literal("powerFull"), who: id }),
  ]),
);
