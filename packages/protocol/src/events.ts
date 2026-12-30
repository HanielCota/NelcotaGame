import type {
  ArrowKind,
  BossKind,
  EnemyKind,
  MatchEvent,
  RainKind,
  StrikeKind,
} from "@nelcota/game";
import * as v from "valibot";

import { amount, exactly, id, place, point } from "./values";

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
  "leapShot",
  "sunShot",
  "quickShots",
  "iceVolley",
  "frostLeap",
] as const;

const ARROW_KINDS = [
  "arrow",
  "strongArrow",
  "leapArrow",
  "sunArrow",
  "iceArrow",
  "strongIceArrow",
  "volleyArrow",
  "winterArrow",
] as const;

const RAIN_KINDS = ["arrowRain", "iceRain"] as const;

export const arrowKind = exactly<ArrowKind>()(v.picklist(ARROW_KINDS));

export const rainKind = exactly<RainKind>()(v.picklist(RAIN_KINDS));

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
    ...RAIN_KINDS,
    "frostNova",
  ]),
);

const BOSS_KINDS = ["stoneCashew", "mudCashew", "goldCashew", "queenNut", "kingCashew"] as const;

const enemyKind = exactly<EnemyKind>()(v.picklist(["cashew", "greenNut", ...BOSS_KINDS]));

export const bossKind = exactly<BossKind>()(v.picklist(BOSS_KINDS));

/** What happened in the match, for who draws it. */
export const matchEvent = exactly<MatchEvent>()(
  v.variant("kind", [
    v.strictObject({ kind: v.literal("branchShaken"), foe: id, height: amount, ...place }),
    v.strictObject({ kind: v.picklist(["enemyLanded", "enraged"]), foe: id, ...place }),
    v.strictObject({
      kind: v.literal("blast"),
      foe: id,
      radius: amount,
      damage: amount,
      ...place,
    }),
    v.strictObject({
      kind: v.literal("defeated"),
      who: id,
      foe: id,
      enemy: enemyKind,
      height: amount,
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
    v.strictObject({ kind: v.literal("healed"), who: id, health: amount, ...place }),
    v.strictObject({ kind: v.picklist(["fell", "rose"]), who: id, ...place }),
    v.strictObject({ kind: v.literal("powerFull"), who: id }),
  ]),
);
