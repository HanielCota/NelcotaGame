import {
  FALLING_SWORD,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  type MatchEvent,
  pointAhead,
  type SkillReach,
  SKY_SWORD,
  type StrikeKind,
} from "@nelcota/game";
import { Group } from "three";

import { createArrowRain, type ShownRain } from "./arrows/arrow-rain";
import { createFlyingArrowMaker, type ShownArrow } from "./arrows/flying-arrow";
import { createFrostNova } from "./arrows/frost-nova";
import type { CreateCharacter } from "./characters/cast";
import { createPeople, type People, type ShownPerson } from "./characters/people";
import type { Pose } from "./characters/pose";
import { Pool } from "./drawing/pool";
import { BURSTS } from "./effects/burst-kinds";
import { type Burst, createBursts } from "./effects/bursts";
import { createEnemies, type Enemies } from "./enemies/enemies";
import { type Splash, splashesOf } from "./enemies/splashes";
import type { ShownEnemy } from "./enemies/stance";
import { createNightVeil, LATE_SECONDS } from "./skills/night-veil";
import { createReachView, type Standing } from "./skills/reach/reach-view";
import { createSkySeal, type ShownSeal } from "./skills/sky-seal";
import { loadSkySword, type ShownSword, type SkySword } from "./skills/sky-sword";
import { createWindFunnel, type ShownWind } from "./skills/wind-funnel";
import { createClashStar } from "./strikes/clash-star";
import { createDummies, type ShownDummy } from "./training/dummies";
import type { GameCamera } from "./view/camera";

/** Everything of the fight at the moment of the picture. */
export interface ShownFight {
  player: Pose;
  friends: readonly ShownPerson[];
  dummies: readonly ShownDummy[];
  enemies: readonly ShownEnemy[];
  whirlwinds: readonly (ShownWind & { id: string })[];
  fallingSwords: readonly ShownSword[];
  arrows: readonly ShownArrow[];
  arrowRains: readonly ShownRain[];
  /** What happened since the last picture. */
  events: readonly MatchEvent[];
}

/** What a skill would touch, while the person still aims it. */
interface Aiming {
  reach: SkillReach | null;
  foes: readonly Standing[];
}

export interface FightView {
  object: Group;
  show: (fight: ShownFight, aiming: Aiming, seconds: number) => void;
}

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** Who draws the fight of one person: their camera feels the blows. */
interface Feeling {
  me: string;
  createCharacter: CreateCharacter;
  camera: GameCamera;
}

const STARS = 4; // that may shine at the same time
const NOVAS = 4; // one for each person of a room
const DUSTY_MOVES = new Set([
  "dodge",
  "dash",
  "whirlwind",
  "skySword",
  "leapShot",
  "sunShot",
  "quickShots",
  "iceVolley",
  "frostLeap",
]);

/** Seconds that the blade stays in what it hits. */
const BITES: Partial<Record<StrikeKind, number>> = {
  swing: 0.045,
  spin: 0.06,
  dash: 0.05,
  counter: 0.045,
  finish: 0.08,
};

/** They hurt again and again, or everybody at once, and so many lights would hide the fight. */
const QUIET_STRIKES: ReadonlySet<StrikeKind> = new Set([
  "whirlwind",
  "skySword",
  "arrowRain",
  "volleyArrow",
  "iceRain",
  "frostNova",
]);

/** The ones that the camera feels less, because they are the most common. */
const LIGHT_SHAKE = 0.18;
const SHAKE = 0.3;
const LIGHT_STRIKES: ReadonlySet<StrikeKind> = new Set(["swing", "arrow", "iceArrow"]);

/** What a blow that goes from one place to another leaves on its way. */
interface Trail {
  burst: Burst;
  height: number;
  /** From 0, where it started, to 1. */
  shares: readonly number[];
}

const NO_TRAIL: Trail = { burst: BURSTS.petals, height: 0, shares: [] };
const TRAILS: Partial<Record<StrikeKind, Trail>> = {
  dash: { burst: BURSTS.petals, height: 0.9, shares: [0.15, 0.5, 0.85] },
  counter: { burst: BURSTS.petals, height: 1, shares: [0.35, 0.8] },
};

/** Also when a wall stops it. */
const ARROW_SPARKS: readonly Splash[] = [{ burst: BURSTS.guardSparks, height: 1.4 }];
const ICE_SHARDS: readonly Splash[] = [{ burst: BURSTS.iceShards, height: 1.4 }];

/** The ground freezes at once. */
const FREEZING: readonly Splash[] = [
  { burst: BURSTS.frostDust, height: 0.2 },
  { burst: BURSTS.manyIceShards, height: 0.4 },
];

/** What each blow raises where it arrives. The ones without a line raise nothing. */
const LANDINGS: Partial<Record<StrikeKind, readonly Splash[]>> = {
  spin: [{ burst: BURSTS.spinDust, height: 0.12 }],
  finish: [
    { burst: BURSTS.perfectSparks, height: 1 },
    { burst: BURSTS.manyPetals, height: 0.9 },
  ],
  skySword: [
    { burst: BURSTS.skyDust, height: 0.25 },
    { burst: BURSTS.skyLight, height: 0.4 },
    { burst: BURSTS.manyPetals, height: 0.6 },
  ],
  arrow: ARROW_SPARKS,
  strongArrow: ARROW_SPARKS,
  leapArrow: ARROW_SPARKS,
  sunArrow: [
    { burst: BURSTS.perfectSparks, height: 1.4 },
    { burst: BURSTS.manyPetals, height: 0.9 },
  ],
  arrowRain: [{ burst: BURSTS.startDust, height: 0.15 }],
  iceArrow: ICE_SHARDS,
  strongIceArrow: ICE_SHARDS,
  volleyArrow: ICE_SHARDS,
  winterArrow: [
    { burst: BURSTS.skyLight, height: 1.4 },
    { burst: BURSTS.manyIceShards, height: 0.9 },
  ],
  iceRain: FREEZING,
  frostNova: FREEZING,
};

/** How strong the camera trembles when a blow arrives, even if it hits nobody. */
const LANDING_SHAKES: Partial<Record<StrikeKind, number>> = {
  dash: 0.35,
  counter: 0.45,
  finish: 0.8,
  skySword: 1,
  sunArrow: 0.8,
  winterArrow: 0.8,
  iceRain: 0.5,
  frostNova: 0.45,
};

const PARTING_HEIGHTS = [0.5, 1.2, 2, 2.8, 3.6];

/** Where the steel meets a blow: before the body, on the side that it comes from. */
const CLASH_METERS = 0.75;
const CLASH_HEIGHT = 1.35;

function between(from: GroundPoint, to: GroundPoint, share: number): GroundPoint {
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
}

/** The sparks, petals, lights and shakes that answer what happens in the match. */
class Reactions {
  readonly object = new Group();
  private readonly feeling: Feeling;
  private readonly people: People;
  private readonly dummies = createDummies();
  private readonly enemies: Enemies;
  private readonly bursts = createBursts();
  private readonly stars = Array.from({ length: STARS }, createClashStar);
  private nextStar = 0;
  private readonly novas = Array.from({ length: NOVAS }, createFrostNova);
  private nextNova = 0;
  /** Who was inside the ice in the last picture. */
  private readonly iced = new Set<string>();
  /** The winds that already raised dust and the swords that already came apart. */
  private readonly known = new Set<string>();

  constructor(feeling: Feeling, enemies: Enemies) {
    this.feeling = feeling;
    this.people = createPeople(feeling.createCharacter);
    this.enemies = enemies;
    this.object.add(this.dummies.object, enemies.object, this.bursts.object, this.people.object);
    this.object.add(...[...this.stars, ...this.novas].map(({ object }) => object));
  }

  show(fight: ShownFight, seconds: number): void {
    const { player, friends, events, dummies, enemies, whirlwinds, fallingSwords } = fight;

    this.people.show([{ ...player, id: this.feeling.me }, ...friends], seconds);
    this.dummies.show(dummies, seconds);
    this.enemies.show(enemies, player, seconds);
    this.bursts.show(seconds);

    for (const light of [...this.stars, ...this.novas]) {
      light.show(seconds);
    }

    for (const event of events) {
      this.react(event, [...dummies, ...enemies]);
      this.splash(event, enemies);
    }

    this.watch(whirlwinds, fallingSwords);
    this.breakIce(enemies);
  }

  private react(event: MatchEvent, foes: readonly (ShownDummy | ShownEnemy)[]): void {
    switch (event.kind) {
      case "started":
        this.start(event);
        break;
      case "landed":
        this.land(event);
        break;
      case "hit":
        this.hit(event);
        break;
      case "deflected":
        this.deflect(event, foes);
        break;
      case "hurt":
        this.throw(BURSTS.hitSparks, event, 1.1);
        this.feel(event.who, 0.6);
        this.people.find(event.who)?.flinch();
        break;
      case "fell":
        this.feel(event.who, 1);
        break;
      case "rose":
        break; // the camera goes there
      case "powerFull":
        break; // the button of the skill tells it
      default:
        break; // what the enemies do is in splash()
    }
  }

  private splash(event: MatchEvent, enemies: readonly ShownEnemy[]): void {
    const enemy = "foe" in event ? enemies.find(({ id }) => id === event.foe) : undefined;

    if (enemy === undefined || !("x" in event)) {
      return;
    }

    for (const { burst, height } of splashesOf(event, enemy)) {
      this.throw(burst, event, height);
    }
  }

  private start(event: EventOf<"started">): void {
    if (DUSTY_MOVES.has(event.move)) {
      this.throw(BURSTS.startDust, event, 0.15);
      this.throw(BURSTS.startLeaves, event, 0.2);
    }
  }

  private land({ who, strike, from, to }: EventOf<"landed">): void {
    const { burst, height, shares } = TRAILS[strike] ?? NO_TRAIL;

    for (const share of shares) {
      this.throw(burst, between(from, to, share), height);
    }

    for (const splash of LANDINGS[strike] ?? []) {
      this.throw(splash.burst, to, splash.height);
    }

    if (strike === "finish") {
      this.flash(to, { height: 0.9, size: 3, turn: 0.5 });
    }

    if (strike === "frostNova") {
      this.novas[this.nextNova]?.burst(to);
      this.nextNova = (this.nextNova + 1) % NOVAS;
    }

    this.feel(who, LANDING_SHAKES[strike] ?? 0);
  }

  private hit({ who, strike, foe, damage, from, x, z }: EventOf<"hit">): void {
    this.enemies.hit(foe);

    if (this.dummies.hit(foe, from, damage)) {
      this.throw(BURSTS.straw, { x, z }, 1.1);
    }

    if (QUIET_STRIKES.has(strike)) {
      return;
    }

    this.throw(BURSTS.hitSparks, { x, z }, 1.1);
    this.flash({ x, z }, { height: 1.15, size: 0.95, turn: damage });
    this.feel(who, LIGHT_STRIKES.has(strike) ? LIGHT_SHAKE : SHAKE);
    this.people.find(who)?.bite(BITES[strike] ?? 0);
  }

  private deflect(event: EventOf<"deflected">, foes: readonly (ShownDummy | ShownEnemy)[]): void {
    const { who, foe, isPerfect } = event;
    const striker = foes.find(({ id }) => id === foe) ?? event;
    const place = pointAhead(event, headingTo(event, striker), CLASH_METERS);

    this.throw(isPerfect ? BURSTS.perfectSparks : BURSTS.guardSparks, place, 1.25);
    this.flash(place, { height: CLASH_HEIGHT, size: isPerfect ? 2.7 : 1.7, turn: 0.12 });
    this.feel(who, isPerfect ? 0.7 : 0.4);
  }

  /** Things that begin or end between two events. */
  private watch(winds: ShownFight["whirlwinds"], swords: readonly ShownSword[]): void {
    const now = new Set([...winds, ...swords].map(({ id }) => id));

    for (const wind of winds.filter(({ id }) => !this.known.has(id))) {
      this.known.add(wind.id);
      this.throw(BURSTS.windDust, wind, 0.2);
    }

    for (const sword of swords.filter(({ id }) => !this.known.has(id))) {
      if (sword.seconds < FALLING_SWORD.partsAt) {
        continue;
      }

      this.known.add(sword.id);

      for (const height of PARTING_HEIGHTS) {
        this.throw(BURSTS.partingPetals, sword, height);
      }
    }

    for (const id of this.known) {
      if (!now.has(id)) {
        this.known.delete(id);
      }
    }
  }

  /** The pieces fly when somebody leaves the ice, alive or not. */
  private breakIce(enemies: readonly ShownEnemy[]): void {
    for (const enemy of enemies) {
      if (enemy.action.kind === "frozen") {
        this.iced.add(enemy.id);
        continue;
      }

      if (this.iced.delete(enemy.id)) {
        this.throw(BURSTS.manyIceShards, enemy, 0.8);
      }
    }
  }

  private throw(burst: Burst, { x, z }: GroundPoint, height: number): void {
    this.bursts.throw(burst, { x, y: floorHeightAt({ x, z }) + height, z });
  }

  private flash(place: GroundPoint, look: { height: number; size: number; turn: number }): void {
    this.stars[this.nextStar]?.flash(place, look);
    this.nextStar = (this.nextStar + 1) % STARS;
  }

  /** The camera shakes only with what its own person does or takes. */
  private feel(who: string, strength: number): void {
    if (who === this.feeling.me) {
      this.feeling.camera.shake(strength);
    }
  }
}

/** The seals of the swords, also of the ones that were not called yet, from the first gesture. */
function sealsOf({ player, friends, fallingSwords }: ShownFight, me: string): ShownSeal[] {
  const fallen = fallingSwords.map((sword) => ({ ...sword, gestureSeconds: Infinity }));
  const callers = [{ ...player, id: me }, ...friends].filter(
    ({ id }) => !fallen.some(({ owner }) => owner === id),
  );

  return [
    ...fallen,
    ...callers.flatMap(({ action, actionSeconds }) =>
      action.kind === "skySword" && actionSeconds <= SKY_SWORD.callsAt + LATE_SECONDS
        ? [{ ...action.target, gestureSeconds: actionSeconds, seconds: 0 }]
        : [],
    ),
  ];
}

/** Loads what the fight needs. What it gives draws the fight of one person, and what everybody called around. */
export async function loadFight(): Promise<(feeling: Feeling) => FightView> {
  const [createSkySword, enemies] = await Promise.all([loadSkySword(), createEnemies()]);

  return (feeling) => createFightView(feeling, enemies, createSkySword);
}

function createFightView(
  feeling: Feeling,
  enemies: Enemies,
  createSkySword: () => SkySword,
): FightView {
  const object = new Group();
  const reactions = new Reactions(feeling, enemies);
  const veil = createNightVeil();
  const reaches = createReachView();
  const winds = new Pool(object, createWindFunnel);
  const seals = new Pool(object, createSkySeal);
  const swords = new Pool(object, createSkySword);
  const arrows = new Pool(object, createFlyingArrowMaker());
  const rains = {
    arrowRain: new Pool(object, () => createArrowRain("arrowRain")),
    iceRain: new Pool(object, () => createArrowRain("iceRain")),
  };

  object.add(reactions.object, veil.object, reaches.object);

  return {
    object,
    show(fight, { reach, foes }, seconds) {
      reactions.show(fight, seconds);
      reaches.show(reach, fight.player, foes, seconds);
      veil.show(
        fight.player,
        fight.fallingSwords.filter(({ owner }) => owner === feeling.me),
      );
      winds.show(fight.whirlwinds, (drawing, wind) => {
        drawing.show(wind);
      });
      seals.show(sealsOf(fight, feeling.me), (drawing, seal) => {
        drawing.show(seal);
      });
      swords.show(fight.fallingSwords, (drawing, sword) => {
        drawing.show(sword);
      });
      arrows.show(fight.arrows, (drawing, arrow) => {
        drawing.show(arrow);
      });

      for (const [kind, pool] of Object.entries(rains)) {
        pool.show(
          fight.arrowRains.filter((rain) => rain.kind === kind),
          (drawing, rain) => {
            drawing.show(rain);
          },
        );
      }
    },
  };
}
