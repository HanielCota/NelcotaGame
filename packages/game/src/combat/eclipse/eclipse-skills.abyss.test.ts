import { describe, expect, test } from "bun:test";

import { pointAhead } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { ARROWS } from "../bow/arrow-kinds";
import { ABYSS_FIRE } from "./crystals";
import { DARK_NOVA } from "./dark-nova";
import { CONSTELLATION, DART, TOTAL_ECLIPSE } from "./eclipse-skills";
import { headingOfShard, newSeal, SHARDS } from "./moon-seal";
import {
  enemyOf,
  foesOf,
  HERE,
  hitsOf,
  hold,
  landingsOf,
  meet,
  playerOf,
  press,
  run,
  SEALED,
  stand,
  standAt,
} from "./test-mage";
import { UMBRAL_RIFT } from "./umbral-rift";

const COMBO_SECONDS = DART.seconds * 3;

describe("the third dart", () => {
  test("is stronger, and also hurts who is around the one that it hits", () => {
    const south = pointAhead(HERE, 0, 4);
    const fight = meet([
      standAt("enemy-0", "greenNut", south, {}),
      standAt("enemy-1", "greenNut", { ...south, x: south.x + DARK_NOVA.reach }, {}),
      standAt("enemy-2", "greenNut", { ...south, x: south.x + DARK_NOVA.reach * 3 }, {}),
    ]);
    const events = hold(fight, COMBO_SECONDS, { target: enemyOf(fight) });

    expect(foesOf(events, "astralDart")).toEqual(["enemy-0", "enemy-0"]);
    expect(hitsOf(events, "strongDart").map(({ damage }) => damage)).toEqual([
      ARROWS.strongDart.damage,
    ]);
    expect(foesOf(events, "darkNova")).toEqual(["enemy-1"]);
  });

  test("comes only when the ones before it were right before", () => {
    const fight = meet([stand(4)]);
    const throwOne = (): void => {
      press(fight, "swing", DART.seconds + 1);
    };

    throwOne();
    throwOne();

    expect(foesOf(press(fight, "swing", 0.5), "strongDart")).toEqual([]);
  });
});

/** The mage on one side of a sealed boss, throwing one dart at it. */
function throwFrom(side: number, shards: readonly number[]): ReturnType<typeof press> {
  const seal = { ...SEALED.seal, shards };
  const boss = standAt("enemy-0", "stoneCashew", HERE, { seal });
  const fight = meet([boss], pointAhead(HERE, headingOfShard(side), 4));

  return press(fight, "swing", 0.5, { target: HERE });
}

describe("the shards of a seal", () => {
  test("a common enemy has one, and a boss has one on each side", () => {
    expect(newSeal({ kind: "cashew" }).shards).toHaveLength(1);
    expect(newSeal({ kind: "stoneCashew" }).shards).toHaveLength(4);
    expect(newSeal({ kind: "kingCashew" }).shards).toHaveLength(4);
  });

  test.each([0, 1, 2, 3])("a dart breaks the one of the side %i, where it comes from", (side) => {
    const rest = [0, 1, 2, 3].filter((other) => other !== side);

    expect(foesOf(throwFrom(side, [side, ...rest]), "shardBreak")).toEqual(["enemy-0"]);
    expect(foesOf(throwFrom(side, rest), "shardBreak")).toEqual([]);
  });

  test("a second dart of the same side finds nothing, and the seal stays", () => {
    const fight = meet([stand(4, SEALED)]);
    const events = hold(fight, DART.seconds * 2, { target: enemyOf(fight) });

    expect(foesOf(events, "shardBreak")).toHaveLength(1);
    expect(enemyOf(fight).seal).toMatchObject({ kind: "moon", shards: [0, 1, 3] });
  });

  test("each one hurts more than the one before, and the fourth is the strongest", () => {
    const strikes = [[2, 0, 1, 3], [2, 0, 1], [2, 0], [2]].flatMap((shards) =>
      throwFrom(2, shards)
        .filter((event) => event.kind === "hit")
        .filter(({ strike }) => strike !== "astralDart")
        .map(({ strike, damage }) => [strike, damage]),
    );

    expect(strikes).toEqual([
      ["shardBreak", SHARDS.bossDamage[0]],
      ["shardBreak", SHARDS.bossDamage[1]],
      ["shardBreak", SHARDS.bossDamage[2]],
      ["lastShard", SHARDS.bossDamage[3]],
    ]);
  });

  test("the only one of a common enemy breaks from any side", () => {
    const seal = newSeal({ kind: "shieldCashew" });
    const nut = standAt("enemy-0", "greenNut", HERE, { seal });
    const fight = meet([nut], pointAhead(HERE, headingOfShard(3), 4));
    const events = press(fight, "swing", 0.5, { target: HERE });

    expect(hitsOf(events, "shardBreak").map(({ damage }) => damage)).toEqual([SHARDS.damage]);
  });

  test("the crystals break none", () => {
    const fight = meet([stand(5, SEALED)]);

    press(fight, "dash", 1.6);

    expect(enemyOf(fight).seal?.shards).toHaveLength(4);
  });
});

describe("the fire of the crystals", () => {
  test("goes on hurting after the last one, and the five make only one fire", () => {
    const fight = meet([stand(5, SEALED)]);
    const crystals = press(fight, "dash", CONSTELLATION.restsAt + 0.3);
    const fire = run(fight, ABYSS_FIRE.seconds + 1);

    expect(foesOf(crystals, "starCrystal")).toHaveLength(CONSTELLATION.crystals);
    expect(hitsOf([...crystals, ...fire], "abyssFire").map(({ damage }) => damage)).toEqual(
      Array.from({ length: 3 }, () => ABYSS_FIRE.damage),
    );
    expect(enemyOf(fight).burnSteps).toBe(0);
  });

  test("another one starts its time again, and does not hurt twice at once", () => {
    const lit = { burnSteps: stepsIn(0.2), burntBy: "ana" };
    const fight = meet([stand(3, { ...SEALED, ...lit })]);
    const events = press(fight, "dash", CONSTELLATION.startsAt + 0.2);

    expect(foesOf(events, "abyssFire").length).toBeLessThanOrEqual(1);
    expect(enemyOf(fight).burnSteps).toBeGreaterThan(stepsIn(1));
  });
});

describe("the most that each move takes", () => {
  const sumOf = (events: ReturnType<typeof run>): number =>
    events.filter((event) => event.kind === "hit").reduce((sum, { damage }) => sum + damage, 0);

  test("the five fires and their burn take 109", () => {
    const fight = meet([stand(5, SEALED)]);

    expect(sumOf(press(fight, "dash", 4))).toBe(109);
  });

  test("the four shards take 60, the rift 36", () => {
    const { pulses, damage, implosionDamage } = UMBRAL_RIFT;

    expect(SHARDS.bossDamage.reduce((sum, shard) => sum + shard, 0)).toBe(60);
    expect(pulses * damage + implosionDamage).toBe(36);
  });

  test("the eclipse takes 282 of who has a seal", () => {
    const { pulses, damage, burstDamage } = TOTAL_ECLIPSE;

    expect(pulses * damage + burstDamage).toBe(282);
  });
});

describe("the umbral rift", () => {
  const { pulses, secondsPerPulse, closingSeconds, damage, implosionDamage } = UMBRAL_RIFT;
  const lastPulseAt = pulses * secondsPerPulse;
  const away = { walk: { x: 0, z: -1 } };

  test("opens where she was, and hurts who is inside with four pulses", () => {
    const fight = meet([stand(2), stand(6, {}, 0, "enemy-1")]);
    const events = press(fight, "parry", lastPulseAt + 0.1, away);

    expect(fight.called.umbralRifts[0]).toMatchObject({ x: HERE.x, z: HERE.z });
    expect(landingsOf(events, "riftPulse")).toHaveLength(pulses);
    expect(hitsOf(events, "riftPulse").map((hit) => [hit.foe, hit.damage])).toEqual(
      Array.from({ length: pulses }, () => ["enemy-0", damage]),
    );

    const end = run(fight, closingSeconds + 0.1);

    expect(hitsOf(end, "riftPulse")).toEqual([]);
    expect(hitsOf(end, "riftImplosion").map((hit) => [hit.foe, hit.damage])).toEqual([
      ["enemy-0", implosionDamage],
    ]);
    expect(fight.called.umbralRifts).toEqual([]);
  });

  test("pulls who is common, and neither a boss nor who is far", () => {
    const nut = standAt("enemy-1", "greenNut", { x: HERE.x + 2, z: HERE.z }, {});
    const far = standAt("enemy-2", "greenNut", { x: HERE.x + 5, z: HERE.z }, {});
    const fight = meet([stand(2), nut, far]);
    const boss = enemyOf(fight).z;

    press(fight, "parry", 0.6, away);

    expect(enemyOf(fight, "enemy-1").x).toBeLessThan(nut.x - 0.8);
    expect(enemyOf(fight, "enemy-2").x).toBe(far.x);
    expect(enemyOf(fight).z).toBe(boss);
  });

  test("leaves her free to go on fighting", () => {
    const fight = meet([stand(2)]);

    press(fight, "parry", 0.45, away);
    press(fight, "swing", 0.05);

    expect(playerOf(fight).action.kind).toBe("astralDart");
  });
});
