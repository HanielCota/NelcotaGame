import { type Blessing, NO_GIFTS } from "../blessings/blessings";
import { isPast } from "../combat/action";
import { isBlazing } from "../combat/bonfire/blaze";
import { FROST_LEAP, ICE_VOLLEY } from "../combat/bow/ice-skills";
import { isSealed, MOON_SEAL } from "../combat/eclipse/moon-seal";
import { UMBRAL_RIFT } from "../combat/eclipse/umbral-rift";
import { DRAWING } from "../combat/engraving/beasts/drawing";
import { OX_RIDE } from "../combat/engraving/engraving-skills";
import { CALM_STORM } from "../combat/storm/storm-form";
import { THUNDER_TOP } from "../combat/storm/storm-skills";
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

/** Two skills more than what a jump takes. */
const JUMP_STAMINA = 60;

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

/** The closest drawing of his that nobody is on, or null. */
function drawingOf({ called }: Fight, player: Player): GroundPoint | null {
  return (
    called.drawings
      .filter((drawing) => metersBetween(drawing, player) > DRAWING.stepReach)
      .toSorted((one, other) => metersBetween(one, player) - metersBetween(other, player))[0] ??
    null
  );
}

/**
 * He walks to his drawings while they are there. The ox only runs until it goes through the boss, and
 * then he jumps off.
 */
function planOfNiri(player: Player, boss: Enemy, fight: Fight): Plan {
  const { action } = player;

  if (action.kind === "oxRide") {
    return { walk: STANDING.walk, wants: isPast(action, OX_RIDE.readyAt) ? ["dash"] : [] };
  }

  const drawing = drawingOf(fight, player);
  const walk =
    drawing === null
      ? comeTo(player, boss, CLOSE)
      : pointAhead({ x: 0, z: 0 }, headingTo(player, drawing), 1);

  return { walk, wants: ["skySword", "whirlwind", "dash", "parry", "swing"] };
}

/** The katana has nothing ready any more, and the leaves have. */
function mustRelease({ waits, form }: Player): boolean {
  return waits.dash > 0 && waits.whirlwind > 0 && form?.resting.dash === 0;
}

/** What he asks for in each stage, besides the attack. The last ones open near the end of the others. */
function leafWants(player: Player): readonly Want[] {
  const { form } = player;
  const left = form?.steps ?? 0;

  switch (form?.stage) {
    case "leaves":
      return ["dash", "skySword", "form"];
    case "garden":
      return ["dash", "parry", "whirlwind", ...(left < stepsIn(4) ? (["form"] as const) : [])];
    case "arena":
      return ["dash", ...(left < stepsIn(3) ? (["skySword"] as const) : []), "parry", "whirlwind"];
    default:
      return ["dash", "skySword", "whirlwind", ...(mustRelease(player) ? (["form"] as const) : [])];
  }
}

/** The leaves stay on the boss until something else is ready. A second press would call them back. */
function planOfCaetano(player: Player, boss: Enemy): Plan {
  const isControlling = player.action.kind === "leafControl";
  const wants = leafWants(player);

  return {
    walk: comeTo(player, boss, CLOSE),
    wants: isControlling ? wants.filter((want) => want !== "whirlwind") : [...wants, "swing"],
  };
}

/** A jump is worth it when it bursts, and in his usual form while there is breath for the skills. */
function mustJump({ storm, stamina }: Player, boss: Enemy): boolean {
  const isMarked = storm?.marks.some(({ foe }) => foe === boss.id) === true;
  const isAscended = (storm?.ascendedSteps ?? 0) > 0;

  return isMarked && (isAscended ? storm?.burstWait === 0 : stamina > JUMP_STAMINA);
}

/** Another press would let the top go before it is as strong as it gets. */
function isTopGrowing({ storm }: Player): boolean {
  return (
    storm !== null &&
    storm.ascendedSteps === 0 &&
    storm.topSteps !== null &&
    storm.topSteps < stepsIn(THUNDER_TOP.stages[2].after)
  );
}

/** The top grows in his hand until it is as strong as it gets. The daggers are marks to go to. */
function planOfRaizen(player: Player, boss: Enemy): Plan {
  const { ascendedSteps, marks } = player.storm ?? CALM_STORM;
  const isMarked = marks.some(({ foe }) => foe === boss.id);

  return {
    walk: comeTo(player, boss, CLOSE),
    wants: [
      ...(ascendedSteps < stepsIn(1) ? (["skySword"] as const) : []),
      isMarked ? "form" : "whirlwind",
      ...(isTopGrowing(player) ? [] : (["dash"] as const)),
      ...(mustJump(player, boss) ? (["parry"] as const) : []),
      "swing",
    ],
  };
}

function planOf(player: Player, boss: Enemy, fight: Fight): Plan {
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
    case "engraver":
      return planOfNiri(player, boss, fight);
    case "leafSwordsman":
      return planOfCaetano(player, boss);
    case "stormRunner":
      return planOfRaizen(player, boss);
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
  return hero === "iceArcher" || hero === "bonfireMage";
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

    const { walk, wants } = planOf(player, boss, fight);

    fight.wish("ana", {
      ...STANDING,
      walk,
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
