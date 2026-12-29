import {
  FALLING_SWORD,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  type MatchEvent,
  pointAhead,
  type SkillReach,
  SKY_SWORD,
} from "@nelcota/game";
import { Group } from "three";

import { createFriends, type Friends, type ShownFriend } from "./characters/friends";
import type { Character } from "./characters/heroine";
import type { Pose } from "./characters/pose";
import { Pool } from "./drawing/pool";
import { BURSTS } from "./effects/burst-kinds";
import { type Burst, createBursts } from "./effects/bursts";
import { createEnemies, type Enemies } from "./enemies/enemies";
import { splashesOf } from "./enemies/splashes";
import type { ShownEnemy } from "./enemies/stance";
import { createNightVeil, LATE_SECONDS } from "./skills/night-veil";
import { createReachView, type Standing } from "./skills/reach/reach-view";
import { createSkySeal, type ShownSeal } from "./skills/sky-seal";
import { loadSkySword, type ShownSword, type SkySword } from "./skills/sky-sword";
import { createWindFunnel, type ShownWind } from "./skills/wind-funnel";
import { createClashStar } from "./strikes/clash-star";
import { createStrikes } from "./strikes/strikes";
import { createDummies, type ShownDummy } from "./training/dummies";
import type { GameCamera } from "./view/camera";

/** Everything of the fight at the moment of the picture. */
export interface ShownFight {
  player: Pose;
  friends: readonly ShownFriend[];
  dummies: readonly ShownDummy[];
  enemies: readonly ShownEnemy[];
  whirlwinds: readonly (ShownWind & { id: string })[];
  fallingSwords: readonly ShownSword[];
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
  /** After the body, because the blades are where its hands are now. */
  show: (fight: ShownFight, aiming: Aiming, seconds: number) => void;
}

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** Who draws the fight of one person: the camera and the bodies feel the blows. */
interface Feeling {
  me: string;
  heroine: Character;
  /** Makes a body for each friend. */
  createHeroine: () => Character;
  camera: GameCamera;
}

const STARS = 4; // that may shine at the same time
const DUSTY_MOVES = new Set(["dodge", "dash", "whirlwind", "skySword"]);

/** Seconds that the blade stays in what it hits. */
const BITES = { swing: 0.045, spin: 0.06, dash: 0.05, counter: 0.045, finish: 0.08 } as const;

const DASH_PETAL_SHARES = [0.15, 0.5, 0.85];
const COUNTER_PETAL_SHARES = [0.35, 0.8];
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
  private readonly friends: Friends;
  private readonly dummies = createDummies();
  private readonly enemies: Enemies;
  private readonly bursts = createBursts();
  private readonly stars = Array.from({ length: STARS }, createClashStar);
  private nextStar = 0;
  /** The winds that already raised dust and the swords that already came apart. */
  private readonly known = new Set<string>();

  constructor(feeling: Feeling, enemies: Enemies) {
    this.feeling = feeling;
    this.friends = createFriends(feeling.createHeroine);
    this.enemies = enemies;
    this.object.add(this.dummies.object, enemies.object, this.bursts.object, this.friends.object);
    this.object.add(...this.stars.map((star) => star.object));
  }

  show(fight: ShownFight, seconds: number): void {
    const { player, friends, events, dummies, enemies, whirlwinds, fallingSwords } = fight;

    this.friends.show(friends, seconds);
    this.dummies.show(dummies, seconds);
    this.enemies.show(enemies, player, seconds);
    this.bursts.show(seconds);

    for (const star of this.stars) {
      star.show(seconds);
    }

    for (const event of events) {
      this.react(event, [...dummies, ...enemies]);
      this.splash(event, enemies);
    }

    this.watch(whirlwinds, fallingSwords);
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
        this.findBody(event.who)?.flinch();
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
    switch (strike) {
      case "spin":
        this.throw(BURSTS.spinDust, to, 0.12);
        break;
      case "dash":
        for (const share of DASH_PETAL_SHARES) {
          this.throw(BURSTS.petals, between(from, to, share), 0.9);
        }

        this.feel(who, 0.35);
        break;
      case "counter":
        for (const share of COUNTER_PETAL_SHARES) {
          this.throw(BURSTS.petals, between(from, to, share), 1);
        }

        this.feel(who, 0.45);
        break;
      case "finish":
        this.throw(BURSTS.perfectSparks, to, 1);
        this.throw(BURSTS.manyPetals, to, 0.9);
        this.flash(to, { height: 0.9, size: 3, turn: 0.5 });
        this.feel(who, 0.8);
        break;
      case "skySword":
        this.throw(BURSTS.skyDust, to, 0.25);
        this.throw(BURSTS.skyLight, to, 0.4);
        this.throw(BURSTS.manyPetals, to, 0.6);
        this.feel(who, 1);
        break;
      case "swing":
      case "whirlwind":
        break;
    }
  }

  private hit({ who, strike, foe, damage, from, x, z }: EventOf<"hit">): void {
    this.enemies.hit(foe);

    if (this.dummies.hit(foe, from, damage)) {
      this.throw(BURSTS.straw, { x, z }, 1.1);
    }

    if (strike === "whirlwind" || strike === "skySword") {
      return;
    }

    this.throw(BURSTS.hitSparks, { x, z }, 1.1);
    this.flash({ x, z }, { height: 1.15, size: 0.95, turn: damage });
    this.feel(who, strike === "swing" ? 0.18 : 0.3);
    this.findBody(who)?.bite(BITES[strike]);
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

  private throw(burst: Burst, { x, z }: GroundPoint, height: number): void {
    this.bursts.throw(burst, { x, y: floorHeightAt({ x, z }) + height, z });
  }

  private flash(place: GroundPoint, look: { height: number; size: number; turn: number }): void {
    this.stars[this.nextStar]?.flash(place, look);
    this.nextStar = (this.nextStar + 1) % STARS;
  }

  private findBody(who: string): Character | undefined {
    return who === this.feeling.me ? this.feeling.heroine : this.friends.find(who);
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
  const strikes = createStrikes(feeling.heroine.swords);
  const veil = createNightVeil();
  const reaches = createReachView();
  const winds = new Pool(object, createWindFunnel);
  const seals = new Pool(object, createSkySeal);
  const swords = new Pool(object, createSkySword);

  object.add(reactions.object, strikes.object, veil.object, reaches.object);

  return {
    object,
    show(fight, { reach, foes }, seconds) {
      strikes.show(fight.player, seconds);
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
    },
  };
}
