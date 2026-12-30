import {
  type BossWatch,
  ENEMIES,
  type EnemyKind,
  floorHeightAt,
  type GroundPoint,
  landingsOf,
  metersBetween,
  PARRY,
  warningSeconds,
  watchOf,
} from "@nelcota/game";
import { Group } from "three";

import { NamedPool, Pool } from "../drawing/pool";
import { createDangerMark, type DangerMark, MARK_HEIGHT } from "../training/danger-mark";
import { type BossArea, createBossArea } from "./boss-area";
import { type EnemyFigure, loadEnemyFigures } from "./enemy-figure";
import type { ShownEnemy } from "./stance";
import { createNutMaker, isThrowing, type ThrownNut } from "./thrown-nut";

/** Farther than this from who plays, the camera never sees anybody. */
const SEEN_METERS = 30;

/** The most that are this close at once. A body takes long to paint, so none is made in the fight. */
const MOST_CASHEWS = 11;
const MOST_GREEN_NUTS = 11;
const MOST_BOMBS = 4;

export interface Enemies {
  object: Group;
  show: (enemies: readonly ShownEnemy[], player: GroundPoint, seconds: number) => void;
  /** Answers a blow, if this is the name of an enemy that is on the screen. */
  hit: (id: string) => void;
  /** Draws a light line around one enemy, or around nobody. */
  aimAt: (id: string | null) => void;
}

/** A boss that is not at peace, and what its circle on the ground tells. */
interface WatchedBoss {
  id: string;
  home: GroundPoint;
  watch: BossWatch;
}

function watchedBy(enemy: ShownEnemy): WatchedBoss[] {
  const watch = watchOf(enemy);

  return watch === null ? [] : [{ id: enemy.id, home: enemy.home, watch }];
}

/** One place that the attack of an enemy is about to touch. */
interface Landing extends GroundPoint {
  enemy: ShownEnemy;
}

function landingsBy(enemy: ShownEnemy): Landing[] {
  const { action, kind } = enemy;

  if (action.kind !== "windup" && action.kind !== "attack") {
    return [];
  }

  return landingsOf(kind, action.target).map(({ x, z }) => ({ x, z, enemy }));
}

/** Seconds from the start of the warning, and how long until the blow lands. */
function warningOf(enemy: ShownEnemy): { passed: number; all: number } {
  const warning = warningSeconds(enemy);
  const before = enemy.action.kind === "attack" ? warning : 0;

  return {
    passed: before + enemy.actionSeconds,
    all: warning + ENEMIES[enemy.kind].flightSeconds,
  };
}

function showMark(mark: DangerMark, { enemy, x, z }: Landing): void {
  const { passed, all } = warningOf(enemy);

  mark.object.position.set(x, floorHeightAt({ x, z }) + MARK_HEIGHT, z);
  mark.object.scale.setScalar(ENEMIES[enemy.kind].blastRadius);
  mark.show(passed / all, all - passed < PARRY.windowSeconds);
}

/** The living cashews: in the trees, on the ground and in the air. */
export async function createEnemies(): Promise<Enemies> {
  const create = await loadEnemyFigures();
  const object = new Group();
  const figures: Record<EnemyKind, NamedPool<EnemyFigure>> = {
    cashew: new NamedPool(object, () => create("cashew"), MOST_CASHEWS),
    greenNut: new NamedPool(object, () => create("greenNut"), MOST_GREEN_NUTS),
    bombCashew: new NamedPool(object, () => create("bombCashew"), MOST_BOMBS),
    stoneCashew: new NamedPool(object, () => create("stoneCashew")),
    mudCashew: new NamedPool(object, () => create("mudCashew")),
    goldCashew: new NamedPool(object, () => create("goldCashew")),
    queenNut: new NamedPool(object, () => create("queenNut")),
    kingCashew: new NamedPool(object, () => create("kingCashew")),
  };
  const marks = new Pool<DangerMark>(object, () => createDangerMark(1));
  const areas = new NamedPool<BossArea>(object, createBossArea);
  const nuts = new Pool<ThrownNut>(object, createNutMaker());
  const drawn = new Map<string, EnemyFigure>();
  let time = 0;

  return {
    object,
    show(enemies, player, seconds) {
      const seen = enemies.filter(
        (enemy) => enemy.action.kind !== "gone" && metersBetween(player, enemy) < SEEN_METERS,
      );

      time += seconds;
      drawn.clear();

      for (const [kind, pool] of Object.entries(figures)) {
        pool.show(
          seen.filter((enemy) => enemy.kind === kind),
          (figure, enemy) => {
            drawn.set(enemy.id, figure);
            figure.show(enemy, time, seconds);
          },
        );
      }

      areas.show(enemies.flatMap(watchedBy), (area, { home, watch }) => {
        area.show(home, watch, seconds);
      });
      marks.show(seen.flatMap(landingsBy), showMark);
      nuts.show(seen.filter(isThrowing).flatMap(landingsBy), (nut, { enemy, x, z }) => {
        nut.show(enemy, { x, z });
      });
    },
    hit(id) {
      drawn.get(id)?.hit();
    },
    aimAt(aimed) {
      for (const [id, figure] of drawn) {
        figure.showHalo(id === aimed);
      }
    },
  };
}
