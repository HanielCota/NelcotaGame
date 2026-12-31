import { describe, expect, test } from "bun:test";

import type { Action } from "./combat/action";
import { BOSSES } from "./enemies/bosses";
import type { Enemy } from "./enemies/enemy";
import { Horde } from "./enemies/horde";
import type { EnemyKind } from "./enemies/traits";
import { Fight } from "./fight";
import { FINALE } from "./finale/finale";
import { isHome } from "./map/lands/lands";
import { PLACES } from "./map/places";
import { PHASE_REST_SECONDS, PHASES } from "./phase";
import { FULL_HEALTH, NO_KIT, placePlayer } from "./players/player";
import { stepsIn } from "./time";

const LAST = 6;

/** From the last blow to the end, when nobody goes to the altar. */
const FINALE_SECONDS = FINALE.seedSeconds + FINALE.bloomSeconds;

const FALLEN: Action = { kind: "fallen", steps: 1 };

function run(fight: Fight, seconds: number): void {
  for (let step = 0; step < stepsIn(seconds); step += 1) {
    fight.step();
  }
}

describe("the end of a phase", () => {
  const rest = PHASE_REST_SECONDS;

  test("takes everybody to the next one, at the ranch, whole again and with their power", () => {
    const fight = new Fight();

    fight.progress.defeatedBosses = BOSSES;
    fight.place("ana", { ...placePlayer(PLACES.stoneCircle), health: 10, power: 7 });
    fight.place("bia", { ...placePlayer(PLACES.lagoon), health: 0, action: FALLEN });

    run(fight, rest - 1.5);
    expect(fight.progress.phase).toBe(1);

    run(fight, 1.6);
    expect(fight.progress.phase).toBe(2);
    expect(fight.progress.defeatedBosses).toEqual([]);
    expect(fight.players.get("ana")?.power).toBe(7);

    for (const player of fight.players.values()) {
      expect(player.health).toBe(FULL_HEALTH);
      expect(isHome(player)).toBe(true);
    }
  });

  test("brings stronger enemies, and more of them", () => {
    const [first = [], second = [], third = []] = PHASES.map((phase) => new Fight(phase).enemies);
    const healthOf = (enemies: readonly Enemy[]): Map<EnemyKind, number> =>
      new Map(enemies.map(({ kind, health }) => [kind, health]));
    const pairs = [
      [first, second],
      [second, third],
    ] as const;

    for (const [before, after] of pairs) {
      const stronger = healthOf(after);

      expect(after.length).toBeGreaterThan(before.length + 5);

      for (const [kind, health] of healthOf(before)) {
        expect(stronger.get(kind)).toBeGreaterThan(health);
      }
    }
  });

  test("the last one has nowhere to go: the match stays won", () => {
    const fight = new Fight(LAST, new Horde([]));

    fight.progress.defeatedBosses = BOSSES;
    run(fight, rest + 1);

    expect(fight.progress.phase).toBe(LAST);
    expect(fight.progress.defeatedBosses).toEqual(BOSSES);
  });
});

describe("the results of a match", () => {
  test("come when the tree has grown, and stay as they were", () => {
    const fight = new Fight(LAST, new Horde([]));

    fight.enter("ana", "ranch", { hero: "swordswoman", ...NO_KIT });
    fight.progress.defeatedBosses = BOSSES;

    run(fight, FINALE_SECONDS - 0.5);
    expect(fight.results).toBeNull();

    run(fight, 0.6);
    expect(fight.results?.get("ana")).toEqual({
      damage: 0,
      defeats: 0,
      falls: 0,
      care: 0,
      coins: 0,
    });

    fight.remove("ana");
    run(fight, 0.1);
    expect(fight.results?.has("ana")).toBe(true);
  });

  test("do not come at the end of another phase", () => {
    const fight = new Fight(2, new Horde([]));

    fight.progress.defeatedBosses = BOSSES;
    run(fight, PHASE_REST_SECONDS + 1);

    expect(fight.results).toBeNull();
  });
});
