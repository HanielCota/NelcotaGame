import { expect, test } from "bun:test";

import { ROSTERS } from "../enemies/bosses";
import { PHASE_REST_SECONDS } from "../phase";
import { fall, gather, HERO, playerOf, run } from "./rebirth-sample";

test("who leaves and comes back is still on the ground, with the same coins", () => {
  const fight = gather(["ana", "bia"]);

  fight.place("ana", { ...playerOf(fight, "ana"), purse: 8, rebirths: 1 });
  fall(fight, "ana");

  const { x, z } = playerOf(fight, "ana");
  const trace = fight.remove("ana");

  fight.enter("ana-again", "lagoon", HERO);
  fight.recall("ana-again", trace);

  expect(playerOf(fight, "ana-again")).toMatchObject({
    x,
    z,
    health: 0,
    purse: 8,
    rebirths: 1,
    action: { kind: "fallen" },
  });
});

test("who comes back starts clean when the phase is another one", () => {
  const fight = gather(["ana", "bia"]);

  fall(fight, "ana");

  const trace = fight.remove("ana");

  fight.progress.defeatedBosses = [ROSTERS[1].last];
  run(fight, PHASE_REST_SECONDS + 0.1);
  fight.enter("ana", "ranch", HERO);
  fight.recall("ana", trace);

  expect(playerOf(fight, "ana")).toMatchObject({ health: 100, rebirths: 0 });
});

test("who comes back is not better than when they left", () => {
  const fight = gather(["ana", "bia"]);

  fight.place("ana", { ...playerOf(fight, "ana"), health: 8 });

  const trace = fight.remove("ana");

  fight.enter("ana-again", "lagoon", HERO);
  fight.recall("ana-again", trace);

  expect(playerOf(fight, "ana-again").health).toBe(8);
});
