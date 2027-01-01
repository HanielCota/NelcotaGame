import { foeOfShot, foeOfSwing, SWING_METERS } from "../combat/aiming/aim";
import {
  type AimedSkill,
  AXE_PATHS,
  BONFIRE_PATHS,
  ECLIPSE_PATHS,
  type FindWay,
  ICE_PATHS,
  LEAF_PATHS,
  PAPER_PATHS,
  STORM_PATHS,
  SWORD_PATHS,
} from "../combat/aiming/skill-paths";
import { AXE_MOVES } from "../combat/axe/axe-starts";
import { BONFIRE_MOVES } from "../combat/bonfire/bonfire-starts";
import { ARROWS } from "../combat/bow/arrow-kinds";
import { ICE_MOVES } from "../combat/bow/ice-starts";
import { ECLIPSE_MOVES } from "../combat/eclipse/eclipse-starts";
import { hurryLastCut, LEAF_MOVES } from "../combat/leaves/leaf-starts";
import type { Move } from "../combat/moves";
import { PAPER_MOVES } from "../combat/paper/paper-starts";
import { hurryTop, STORM_MOVES } from "../combat/storm/storm-starts";
import { SWORD_MOVES } from "../combat/sword-starts";
import type { Command, Want } from "../players/command";
import type { HeroKind } from "../players/hero";
import type { Player } from "../players/player";

interface Attack {
  readonly meters: number;
  readonly find: typeof foeOfSwing;
}

interface HeroCombat {
  readonly moves: readonly Move[];
  readonly prepare?: (player: Player, command: Command) => Command;
  readonly attack: Attack;
  readonly throwing?: Attack;
  readonly paths: Readonly<Record<AimedSkill, FindWay>>;
  readonly atOnce?: readonly Want[];
  /** Start charging on press and fire on release. */
  readonly charged?: AimedSkill;
  readonly endsWithAttack?: readonly Want[];
}

/** Move order breaks ties when several buttons are pressed together. */
export const HERO_COMBAT: Readonly<Record<HeroKind, HeroCombat>> = {
  swordswoman: {
    moves: SWORD_MOVES,
    attack: { meters: SWING_METERS, find: foeOfSwing },
    paths: SWORD_PATHS,
  },
  iceArcher: {
    moves: ICE_MOVES,
    attack: { meters: ARROWS.iceArrow.meters, find: foeOfShot },
    paths: ICE_PATHS,
  },
  vampireMaid: {
    moves: AXE_MOVES,
    attack: { meters: SWING_METERS, find: foeOfSwing },
    paths: AXE_PATHS,
  },
  eclipseMage: {
    moves: ECLIPSE_MOVES,
    attack: { meters: ARROWS.astralDart.meters, find: foeOfShot },
    paths: ECLIPSE_PATHS,
  },
  bonfireMage: {
    moves: BONFIRE_MOVES,
    attack: { meters: ARROWS.spark.meters, find: foeOfShot },
    paths: BONFIRE_PATHS,
  },
  paperAngel: {
    moves: PAPER_MOVES,
    attack: { meters: ARROWS.paperStar.meters, find: foeOfShot },
    paths: PAPER_PATHS,
    atOnce: ["whirlwind", "dash", "skySword", "form"],
    endsWithAttack: ["parry"],
  },
  leafSwordsman: {
    moves: LEAF_MOVES,
    attack: { meters: SWING_METERS, find: foeOfSwing },
    paths: LEAF_PATHS,
    prepare: hurryLastCut,
    throwing: { meters: ARROWS.leafWave.meters, find: foeOfShot },
    atOnce: ["whirlwind", "form"],
    endsWithAttack: ["whirlwind", "form"],
  },
  stormRunner: {
    moves: STORM_MOVES,
    attack: { meters: SWING_METERS, find: foeOfSwing },
    paths: STORM_PATHS,
    prepare: hurryTop,
    atOnce: ["form"],
    charged: "dash",
  },
};
