import { describe, expect, test } from "bun:test";

import type { Action } from "./combat/action";
import { NO_LEVELS } from "./combat/upgrades";
import { BOSSES } from "./enemies/bosses";
import { Horde } from "./enemies/horde";
import { Fight } from "./fight";
import { distanceToArea } from "./geometry/shapes";
import { PLACES, RANCH } from "./map/places";
import { PHASE_REST_SECONDS, PHASES, VICTORY_REST_SECONDS } from "./phase";
import { FULL_HEALTH, placePlayer } from "./players/player";
import { stepsIn } from "./time";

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
      expect(distanceToArea(RANCH, player.x, player.z)).toBeLessThanOrEqual(0);
    }
  });

  test("brings the same enemies back, stronger", () => {
    const enemies = PHASES.map((phase) => new Fight(phase).enemies);
    const [first = [], second = [], third = []] = enemies;
    const names = first.map(({ id }) => id);

    expect(enemies.map((all) => all.map(({ id }) => id))).toEqual([names, names, names]);

    for (const [index, { health }] of first.entries()) {
      expect(second[index]?.health).toBeGreaterThan(health);
      expect(third[index]?.health).toBeGreaterThan(Number(second[index]?.health));
    }
  });

  test("the last one has nowhere to go: the match stays won", () => {
    const fight = new Fight(3, new Horde([]));

    fight.progress.defeatedBosses = BOSSES;
    run(fight, rest + 1);

    expect(fight.progress.phase).toBe(3);
    expect(fight.progress.defeatedBosses).toEqual(BOSSES);
  });
});

describe("the results of a match", () => {
  test("come a little after the last king falls, and stay as they were", () => {
    const fight = new Fight(3, new Horde([]));

    fight.enter("ana", "ranch", { hero: "swordswoman", levels: NO_LEVELS });
    fight.progress.defeatedBosses = BOSSES;

    run(fight, VICTORY_REST_SECONDS - 0.5);
    expect(fight.results).toBeNull();

    run(fight, 0.6);
    expect(fight.results?.get("ana")).toEqual({ damage: 0, defeats: 0, falls: 0, coins: 0 });

    fight.remove("ana");
    run(fight, 0.1);
    expect(fight.results?.has("ana")).toBe(true);
  });

  test("do not come at the end of another phase", () => {
    const fight = new Fight(2, new Horde([]));

    fight.progress.defeatedBosses = BOSSES;
    run(fight, VICTORY_REST_SECONDS + 1);

    expect(fight.results).toBeNull();
  });
});
