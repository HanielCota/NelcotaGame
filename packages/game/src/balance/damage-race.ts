import { type Blessing, NO_GIFTS } from "../blessings/blessings";
import { isPast } from "../combat/action";
import { isBlazing } from "../combat/bonfire/blaze";
import { FROST_LEAP, ICE_VOLLEY } from "../combat/bow/ice-skills";
import { isSealed, MOON_SEAL } from "../combat/eclipse/moon-seal";
import { UMBRAL_RIFT } from "../combat/eclipse/umbral-rift";
import type { Levels } from "../combat/upgrades";
import { type Enemy, hangEnemy } from "../enemies/enemy";
import { Horde } from "../enemies/horde";
import { Fight } from "../fight";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../geometry/shapes";
import { PLACES } from "../map/places";
import { STANDING, type Want } from "../players/command";
import type { HeroKind } from "../players/hero";
import { placePlayer, type Player, POWER_TO_FILL } from "../players/player";
import { stepsIn } from "../time";

/**
 * How much each hero hurts one boss that stands still and does not strike back, for who uses every
 * move as soon as it is ready. It is the same fight for all of them, so the numbers may be compared.
 */
export interface Race {
  readonly hero: HeroKind;
  readonly seconds: number;
  readonly levels: Levels;
  readonly taken: readonly Blessing[];
}

const HERE = PLACES.stoneCircle;
const HEALTH = 1_000_000;
const SEED = 7;
const QUARTER = Math.PI / 2;

/** From the skin of the boss to where each one fights. */
const CLOSE = 1.2;
const FAR = 5;

/** The mage only calls the black sun on a seal that is still there when the beam arrives. */
const BEAM_NEEDS_STEPS = stepsIn(MOON_SEAL.seconds - 2.9);

function placeBoss(): Enemy {
  const fruit = hangEnemy({
    id: "boss",
    kind: "stoneCashew",
    phase: 1,
    home: HERE,
    perch: { ...HERE, height: 2 },
    heading: 0,
  });

  return { ...fruit, height: 0, health: HEALTH, action: { kind: "rest", steps: 0 } };
}

/** It never moves, strikes or falls. */
function holdBoss(fight: Fight): Enemy {
  const [boss] = fight.enemies;

  if (boss === undefined) {
    throw new Error("The race has no boss.");
  }

  return Object.assign(boss, {
    ...HERE,
    health: HEALTH,
    height: 0,
    action: { kind: "rest", steps: 0 },
  });
}

/** The way to a place that is this many meters from the skin of the boss. */
function comeTo(player: Player, boss: Enemy, meters: number): GroundPoint {
  const isFar = metersBetween(player, boss) - boss.radius > meters;

  return isFar ? pointAhead({ x: 0, z: 0 }, headingTo(player, boss), 1) : STANDING.walk;
}

/** Around the boss, to the next side that still has its shard. */
function walkAround(player: Player, boss: Enemy): GroundPoint {
  const shards = boss.seal?.kind === "moon" ? boss.seal.shards : [];
  const side = (Math.round(headingTo(boss, player) / QUARTER) + 4) % 4;

  if (shards.length === 0 || shards.includes(side)) {
    return comeTo(player, boss, CLOSE);
  }

  const lean = metersBetween(player, boss) - boss.radius > CLOSE ? QUARTER / 2 : QUARTER;

  return pointAhead({ x: 0, z: 0 }, headingTo(player, boss) + lean, 1);
}

interface Plan {
  readonly walk: GroundPoint;
  readonly wants: readonly Want[];
  readonly isHolding?: boolean;
}

function planOfMage(player: Player, boss: Enemy): Plan {
  const steps = isSealed(boss) ? boss.seal.steps : 0;
  const isInRift = metersBetween(player, boss) - boss.radius <= UMBRAL_RIFT.reach * 0.8;

  return {
    walk: walkAround(player, boss),
    wants: [
      ...(steps > BEAM_NEEDS_STEPS ? (["skySword"] as const) : []),
      "whirlwind",
      ...(steps > 0 ? (["dash"] as const) : []),
      ...(isInRift ? (["parry"] as const) : []),
      "swing",
    ],
  };
}

/** Another skill would throw away the arrows that did not leave the bow yet. */
function planOfArcher({ action, ...player }: Player, boss: Enemy): Plan {
  const isShootingMany = action.kind === "iceVolley" && !isPast(action, ICE_VOLLEY.restsAt);
  const isClose = metersBetween(player, boss) - boss.radius <= FROST_LEAP.reach;
  const skills = ["skySword", "whirlwind", "dash", "swing"] as const;

  return {
    walk: comeTo({ action, ...player }, boss, FAR),
    wants: isShootingMany ? [] : [...skills, ...(isClose ? (["parry"] as const) : [])],
  };
}

/** The tongue of fire waits for somebody who burns, and the cloak only when nothing else is ready. */
function planOfBonfire(player: Player, boss: Enemy): Plan {
  const skills = [
    "skySword",
    "whirlwind",
    ...(isBlazing(boss) ? (["dash"] as const) : []),
  ] as const;

  return { walk: comeTo(player, boss, FAR), wants: [...skills, "swing"] };
}

/** He holds the stone for as long as it takes to slam it three times. */
function planOfNiri(player: Player, boss: Enemy): Plan {
  const { action } = player;
  const isHolding = action.kind === "levitation" && !(action.slams === 3 && isPast(action, 2));

  return {
    walk: comeTo(player, boss, FAR),
    isHolding,
    wants: ["skySword", "whirlwind", "dash", "swing"],
  };
}

function planOf(player: Player, boss: Enemy): Plan {
  switch (player.hero) {
    case "eclipseMage":
      return planOfMage(player, boss);
    case "bonfireMage":
      return planOfBonfire(player, boss);
    case "iceArcher":
      return planOfArcher(player, boss);
    case "vampireMaid":
      return {
        walk: comeTo(player, boss, CLOSE),
        wants: ["skySword", "parry", "whirlwind", "dash", "swing"],
      };
    case "gravityMage":
      return planOfNiri(player, boss);
    default:
      // Her guard needs a blow to answer, and this boss gives none.
      return {
        walk: comeTo(player, boss, CLOSE),
        wants: ["skySword", "whirlwind", "dash", "swing"],
      };
  }
}

/** Asking again for a move that still waits may call it back, as it happens with the whirlwind. */
function isReady({ waits }: Player, want: Want): boolean {
  const left: Readonly<Record<Want, number>> = { swing: 0, skySword: 0, ...waits };

  return left[want] === 0;
}

function isFarFighter(hero: HeroKind): boolean {
  return hero === "iceArcher" || hero === "bonfireMage" || hero === "gravityMage";
}

/** The damage of each second, from full power to the end of the race. */
export function damagePerSecond({ hero, seconds, levels, taken }: Race): number {
  const fight = new Fight(1, new Horde([placeBoss()]), SEED);
  const start = pointAhead(HERE, 0, isFarFighter(hero) ? FAR + 1 : CLOSE + 1);
  const gifts = { ...NO_GIFTS, taken };

  fight.place("ana", {
    ...placePlayer(start, { hero, levels, gifts }),
    heading: Math.PI,
    power: POWER_TO_FILL[hero],
  });

  let damage = 0;

  for (let step = 0; step < stepsIn(seconds); step += 1) {
    const boss = holdBoss(fight);
    const player = fight.players.get("ana");

    if (player === undefined) {
      throw new Error("Ana left the race.");
    }

    const { walk, wants, isHolding = false } = planOf(player, boss);

    fight.wish("ana", {
      ...STANDING,
      walk,
      isHolding,
      target: HERE,
      lockedOn: boss.id,
      wants: wants.filter((want) => isReady(player, want)),
    });

    for (const event of fight.step()) {
      damage += event.kind === "hit" ? event.damage : 0;
    }
  }

  return damage / seconds;
}
