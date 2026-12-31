import { type Action, ATTACK_KINDS, type AttackKind, type EnemyAction } from "@nelcota/game";
import * as v from "valibot";

import { amount, exactly, id, point, steps } from "../values";

export const action = exactly<Action>()(
  v.variant("kind", [
    v.strictObject({ kind: v.literal("free") }),
    v.strictObject({
      kind: v.picklist([
        "dodge",
        "whirlwind",
        "parry",
        "sunShot",
        "iceVolley",
        "frostLeap",
        "axeThrow",
        "batCall",
        "nightfall",
        "totalEclipse",
        "flameLane",
        "emberCloak",
        "whiteRay",
        "leafRelease",
        "leafRebuild",
        "leafRecall",
        "supremeRelease",
        "swordArena",
        "conjuredCut",
        "emperorRise",
        "finalCut",
        "fallen",
      ]),
      steps,
    }),
    v.strictObject({
      kind: v.picklist(["sheetDance", "detonation", "oceanCall", "paperSwarm"]),
      steps,
    }),
    v.strictObject({
      kind: v.picklist(["swing", "cleave"]),
      steps,
      combo: v.picklist([0, 1, 2]),
      meters: amount,
    }),
    v.strictObject({ kind: v.literal("dash"), steps, from: point }),
    v.strictObject({
      kind: v.picklist(["batPounce", "flashStep", "spiritDance"]),
      steps,
      from: point,
      meters: amount,
    }),
    v.strictObject({
      kind: v.literal("execution"),
      steps,
      from: point,
      meters: amount,
      foe: id,
    }),
    v.strictObject({
      kind: v.literal("nobleCut"),
      steps,
      combo: v.picklist([0, 1, 2, 3]),
      meters: amount,
      isQuick: v.boolean(),
    }),
    v.strictObject({
      kind: v.literal("leafVolley"),
      steps,
      shot: v.picklist(["leafWave", "seaWave", "floatingBlade"]),
      isQuick: v.boolean(),
    }),
    v.strictObject({
      kind: v.literal("leafControl"),
      steps,
      target: point,
      isStorm: v.boolean(),
    }),
    v.strictObject({
      kind: v.picklist([
        "skySword",
        "arrowRain",
        "lunarSeal",
        "constellation",
        "hearthCall",
        "meteorCall",
        "butterflyCall",
        "cloneCall",
        "lightPrison",
        "celestialBlast",
        "extermination",
        "crucifixion",
        "sentence",
      ]),
      steps,
      target: point,
    }),
    v.strictObject({
      kind: v.picklist(["whiteBurial", "bombThrow"]),
      steps,
      target: point,
      foe: v.nullable(id),
    }),
    v.strictObject({ kind: v.literal("umbralStep"), steps, isBack: v.boolean(), from: point }),
    v.strictObject({
      kind: v.picklist(["shot", "astralDart", "spark", "starThrow"]),
      steps,
      combo: v.picklist([0, 1, 2]),
    }),
    v.strictObject({
      kind: v.literal("counter"),
      steps,
      from: point,
      foe: id,
      meters: amount,
      isPerfect: v.boolean(),
    }),
  ]),
);

export const attackKind = exactly<AttackKind>()(v.picklist(ATTACK_KINDS));

export const enemyAction = exactly<EnemyAction>()(
  v.variant("kind", [
    v.strictObject({
      kind: v.picklist([
        "hanging",
        "waking",
        "calm",
        "chase",
        "rest",
        "hurt",
        "roar",
        "rising",
        "dying",
        "gone",
      ]),
      steps,
    }),
    v.strictObject({ kind: v.literal("falling"), steps, shakeSeconds: amount }),
    v.strictObject({
      kind: v.picklist(["windup", "attack"]),
      steps,
      attack: attackKind,
      from: point,
      target: point,
      left: steps,
    }),
    v.strictObject({ kind: v.literal("lifted"), steps, climb: amount }),
    v.strictObject({ kind: v.picklist(["frozen", "dizzy"]), steps, seconds: amount }),
  ]),
);
