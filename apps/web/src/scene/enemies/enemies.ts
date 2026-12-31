import {
  type BossWatch,
  ENEMIES,
  type EnemyKind,
  type GroundPoint,
  metersBetween,
  watchOf,
} from "@nelcota/game";
import { Group } from "three";

import { NamedPool } from "../drawing/pool";
import { BODY_FIRES, createBurnMarks } from "../eclipse/abyss/burn-marks";
import { createSealMarks } from "../eclipse/seal/seal-marks";
import { createWeightlessMarks } from "../gravity/weightless-marks";
import type { ShownFight } from "../shown-fight";
import { createAilmentMarks } from "./ailment-marks";
import { createAttackView } from "./attacks/attack-view";
import { type BossArea, createBossArea } from "./boss-area";
import { type EnemyFigure, loadEnemyFigures } from "./enemy-figure";
import type { ShownEnemy } from "./stance";

/** Farther than this from who plays, the camera never sees anybody. */
const SEEN_METERS = 30;

/** The most fruits that are this close at once. A body takes long to paint, so none is made in the fight. */
const MOST: Readonly<Partial<Record<EnemyKind, number>>> = {
  cashew: 14,
  greenNut: 20,
  bombCashew: 8,
  shieldCashew: 8,
  rollerCashew: 8,
  thornNut: 8,
  healerNut: 6,
};

const KINDS = Object.keys(ENEMIES).filter((kind): kind is EnemyKind => kind in ENEMIES);

export interface Enemies {
  object: Group;
  show: (fight: Pick<ShownFight, "enemies" | "mines" | "player" | "hope">, seconds: number) => void;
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

/** While the bosses wait for who fell, the circle of one does not promise that it heals. */
function watchedBy(enemy: ShownEnemy, canHeal: boolean): WatchedBoss[] {
  const watch = watchOf(enemy);

  // The last floor is all of one boss, who never goes home.
  return watch === null || ENEMIES[enemy.kind].isRooted || (watch === "retreating" && !canHeal)
    ? []
    : [{ id: enemy.id, home: enemy.home, watch }];
}

/** The living cashews: in the trees, on the ground and in the air. */
export async function createEnemies(): Promise<Enemies> {
  const create = await loadEnemyFigures();
  const object = new Group();
  const figures = KINDS.map((kind) => ({
    kind,
    pool: new NamedPool(object, () => create(kind), MOST[kind] ?? 1),
  }));
  const attacks = createAttackView();
  const marks = [
    createAilmentMarks(),
    createSealMarks(),
    ...BODY_FIRES.map(createBurnMarks),
    createWeightlessMarks(),
  ];
  const areas = new NamedPool<BossArea>(object, createBossArea);
  const drawn = new Map<string, EnemyFigure>();
  let time = 0;

  object.add(attacks.object, ...marks.map((mark) => mark.object));

  return {
    object,
    show({ enemies, mines, player, hope }, seconds) {
      const seen = enemies.filter(
        ({ action, kind, x, z }) =>
          action.kind !== "gone" &&
          (ENEMIES[kind].isRooted || metersBetween(player, { x, z }) < SEEN_METERS),
      );

      time += seconds;
      drawn.clear();

      for (const { kind, pool } of figures) {
        pool.show(
          seen.filter((enemy) => enemy.kind === kind),
          (figure, enemy) => {
            drawn.set(enemy.id, figure);
            figure.show(enemy, time, seconds);
          },
        );
      }

      areas.show(
        enemies.flatMap((enemy) => watchedBy(enemy, hope.canBossesHeal)),
        (area, { home, watch }) => {
          area.show(home, watch, seconds);
        },
      );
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
