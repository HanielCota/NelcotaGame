import { PUDDLE, ROCK, type Rock } from "@nelcota/game";
import { Group } from "three";

import { Pool } from "../../drawing/pool";
import type { ShownFight } from "../../shown-fight";
import { createDangerMark, type DangerMark } from "../../training/danger-mark";
import { modelOf } from "../enemy-looks";
import type { ShownEnemy } from "../stance";
import { createAttackEchoes } from "./attack-echoes";
import { type BossRock, layRock, loadRockMaker } from "./boss-rock";
import { blowsOf, blowsOfEcho, blowsOfMine, fallingRocksOf, flyingFrom } from "./coming-blows";
import { createMineMaker, type MineNut } from "./mine-nut";
import { createMudBallMaker } from "./mud/mud-ball";
import { createMudPoolMaker, type MudPool } from "./mud/mud-pool";
import { createRootStrikes } from "./root-strikes";
import { createThornMaker, isShooting, type RoyalThorn } from "./royal-thorn";
import { createNutMaker, type ThrownNut } from "./thrown-nut";

/** A boss draws this many at once. The rest of its marks is made when they are needed. */
const READY_MARKS = 16;

type OnTheGround = Pick<ShownFight, "mines" | "rocks" | "puddles">;

export interface AttackView {
  object: Group;
  show: (enemies: readonly ShownEnemy[], ground: OnTheGround, seconds: number) => void;
}

/** What the attacks put on the ground and in the air, besides the bodies. */
export async function loadAttackView(): Promise<AttackView> {
  const object = new Group();
  const marks = new Pool<DangerMark>(object, createDangerMark, READY_MARKS);
  const nuts = new Pool<ThrownNut>(object, createNutMaker());
  const spits = new Pool<ThrownNut>(object, createMudBallMaker());
  const mud = new Pool<MudPool>(object, createMudPoolMaker(), PUDDLE.most);
  const thorns = new Pool<RoyalThorn>(object, createThornMaker());
  const traps = new Pool<MineNut>(object, createMineMaker());
  const stones = new Pool<BossRock>(object, await loadRockMaker(), ROCK.most);
  const echoes = createAttackEchoes();
  const roots = createRootStrikes();

  /** The wave breaks the rocks when it lands, and its light still spares who was behind them. */
  let shelters: readonly Rock[] = [];

  object.add(roots.object);

  return {
    object,
    show(enemies, { mines, rocks, puddles }, seconds) {
      const ending = echoes.listen(enemies, seconds);
      const blows = [
        ...ending.flatMap(blowsOfEcho),
        ...enemies.flatMap(blowsOf),
        ...mines.flatMap(blowsOfMine),
      ];

      roots.show([...ending.map(({ enemy }) => enemy), ...enemies]);
      shelters = rocks.length === 0 ? shelters : rocks;
      marks.show(blows, (mark, { shape, moment, stoppedFrom: from }) => {
        mark.show(shape, moment, from === undefined ? from : { from, rocks: shelters });
      });
      mud.show(puddles, (pool, puddle) => {
        pool.show(puddle);
      });

      const { spit = [], thrown = [] } = Object.groupBy(enemies.flatMap(flyingFrom), ({ enemy }) =>
        modelOf(enemy.kind) === "mudCashew" ? "spit" : "thrown",
      );

      spits.show(spit, (ball, flying) => {
        ball.show(flying);
      });
      nuts.show(thrown, (nut, flying) => {
        nut.show(flying);
      });
      thorns.show(enemies.filter(isShooting), (thorn, enemy) => {
        thorn.show(enemy);
      });
      traps.show(mines, (trap, mine) => {
        trap.show(mine);
      });
      stones.show([...rocks.map(layRock), ...enemies.flatMap(fallingRocksOf)], (stone, rock) => {
        stone.show(rock);
      });
    },
  };
}
