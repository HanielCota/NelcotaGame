import {
  type BossWatch,
  type EnemyKind,
  type GroundPoint,
  metersBetween,
  watchOf,
} from "@nelcota/game";
import { Group } from "three";

import { NamedPool } from "../drawing/pool";
import { createBurnMarks } from "../eclipse/abyss/burn-marks";
import { createSealMarks } from "../eclipse/seal/seal-marks";
import type { ShownFight } from "../shown-fight";
import { createAilmentMarks } from "./ailment-marks";
import { createAttackView } from "./attacks/attack-view";
import { type BossArea, createBossArea } from "./boss-area";
import { type EnemyFigure, loadEnemyFigures } from "./enemy-figure";
import type { ShownEnemy } from "./stance";

/** Farther than this from who plays, the camera never sees anybody. */
const SEEN_METERS = 30;

/** The most fruits that are this close at once. A body takes long to paint, so none is made in the fight. */
const MOST = {
  cashew: 14,
  greenNut: 20,
  bombCashew: 8,
  shieldCashew: 8,
  rollerCashew: 8,
  thornNut: 8,
  healerNut: 6,
} as const;

export interface Enemies {
  object: Group;
  show: (fight: Pick<ShownFight, "enemies" | "mines" | "player">, seconds: number) => void;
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

/** The living cashews: in the trees, on the ground and in the air. */
export async function createEnemies(): Promise<Enemies> {
  const create = await loadEnemyFigures();
  const object = new Group();
  const gather = (kind: EnemyKind, ready = 1): NamedPool<EnemyFigure> =>
    new NamedPool(object, () => create(kind), ready);
  const figures: Record<EnemyKind, NamedPool<EnemyFigure>> = {
    cashew: gather("cashew", MOST.cashew),
    greenNut: gather("greenNut", MOST.greenNut),
    bombCashew: gather("bombCashew", MOST.bombCashew),
    shieldCashew: gather("shieldCashew", MOST.shieldCashew),
    rollerCashew: gather("rollerCashew", MOST.rollerCashew),
    thornNut: gather("thornNut", MOST.thornNut),
    healerNut: gather("healerNut", MOST.healerNut),
    stoneCashew: gather("stoneCashew"),
    mudCashew: gather("mudCashew"),
    goldCashew: gather("goldCashew"),
    queenNut: gather("queenNut"),
    kingCashew: gather("kingCashew"),
  };
  const attacks = createAttackView();
  const marks = [createAilmentMarks(), createSealMarks(), createBurnMarks()];
  const areas = new NamedPool<BossArea>(object, createBossArea);
  const drawn = new Map<string, EnemyFigure>();
  let time = 0;

  object.add(attacks.object, ...marks.map((mark) => mark.object));

  return {
    object,
    show({ enemies, mines, player }, seconds) {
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
      attacks.show(seen, mines, seconds);

      for (const mark of marks) {
        mark.show(seen, time);
      }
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
