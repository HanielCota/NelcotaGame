import {
  ATTACKS,
  clamp,
  ENEMIES,
  type EnemyKind,
  FALLING_SWORD,
  type GroundPoint,
  type MatchEvent,
  metersBetween,
  RITUAL,
  type StrikeKind,
} from "@nelcota/game";

import type { Cue, HeardMatch } from "./cue";
import type { EffectName } from "./mixer/sound-files";

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** Somebody else is hurt, which matters less than the own wounds. */
const FRIEND_SHARE = 0.5;

const GEYSER_SHARE = 0.45;

/** The third dart comes again and again, and the hole beats four times. */
const NOVA_SHARE = 0.35;
const PULSE_SHARE = 0.5;

/** The boss falls first, and only then the band plays. */
const NEWS_WAIT_SECONDS = 0.9;
const COIN_WAIT_SECONDS = 0.12;

/** Wood answers again and again, and is never as loud as somebody. */
const BARK_SHARE = 0.6;
/** The blood takes this long to get to who drinks it, as in the drawing. */
const BLOOD_WAIT_SECONDS = 0.45;
const SMALL_DRINK_SHARE = 0.4;

/** From here on, a sound comes from the side as much as it can. */
const FULL_SIDE_METERS = 12;
const WIDEST_SIDE = 0.7;
const HALF_VOLUME_METERS = 14;

/** What each blow does when it takes somebody. Null when the landing already says it. */
const HIT_SOUNDS: Record<StrikeKind, { name: EffectName; share: number } | null> = {
  swing: { name: "hit", share: 1 },
  spin: { name: "hit", share: 1 },
  dash: { name: "hit", share: 1 },
  counter: { name: "hit", share: 1 },
  finish: { name: "hit", share: 1 },
  whirlwind: { name: "hit", share: 0.45 }, // it hits many, many times
  skySword: null,
  iceArrow: { name: "iceHit", share: 0.8 },
  strongIceArrow: { name: "iceHit", share: 1 },
  volleyArrow: { name: "iceHit", share: 0.5 },
  winterArrow: { name: "iceBreak", share: 1 },
  iceRain: null,
  frostNova: null,
  ember: null, // it hurts again and again
  thunder: null,
  cleave: { name: "hit", share: 1 },
  reap: { name: "hit", share: 1 },
  thrownAxe: { name: "hit", share: 0.8 },
  batPounce: { name: "hit", share: 1 },
  batBite: { name: "hit", share: 0.35 },
  nightfall: { name: "hit", share: 0.6 },
  bleeding: null,
  astralDart: { name: "starHit", share: 1 },
  strongDart: { name: "starHit", share: 1 },
  darkNova: null,
  starCrystal: { name: "starHit", share: 0.7 },
  lunarSeal: null,
  shardBreak: { name: "iceBreak", share: 0.45 },
  lastShard: { name: "iceBreak", share: 1 },
  abyssFire: null, // it hurts again and again
  riftPulse: null,
  riftImplosion: null, // it sounds where it lands
  eclipseBeam: null, // the voice of the beam is in its move
  eclipseBurst: null,
  spark: { name: "hit", share: 0.5 },
  strongSpark: { name: "hit", share: 0.8 },
  hearth: null, // it hurts again and again
  flameLane: { name: "hit", share: 0.8 },
  lavaMeteor: null, // it sounds where it lands
  lava: null,
  blaze: null,
  paperStar: { name: "hit", share: 0.35 }, // up to seven together
  butterflyBurst: null, // the explosions sound where they land
  origamiBurst: null,
  burialBurst: null,
  sheetDance: { name: "hit", share: 0.7 },
  cloneBurst: null,
  bombBurst: null,
  oceanBlast: null,
  oceanEnd: null,
  nobleCut: { name: "hit", share: 1 },
  nobleFinish: { name: "hit", share: 1 },
  whiteRay: { name: "starHit", share: 1 },
  leafWave: { name: "hit", share: 0.6 },
  seaWave: { name: "hit", share: 0.8 },
  floatingBlade: { name: "hit", share: 0.9 },
  leafSwarm: { name: "hit", share: 0.25 }, // five times in each second
  leafStorm: { name: "hit", share: 0.3 },
  conjuredCut: { name: "hit", share: 1 },
  lightPrison: null,
  celestialBlast: null,
  extermination: { name: "hit", share: 0.35 },
  crucifixion: null,
  execution: { name: "hit", share: 1 },
  sentence: { name: "hit", share: 0.7 },
  finalCut: null,
  stormCut: { name: "hit", share: 0.9 },
  stormFinish: { name: "hit", share: 1 },
  goldenCut: { name: "starHit", share: 0.35 },
  markedDagger: { name: "starHit", share: 0.9 },
  thunderTop: { name: "hit", share: 1 },
  heavyTop: { name: "hit", share: 1 },
  greatTop: null, // it sounds where it lands
  markJump: { name: "hit", share: 1 },
  absoluteJump: null,
  stormReturn: null,
  stormExecution: { name: "hit", share: 1 },
  stormBurst: null,
  massacre: { name: "hit", share: 0.8 },
  stormAnswer: { name: "counterCut", share: 0.8 },
  stormCage: { name: "starHit", share: 0.3 }, // twice in each second
  judgementCut: { name: "starHit", share: 0.3 }, // twenty times in one second
  judgement: null,
};

/** The sounds that are always the same, and come from where the thing happened. */
const PLACED_SOUNDS = {
  branchShaken: "branchShake",
  enemyLanded: "enemyLand",
  enraged: "bossAngry",
  healed: "heal",
  blocked: "deflect",
  rockBroken: "blast",
  absorbed: "deflect",
  mended: "heal",
  drank: "heal",
  fell: "heroFall",
  blessed: "blessed",
  rose: "blessed",
} as const satisfies Partial<Record<MatchEvent["kind"], EffectName>>;

function isPlaced(event: MatchEvent): event is EventOf<keyof typeof PLACED_SOUNDS> {
  return Object.hasOwn(PLACED_SOUNDS, event.kind);
}

/** What sounds where a blow lands, also when it hits nobody. */
const LANDING_SOUNDS: Partial<Readonly<Record<StrikeKind, Pick<Cue, "name" | "share">>>> = {
  iceRain: { name: "iceFreeze" },
  frostNova: { name: "iceFreeze" },
  thunder: { name: "thunder" },
  lunarSeal: { name: "moonClose" },
  riftPulse: { name: "moonClose", share: PULSE_SHARE },
  riftImplosion: { name: "eclipseBurst", share: NOVA_SHARE },
  darkNova: { name: "eclipseBurst", share: NOVA_SHARE },
  eclipseBurst: { name: "eclipseBurst" },
  lavaMeteor: { name: "bossBlast" },
  butterflyBurst: { name: "blast", share: 0.22 }, // twelve of them, almost together
  origamiBurst: { name: "blast", share: 0.3 },
  burialBurst: { name: "bossBlast", share: 0.8 },
  cloneBurst: { name: "blast", share: 0.8 },
  bombBurst: { name: "blast", share: 0.6 },
  oceanBlast: { name: "blast", share: 0.25 },
  oceanEnd: { name: "bossBlast" },
  lightPrison: { name: "moonClose" },
  crucifixion: { name: "moonClose" },
  celestialBlast: { name: "eclipseBurst", share: 0.7 },
  sentence: { name: "skyLand", share: 0.4 },
  finalCut: { name: "bossBlast" },
  thunderTop: { name: "thunder", share: 0.45 },
  heavyTop: { name: "thunder", share: 0.8 },
  greatTop: { name: "bossBlast" },
  absoluteJump: { name: "thunder", share: 0.4 },
  stormReturn: { name: "thunder", share: 0.5 },
  stormBurst: { name: "thunder", share: 0.7 },
  judgement: { name: "bossBlast" },
};

function cuesOfLanding({ strike, to: spot }: EventOf<"landed">): Cue[] {
  switch (strike) {
    case "skySword":
      return [
        { name: "skyLand", spot },
        {
          name: "skyPart",
          spot,
          waitSeconds: FALLING_SWORD.partsAt - FALLING_SWORD.landsAt,
        },
      ];
    case "finish":
      return [{ name: "counterFinish", spot }];
    default: {
      const sound = LANDING_SOUNDS[strike];

      return sound === undefined ? [] : [{ ...sound, spot }]; // the move that opened the blade already sounds
    }
  }
}

function cuesOfHit({ strike, x, z }: EventOf<"hit">, enemy: EnemyKind | null): Cue[] {
  const sound = HIT_SOUNDS[strike];

  if (sound === null) {
    return [];
  }

  const isHeavy = sound.name === "hit" && enemy !== null && ENEMIES[enemy].isBoss;

  return [{ ...sound, name: isHeavy ? "bossHit" : sound.name, spot: { x, z } }];
}

function cuesOfDefeat({ enemy, coins, x, z }: EventOf<"defeated">): Cue[] {
  // The guests of the ritual give no coins.
  const coin: Cue[] = coins === 0 ? [] : [{ name: "coin", waitSeconds: COIN_WAIT_SECONDS }];

  if (!ENEMIES[enemy].isBoss) {
    return [{ name: "cashewDefeated", spot: { x, z } }, ...coin];
  }

  return [
    { name: "bossDefeated", spot: { x, z } },
    { name: "questDone", waitSeconds: NEWS_WAIT_SECONDS },
    ...coin,
  ];
}

/** The bound trees and the altar. Null for everything else. */
function cuesOfRitual(event: MatchEvent): Cue[] | null {
  switch (event.kind) {
    case "barkStruck":
      return [{ name: event.isCracked ? "hit" : "deflect", share: BARK_SHARE, spot: event }];
    case "treeFreed":
      return [
        { name: "blast", spot: event },
        { name: "blessed", spot: event },
      ];
    // The sun calls, the great tree shakes and, at the end, the last boss roars in it.
    case "sunFilled":
      return [
        { name: "skyCall", spot: event },
        { name: "branchShake", spot: event, waitSeconds: RITUAL.wakingSeconds / 2 },
        { name: "bossAngry", spot: event, waitSeconds: RITUAL.wakingSeconds },
      ];
    default:
      return null;
  }
}

function isLoud(enemy: EnemyKind | null): boolean {
  return enemy !== null && (ENEMIES[enemy].isBoss || enemy === "bombCashew");
}

/** Up to six pools burst together, and all of them at full volume would hurt. */
function loudnessOf({ attack }: EventOf<"blast">): number {
  return attack !== null && "needsMud" in ATTACKS[attack] ? GEYSER_SHARE : 1;
}

/** Who is already whole drinks without a sound. */
function cuesOfDrink({ health, isOpening, sources, x, z }: EventOf<"fed">): Cue[] {
  if (health === 0) {
    return [];
  }

  const share = isOpening ? 1 : SMALL_DRINK_SHARE;
  const waitSeconds = sources.length === 0 ? 0 : BLOOD_WAIT_SECONDS;

  return [{ name: "heal", spot: { x, z }, share, waitSeconds }];
}

function cuesOfWho(event: MatchEvent, me: string): Cue[] {
  switch (event.kind) {
    case "deflected":
      return [{ name: event.isPerfect ? "deflectPerfect" : "deflect", spot: event }];
    case "hurt":
      return [{ name: "heroHurt", spot: event, share: event.who === me ? 1 : FRIEND_SHARE }];
    case "fed":
      return cuesOfDrink(event);
    case "powerFull":
      return event.who === me ? [{ name: "powerFull" }] : [];
    default:
      return [];
  }
}

/** Null for a dummy, and for what is not about an enemy. */
function kindOf(event: MatchEvent, { enemies }: HeardMatch): EnemyKind | null {
  return "foe" in event ? (enemies.find(({ id }) => id === event.foe)?.kind ?? null) : null;
}

function cuesFor(event: MatchEvent, match: HeardMatch, me: string): Cue[] {
  if (isPlaced(event)) {
    return [{ name: PLACED_SOUNDS[event.kind], spot: event }];
  }

  const ritual = cuesOfRitual(event);

  if (ritual !== null) {
    return ritual;
  }

  const enemy = kindOf(event, match);

  switch (event.kind) {
    case "landed":
      return cuesOfLanding(event);
    case "hit":
      return cuesOfHit(event, enemy);
    case "defeated":
      return cuesOfDefeat(event);
    case "blast":
      return [
        { name: isLoud(enemy) ? "bossBlast" : "blast", spot: event, share: loudnessOf(event) },
      ];
    default:
      return cuesOfWho(event, me);
  }
}

/** What the events of a match sound like. The moves of the bodies are in `moves.ts`. */
export function chooseCues(match: HeardMatch, me: string): Cue[] {
  const cues = match.events.flatMap((event) => cuesFor(event, match, me));
  const spot = match.laugh ?? null;

  return spot === null ? cues : [...cues, { name: "riquinhoLaugh", spot }];
}

/** How a spot of the world is heard from where somebody is. The camera never turns, so the east is on the right. */
export function hearFrom(
  ear: GroundPoint,
  spot: GroundPoint,
): { readonly side: number; readonly share: number } {
  const meters = metersBetween(ear, spot);

  return {
    side: clamp((spot.x - ear.x) / FULL_SIDE_METERS, -1, 1) * WIDEST_SIDE,
    share: 1 / (1 + (meters / HALF_VOLUME_METERS) ** 2),
  };
}
