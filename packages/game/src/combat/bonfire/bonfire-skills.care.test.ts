import { describe, expect, test } from "bun:test";

import { hangEnemy } from "../../enemies/enemy";
import { pointAhead } from "../../geometry/shapes";
import { DUMMY_SPOTS } from "../../map/training-yard";
import { STANDING } from "../../players/command";
import { stepsIn } from "../../time";
import { DUMMY_STRIKE } from "../../training/dummies";
import { enemyOf, HERE, hitsOf, press, run, stand } from "../eclipse/test-mage";
import { NO_LEVELS } from "../upgrades";
import { EMBER_CLOAK, HEARTH_CALL } from "./bonfire-skills";
import { HEARTH } from "./hearth";
import { eventsOf, gather, personOf } from "./test-bonfire";

const [, , STRIKER] = DUMMY_SPOTS;
const WHOLE_FIRE = HEARTH_CALL.callsAt + HEARTH.beats * HEARTH.secondsPerBeat + 0.1;
const ALL = HEARTH.heals * HEARTH.beats;
/** So that the breath of the field does not give any health back meanwhile. */
const BREATHLESS = { breathlessSteps: stepsIn(60) };
const FALLEN = { health: 0, action: { kind: "fallen", steps: 60 } } as const;

describe("the hearth", () => {
  test("gives health to her and to the friends who stand in it, and to nobody else", () => {
    const fight = gather(
      [],
      { health: 40, ...BREATHLESS },
      {
        bia: { health: 40, ...BREATHLESS },
        far: { ...pointAhead(HERE, 0, 8), health: 40, ...BREATHLESS },
        down: FALLEN,
      },
    );
    const events = press(fight, "whirlwind", WHOLE_FIRE, { target: HERE });

    expect(personOf(fight, "ana").health).toBe(40 + ALL);
    expect(personOf(fight, "bia").health).toBe(40 + ALL);
    expect(personOf(fight, "far").health).toBe(40);
    expect(personOf(fight, "down")).toMatchObject({ health: 0, action: { kind: "fallen" } });
    expect(eventsOf(events, "healed").every(({ health }) => health === HEARTH.heals)).toBe(true);
  });

  test("burns the enemies who are inside at each beat", () => {
    const fight = gather([stand(1), stand(8, {}, 0, "far")]);
    const events = press(fight, "whirlwind", WHOLE_FIRE, { target: HERE });

    expect(hitsOf(events, "hearth")).toHaveLength(HEARTH.beats);
    expect(hitsOf(events, "hearth").every(({ foe }) => foe === "enemy-0")).toBe(true);
    expect(enemyOf(fight).blazeSteps).toBeGreaterThan(0);
  });

  test("two of them in the same place do not add up", () => {
    const fight = gather([], {}, { bia: { health: 20, ...BREATHLESS } });
    const mage = personOf(fight, "ana");

    fight.place("caio", { ...mage });
    fight.wish("caio", { ...STANDING, target: HERE, wants: ["whirlwind"] });
    press(fight, "whirlwind", WHOLE_FIRE, { target: HERE });

    expect(personOf(fight, "bia").health).toBe(20 + ALL);
  });

  test("never gives more than the most health, and the results count only what was given", () => {
    const fight = gather([], {}, { bia: { health: 95, ...BREATHLESS } });
    const events = press(fight, "whirlwind", WHOLE_FIRE, { target: HERE });

    expect(personOf(fight, "bia").health).toBe(100);
    expect(eventsOf(events, "healed").reduce((sum, { health }) => sum + health, 0)).toBe(5);
    // Half of each beat, as a whole number: 3 gives 2, and the last 2 give 1.
    expect(personOf(fight, "ana").power).toBe(3);
  });

  test("a better one gives more health", () => {
    const fight = gather(
      [],
      { levels: { ...NO_LEVELS, whirlwind: 5 } },
      {
        bia: { health: 20, ...BREATHLESS },
      },
    );

    press(fight, "whirlwind", WHOLE_FIRE, { target: HERE });

    expect(personOf(fight, "bia").health).toBeCloseTo(20 + ALL * 1.5);
  });
});

describe("the cloak of embers", () => {
  test("covers her and who is near, for a while, and not who is far or fell", () => {
    const fight = gather(
      [],
      {},
      {
        bia: pointAhead(HERE, 0, EMBER_CLOAK.reach - 1),
        far: pointAhead(HERE, 0, EMBER_CLOAK.reach + 1),
        down: FALLEN,
      },
    );
    const events = press(fight, "parry", 0.3);

    expect(
      eventsOf(events, "covered")
        .map(({ who }) => who)
        .toSorted(),
    ).toEqual(["ana", "bia"]);
    expect(personOf(fight, "bia").barrier).toMatchObject({
      owner: "ana",
      health: EMBER_CLOAK.holds,
    });
    expect(personOf(fight, "far").barrier).toBeNull();
    expect(personOf(fight, "down").barrier).toBeNull();

    run(fight, EMBER_CLOAK.lasts);
    expect(personOf(fight, "bia").barrier).toBeNull();
  });

  test("a weaker one does not take the place of a stronger one", () => {
    const stronger = { owner: "caio", health: 37, steps: stepsIn(3) };
    const fight = gather([], {}, { bia: { barrier: stronger } });

    press(fight, "parry", 0.3);

    expect(personOf(fight, "bia").barrier).toMatchObject({ owner: "caio", health: 37 });
  });

  test("who strikes a covered friend catches fire, and the blow counts as care of who covered", () => {
    const home = pointAhead(HERE, 0, 1.6);
    const cashew = hangEnemy({
      id: "cashew",
      kind: "cashew",
      phase: 1,
      home,
      perch: { ...home, height: 2 },
      heading: Math.PI,
    });
    const barrier = { owner: "ana", health: 1000, steps: stepsIn(30) };
    const fight = gather(
      [{ ...cashew, height: 0, action: { kind: "chase", steps: 0 } }],
      { ...pointAhead(HERE, Math.PI, 5) },
      { bia: { barrier } },
    );
    const events = run(fight, 6);
    const absorbed = eventsOf(events, "absorbed").filter(({ who }) => who === "bia");
    const held = absorbed.reduce((sum, { health }) => sum + health, 0);

    expect(absorbed.length).toBeGreaterThan(0);
    expect(new Set(hitsOf(events, "blaze").map(({ who, foe }) => `${who} ${foe}`))).toEqual(
      new Set(["ana cashew"]),
    );
    expect(personOf(fight, "bia")).toMatchObject({ health: 100 });
    expect(personOf(fight, "ana").power).toBeGreaterThanOrEqual(held / 2);
  });
});

test("the cloak of embers holds the blow of a dummy, which does not fill the strongest move", () => {
  const barrier = { owner: "ana", health: 1000, steps: stepsIn(30) };
  const fight = gather([], { ...pointAhead(STRIKER, 0, 1), barrier });
  const events = run(fight, DUMMY_STRIKE.seconds);

  expect(eventsOf(events, "absorbed")).toHaveLength(1);
  expect(personOf(fight, "ana").power).toBe(0);
});
