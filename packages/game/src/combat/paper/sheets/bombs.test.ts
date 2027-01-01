import { describe, expect, test } from "bun:test";

import type { Fight } from "../../../fight";
import type { GroundPoint } from "../../../geometry/shapes";
import { HERE, hitsOf, landingsOf, run, standAt } from "../../eclipse/test-mage";
import { cashewAt, keep, meetNiri, REST, SOUTH } from "../test-angel";
import { PAPER_BOMB } from "./bombs";

const bombsOf = (fight: Fight) => fight.called.read().paperBombs;

function place(fight: Fight, target: GroundPoint, times = 1): void {
  for (let time = 0; time < times; time += 1) {
    keep(fight, 0.45, { wants: ["bomb"], target });
  }
}

describe("the bombs of paper", () => {
  test("wait on the ground, and blow up together when he asks", () => {
    const fight = meetNiri([cashewAt(SOUTH.x + 1.5, SOUTH.z)]);

    place(fight, { x: SOUTH.x - 2, z: SOUTH.z });
    place(fight, { x: SOUTH.x - 5, z: SOUTH.z - 2 });

    expect(bombsOf(fight)).toMatchObject([{ foe: null, isOnWall: false }, { foe: null }]);
    expect(landingsOf(run(fight, 2), "bombBurst")).toEqual([]);

    const events = keep(fight, 0.13, { wants: ["form"] });

    expect(landingsOf(events, "bombBurst")).toHaveLength(2);
    expect(bombsOf(fight)).toEqual([]);
  });

  test("stay on who they hit, wherever they go, and hurt 12", () => {
    const fight = meetNiri([standAt("enemy-0", "stoneCashew", SOUTH, REST)]);

    place(fight, SOUTH, 3);

    expect(bombsOf(fight).map(({ foe }) => foe)).toEqual(["enemy-0", "enemy-0", "enemy-0"]);
    expect(hitsOf(keep(fight, 0.2, { wants: ["form"] }), "bombBurst")).toMatchObject([
      { damage: 12 },
      { damage: 12 },
      { damage: 12 },
    ]);
  });

  test("are never more than twenty, and the oldest one leaves first", () => {
    const fight = meetNiri([]);

    place(fight, SOUTH);

    const [oldest] = bombsOf(fight);

    place(fight, SOUTH, PAPER_BOMB.most);

    expect(bombsOf(fight)).toHaveLength(PAPER_BOMB.most);
    expect(bombsOf(fight).map(({ id }) => id)).not.toContain(oldest?.id);
  });

  test("light each other when another explosion of his is close", () => {
    const fight = meetNiri([cashewAt(SOUTH.x, SOUTH.z)]);

    // The first one is beside the enemy, and the last one is far from the cocoon.
    for (const aside of [3, 5, 7]) {
      place(fight, { x: HERE.x + aside, z: HERE.z + 3 });
    }

    keep(fight, 1, { wants: ["dash"], target: SOUTH });

    const cocoon = fight.called.read().cocoons[0];

    expect(cocoon?.foe).toBe("enemy-0");
    expect(bombsOf(fight)).toHaveLength(3);
    expect(landingsOf(run(fight, 3), "bombBurst")).toHaveLength(0);

    place(fight, { x: HERE.x + 1.5, z: HERE.z + 4 });
    fight.called.shed("ana", SOUTH, 1, fight.enemies);

    const events = run(fight, 1);

    expect(landingsOf(events, "origamiBurst")).toHaveLength(1);
    expect(landingsOf(events, "bombBurst")).toHaveLength(4);
  });

  test("go away after 30 seconds without a sound", () => {
    const fight = meetNiri([]);

    place(fight, SOUTH);

    expect(landingsOf(run(fight, PAPER_BOMB.lasts), "bombBurst")).toEqual([]);
    expect(bombsOf(fight)).toEqual([]);
  });
});
