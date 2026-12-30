import { describe, expect, test } from "bun:test";

import { type GroundPoint, pointAhead } from "../../geometry/shapes";
import { HOUSE } from "../../map/landmarks";
import { STANDING } from "../../players/command";
import { placePlayer, type Player } from "../../players/player";
import { stepPlayer } from "../../players/step-player";
import { stepsIn } from "../../time";
import { FALLING_SWORD, landFallingSword } from "../called/falling-sword";
import { callWhirlwind, stepWhirlwind, type Whirlwind } from "../called/whirlwind";
import type { Foe } from "../foe";
import { DASH, SKY_SWORD } from "../skills";
import { landStrike } from "../strikes";
import { reachOfSkill } from "./skill-reach";

const HERE: GroundPoint = { x: 0, z: -38 };

function foeAt(id: string, place: GroundPoint): Foe {
  return { id, radius: 0.4, ...place };
}

/** Foes all around, near the borders of every skill. */
const CROWD = Array.from({ length: 60 }, (_, index) =>
  foeAt(`foe-${index}`, pointAhead(HERE, index * 0.7, 0.5 + index * 0.15)),
);

function idsOf(foes: readonly { foe: Foe }[] = []): string[] {
  return foes.map(({ foe }) => foe.id).toSorted();
}

function dash(from: GroundPoint, target: GroundPoint): { player: Player; hits: string[] } {
  let player = stepPlayer(placePlayer(from), { ...STANDING, target, wants: ["dash"] }, []);
  const hits: string[] = [];

  while (player.action.kind === "dash") {
    hits.push(...idsOf(landStrike(player, CROWD, 0)?.hits));
    player = stepPlayer(player, STANDING, []);
  }

  return { player, hits };
}

describe("what the page shows before a skill is what the skill does", () => {
  test("the dash ends there and cuts exactly those foes", () => {
    const target = pointAhead(HERE, 1, 3);
    const shown = reachOfSkill(placePlayer(HERE), "dash", { ...STANDING, target }, CROWD);
    const { player, hits } = dash(HERE, target);

    expect(Math.hypot(player.x - shown.to.x, player.z - shown.to.z)).toBeLessThan(0.05);
    expect(hits.length).toBeGreaterThan(2);
    expect([...shown.foes].toSorted()).toEqual(hits);
  });

  test("the dash stops at a wall, and so does what is shown", () => {
    const south = { x: HOUSE.x, z: HOUSE.z + 8 };
    const target = { x: HOUSE.x, z: HOUSE.z };
    const shown = reachOfSkill(placePlayer(south), "dash", { ...STANDING, target }, []);
    const { player } = dash(south, target);

    expect(Math.hypot(shown.to.x - south.x, shown.to.z - south.z)).toBeLessThan(DASH.meters - 1);
    expect(Math.hypot(player.x - shown.to.x, player.z - shown.to.z)).toBeLessThan(0.05);
  });

  test("the wind goes along the way that is shown", () => {
    const player = placePlayer(HERE);
    const target = pointAhead(HERE, 0, 5);
    const shown = reachOfSkill(player, "whirlwind", { ...STANDING, target }, []);
    let wind: Whirlwind | null = callWhirlwind("wind", "ana", player);
    let last = wind;

    expect(shown.from).toEqual({ x: wind.x, z: wind.z });

    while (wind !== null) {
      last = wind;
      wind = stepWhirlwind(wind, []);
    }

    expect(Math.hypot(last.x - shown.to.x, last.z - shown.to.z)).toBeLessThan(0.1);
  });

  test("the sword of the sky falls there, never farther than it can, on exactly those foes", () => {
    const far = pointAhead(HERE, 2, 30);
    const shown = reachOfSkill(placePlayer(HERE), "skySword", { ...STANDING, target: far }, CROWD);
    const steps = stepsIn(FALLING_SWORD.landsAt);
    const strike = landFallingSword({ id: "sword", owner: "ana", ...shown.to, steps }, CROWD);

    expect(Math.hypot(shown.to.x - HERE.x, shown.to.z - HERE.z)).toBeCloseTo(SKY_SWORD.farthest);
    expect([...shown.foes].toSorted()).toEqual(idsOf(strike?.hits));
    expect(shown.foes.length).toBeGreaterThan(0);
  });

  test("tells when the skill still has to wait", () => {
    const player = placePlayer(HERE);
    const tired = { ...player, waits: { ...player.waits, dash: 1 } };

    expect(reachOfSkill(player, "dash", STANDING, []).isReady).toBe(true);
    expect(reachOfSkill(tired, "dash", STANDING, []).isReady).toBe(false);
    expect(reachOfSkill(player, "skySword", STANDING, []).isReady).toBe(false);
  });
});
