import { Group } from "three";

import { Pool } from "../../drawing/pool";
import { createDangerMark, type DangerMark } from "../../training/danger-mark";
import type { ShownEnemy } from "../stance";
import { createAttackEchoes } from "./attack-echoes";
import { blowsOf, blowsOfEcho, blowsOfMine, flyingFrom, type ShownMine } from "./coming-blows";
import { createMineMaker, type MineNut } from "./mine-nut";
import { createRootStrikes } from "./root-strikes";
import { createThornMaker, isShooting, type RoyalThorn } from "./royal-thorn";
import { createNutMaker, type ThrownNut } from "./thrown-nut";

/** A boss draws this many at once. The rest of its marks is made when they are needed. */
const READY_MARKS = 16;

export interface AttackView {
  object: Group;
  show: (enemies: readonly ShownEnemy[], mines: readonly ShownMine[], seconds: number) => void;
}

/** What the attacks put on the ground and in the air, besides the bodies. */
export function createAttackView(): AttackView {
  const object = new Group();
  const marks = new Pool<DangerMark>(object, createDangerMark, READY_MARKS);
  const nuts = new Pool<ThrownNut>(object, createNutMaker());
  const thorns = new Pool<RoyalThorn>(object, createThornMaker());
  const traps = new Pool<MineNut>(object, createMineMaker());
  const echoes = createAttackEchoes();
  const roots = createRootStrikes();

  object.add(roots.object);

  return {
    object,
    show(enemies, mines, seconds) {
      const ending = echoes.listen(enemies, seconds);
      const blows = [
        ...ending.flatMap(blowsOfEcho),
        ...enemies.flatMap(blowsOf),
        ...mines.flatMap(blowsOfMine),
      ];

      roots.show([...ending.map(({ enemy }) => enemy), ...enemies]);
      marks.show(blows, (mark, { shape, moment }) => {
        mark.show(shape, moment);
      });
      nuts.show(enemies.flatMap(flyingFrom), (nut, flying) => {
        nut.show(flying);
      });
      thorns.show(enemies.filter(isShooting), (thorn, enemy) => {
        thorn.show(enemy);
      });
      traps.show(mines, (trap, mine) => {
        trap.show(mine);
      });
    },
  };
}
