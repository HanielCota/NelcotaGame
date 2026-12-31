import {
  FALLING_SWORD,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  isAxeAway,
  isLastBoss,
  type MatchEvent,
  pointAhead,
} from "@nelcota/game";
import { Group, type Object3D } from "three";

import { BloodThreads } from "./bats/blood-threads";
import { createNightBurst } from "./bats/night-burst";
import { BONFIRE_BURSTS } from "./bonfire/bonfire-bursts";
import { createAilmentWatch } from "./characters/ailments/ended-ailments";
import type { CreateCharacter } from "./characters/cast";
import { createPeople, type People, type ShownPerson } from "./characters/people";
import type { Away } from "./characters/pose";
import { colorHalos } from "./drawing/paint/halo";
import { EclipseEffects } from "./eclipse/eclipse-effects";
import { AILMENT_BURSTS, BURSTS, ENDED_AILMENT_BURSTS } from "./effects/burst-kinds";
import { type Burst, createBursts } from "./effects/bursts";
import { isGroundShaking, splashesOf } from "./enemies/attacks/splashes";
import type { Enemies } from "./enemies/enemies";
import type { ShownEnemy } from "./enemies/stance";
import { Craters } from "./gravity/collapse/craters";
import { IceEffects } from "./ice/ice-effects";
import { ImperialEffects } from "./imperial/imperial-effects";
import type { Aimed, ShownFight } from "./shown-fight";
import type { ShownSword } from "./skills/sky-sword";
import { createClashStar } from "./strikes/clash-star";
import { STRIKE_LOOKS } from "./strikes/strike-looks";
import { createThunderBolt } from "./strikes/thunder-bolt";
import { createDummies, type ShownDummy } from "./training/dummies";
import type { GameCamera } from "./view/camera";

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** Who draws the fight of one person: their camera feels the blows. */
export interface Feeling {
  me: string;
  createCharacter: CreateCharacter;
  camera: GameCamera;
  /** If the lights of the friends are drawn. Read before each picture. */
  readTeamEffects: () => boolean;
}

/** A boss that falls shakes the ground of everybody who sees it. */
const QUAKE_SHAKE = 0.45;

const STARS = 4; // that may shine at the same time
const NIGHTS = 4; // one for each person of a room
const BOLTS = 3;
const DUSTY_MOVES: ReadonlySet<EventOf<"started">["move"]> = new Set([
  "dodge",
  "dash",
  "whirlwind",
  "skySword",
  "sunShot",
  "iceVolley",
  "batPounce",
  "nightfall",
  "umbralStep",
  "totalEclipse",
  "flameLane",
  "meteorCall",
  "repulsion",
  "collapse",
  "supremeRelease",
  "swordArena",
  "emperorRise",
  "finalCut",
]);

/** What an enemy that looks for a fight does. The others do not call the eyes. */
const DANGEROUS: ReadonlySet<ShownEnemy["action"]["kind"]> = new Set([
  "waking",
  "chase",
  "windup",
  "attack",
  "rest",
  "roar",
]);

/** How long the arms stop on the bark of a tree. */
const KNOCK_SECONDS = 0.05;

const PARTING_HEIGHTS = [0.5, 1.2, 2, 2.8, 3.6];

/** Where the steel meets a blow: before the body, on the side that it comes from. */
const CLASH_METERS = 0.75;
const CLASH_HEIGHT = 1.35;

function between(from: GroundPoint, to: GroundPoint, share: number): GroundPoint {
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
}

/** Her hands lose the axe before the world of the server shows it in the air. */
function awayOf(person: ShownPerson, { thrownAxes, batFlocks }: ShownFight): Away {
  const isOwner = ({ owner }: { owner: string }): boolean => owner === person.id;

  return { axe: isAxeAway(person) || thrownAxes.some(isOwner), bats: batFlocks.some(isOwner) };
}

/** The sparks, petals, lights and shakes that answer what happens in the match. */
export class Reactions {
  readonly object = new Group();
  private readonly feeling: Feeling;
  private readonly people: People;
  private readonly dummies = createDummies();
  private readonly enemies: Enemies;
  private readonly bursts = createBursts();
  private readonly stars = Array.from({ length: STARS }, createClashStar);
  private nextStar = 0;
  private readonly nights = Array.from({ length: NIGHTS }, createNightBurst);
  private nextNight = 0;
  private readonly bolts = Array.from({ length: BOLTS }, createThunderBolt);
  private nextBolt = 0;
  private readonly ice = new IceEffects((burst, place, height) => {
    this.throw(burst, place, height);
  });
  private readonly eclipse = new EclipseEffects();
  private readonly threads = new BloodThreads();
  private readonly craters = new Craters();
  private readonly imperial = new ImperialEffects();
  private readonly endedAilments = createAilmentWatch();
  /** The winds that already raised dust and the swords that already came apart. */
  private readonly known = new Set<string>();

  constructor(feeling: Feeling, enemies: Enemies) {
    this.feeling = feeling;
    this.people = createPeople(feeling.createCharacter);
    this.enemies = enemies;
    this.object.add(this.dummies.object, enemies.object, this.bursts.object, this.people.object);
    this.object.add(
      this.ice.object,
      this.eclipse.object,
      this.threads.object,
      this.craters.object,
      this.imperial.object,
      ...[...this.stars, ...this.bolts, ...this.nights].map(({ object }) => object),
    );
  }

  show(fight: ShownFight, seconds: number): void {
    const { player, friends, events, dummies, enemies } = fight;

    const dangers = enemies.filter(({ action }) => DANGEROUS.has(action.kind));

    const { me, readTeamEffects } = this.feeling;
    const hasTeamEffects = readTeamEffects();
    const everybody = [{ ...player, id: me }, ...friends].map((person) => ({
      ...person,
      hasStrikes: hasTeamEffects || person.id === me,
      away: awayOf(person, fight),
    }));

    this.people.show(everybody, dangers, seconds);
    this.dummies.show(dummies, seconds);
    this.enemies.show(fight, seconds);
    this.bursts.show(seconds);

    for (const light of [...this.stars, ...this.bolts, ...this.nights]) {
      light.show(seconds);
    }

    for (const event of events) {
      this.react(event, [...dummies, ...enemies]);
      this.touch(event);
      this.splash(event, enemies);
    }

    for (const { kind, x, z } of this.endedAilments(everybody)) {
      const burst = ENDED_AILMENT_BURSTS[kind];

      if (burst !== undefined) {
        this.throw(burst, { x, z }, 1.2);
      }
    }

    this.watch(fight.whirlwinds, fight.fallingSwords);
    this.ice.show(fight.arrows, enemies, seconds);
    this.eclipse.show(seconds);
    this.feed(everybody, seconds);
  }

  /** The threads of blood go on, and who they reach shines. */
  private feed(everybody: readonly ShownPerson[], seconds: number): void {
    const reached = this.threads.show(
      seconds,
      (who) => everybody.find(({ id }) => id === who) ?? null,
    );

    for (const who of reached) {
      this.people.find(who)?.feed();
    }

    this.craters.show(seconds);
    this.imperial.show(seconds);
  }

  /** The sphere on the scepter of somebody, already where this picture has it. */
  orbOf(who: string): Object3D | null {
    return this.people.find(who)?.orb ?? null;
  }

  aimAt(aimed: Aimed | null): void {
    const id = aimed?.id ?? null;

    this.dummies.aimAt(id);
    this.enemies.aimAt(id);

    if (aimed !== null) {
      colorHalos(aimed.isInReach);
    }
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
        this.imperial.wound(event.strike, event);
        break;
      case "barkStruck":
        this.knock(event);
        break;
      case "deflected":
        this.deflect(event, foes);
        break;
      case "hurt":
        this.throw(BURSTS.hitSparks, event, 1.1);
        this.feel(event.who, 0.6);
        this.people.find(event.who)?.flinch();
        break;
      case "caught":
        this.eclipse.flash(event, 1.5);
        this.feel(event.who, 0.2);
        break;
      case "fell":
        this.feel(event.who, 1);
        break;
      default:
        break; // touch() and splash() show the rest, the camera follows who rises, and a button tells the power
    }
  }

  /** What a body gets that is not a blow: a cure, or what a boss leaves on it. */
  private touch(event: MatchEvent): void {
    this.praise(event);

    if (event.kind === "afflicted") {
      this.throw(AILMENT_BURSTS[event.ailment], event, 1);
    }

    if (event.kind === "drained") {
      this.throw(AILMENT_BURSTS[event.by], event, 1.4);
    }
  }

  /** What does somebody good shines around them. */
  private praise(event: MatchEvent): void {
    if (event.kind === "blessed") {
      this.throw(BURSTS.gift, event, 1);
    }

    if (event.kind === "rose") {
      this.throw(BURSTS.gift, event, 0.6);
      this.throw(BURSTS.cure, event, 1.2);
    }

    if (event.kind === "covered") {
      this.throw(BONFIRE_BURSTS.goldenLeaves, event, 1.3);
    }

    if (event.kind === "absorbed") {
      this.throw(BONFIRE_BURSTS.bonfireFlames, event, 1.3);
      this.feel(event.who, 0.25);
    }

    if (event.kind === "healed" || event.kind === "drank") {
      this.throw(BURSTS.cure, event, 0.9);
    }

    if (event.kind === "fed") {
      this.drink(event);
    }
  }

  /** With nobody around, the health of the night does not come from anywhere. */
  private drink(event: EventOf<"fed">): void {
    if (event.sources.length > 0) {
      this.threads.fly(event);

      return;
    }

    if (event.health > 0) {
      this.people.find(event.who)?.feed();
    }
  }

  private splash(event: MatchEvent, enemies: readonly ShownEnemy[]): void {
    const enemy = "foe" in event ? enemies.find(({ id }) => id === event.foe) : undefined;

    if (enemy === undefined) {
      return;
    }

    for (const { burst, height, x, z } of splashesOf(event, enemy)) {
      this.throw(burst, { x, z }, height);
    }

    if (event.kind === "defeated" && isLastBoss(enemy.kind)) {
      this.people.cheer();
    }

    if (isGroundShaking(event)) {
      this.feel(this.feeling.me, QUAKE_SHAKE);
    }
  }

  private start(event: EventOf<"started">): void {
    if (DUSTY_MOVES.has(event.move)) {
      this.throw(BURSTS.startDust, event, 0.15);
      this.throw(BURSTS.startLeaves, event, 0.2);
    }
  }

  private land({ who, strike, from, to }: EventOf<"landed">): void {
    const { trail, landing, landingFlash, landingStar, landingShake } = STRIKE_LOOKS[strike];

    if (trail !== null) {
      for (const share of trail.shares) {
        this.throw(trail.burst, between(from, to, share), trail.height);
      }
    }

    for (const { burst, height } of landing) {
      this.throw(burst, to, height);
    }

    if (landingFlash !== null) {
      this.flash(to, landingFlash);
    }

    this.eclipse.land(strike, to, landingStar);
    this.leave(strike, to);
    this.imperial.land(strike, { from, to });
    this.feel(who, landingShake);
  }

  /** What a few blows leave on the ground or bring from the sky. */
  private leave(strike: EventOf<"landed">["strike"], to: GroundPoint): void {
    if (strike === "frostNova") {
      this.ice.freeze(to);
    }

    if (strike === "collapse") {
      this.craters.open(to);
    }

    if (strike === "nightfall") {
      this.nights[this.nextNight]?.burst(to);
      this.nextNight = (this.nextNight + 1) % NIGHTS;
    }

    if (strike === "thunder") {
      this.bolts[this.nextBolt]?.strike(to, to.x * 7.3 + to.z);
      this.nextBolt = (this.nextBolt + 1) % BOLTS;
    }
  }

  private hit(event: EventOf<"hit">): void {
    const { who, strike, foe, damage, from, x, z } = event;
    const { impact, wound } = STRIKE_LOOKS[strike];
    const isMagic = this.shine(event);

    if (wound !== "drops") {
      this.enemies.hit(foe);
    }

    if (wound !== null) {
      this.throw(wound === "deep" ? BURSTS.blood : BURSTS.bloodDrops, { x, z }, 1);
    }

    if (this.dummies.hit(foe, from, damage)) {
      this.throw(BURSTS.straw, { x, z }, 1.1);
    }

    if (impact === null) {
      return;
    }

    if (!isMagic) {
      this.throw(BURSTS.hitSparks, { x, z }, 1.1);
      this.flash({ x, z }, { height: 1.15, size: 0.95, turn: damage });
    }

    this.feel(who, impact.shake);
    this.people.find(who)?.bite(impact.biteSeconds);
  }

  /** The light of ice, fire or the eclipse where a blow hits. Returns if there is any. */
  private shine({ strike, damage, x, z }: EventOf<"hit">): boolean {
    const { snowflake, star, landingStar, isFire } = STRIKE_LOOKS[strike];

    if (snowflake !== null) {
      this.ice.flash({ x, z }, snowflake, damage);
    }

    if (star !== null) {
      this.eclipse.flash({ x, z }, star);
    }

    if (strike === "shardBreak" || strike === "lastShard") {
      this.eclipse.breakShard({ x, z }, damage);
    }

    if (strike === "eclipseBurst") {
      this.throw(BURSTS.manyStarShards, { x, z }, 1.2);
      this.eclipse.crown({ x, z });
    }

    return isFire || snowflake !== null || star !== null || landingStar !== null;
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

  /** A blade on the bark of a tree, which answers as something hard. */
  private knock({ who, x, z, isCracked }: EventOf<"barkStruck">): void {
    this.throw(BURSTS.hitSparks, { x, z }, 1.1);
    this.flash({ x, z }, { height: 1.15, size: 0.95, turn: x });
    this.feel(who, isCracked ? 0.3 : 0.15);
    this.people.find(who)?.bite(KNOCK_SECONDS);
  }

  /** Shakes the camera of this page, whoever did it. */
  quake(strength: number): void {
    this.feel(this.feeling.me, strength);
  }

  throw(burst: Burst, { x, z }: GroundPoint, height: number): void {
    this.bursts.throw(burst, { x, y: floorHeightAt({ x, z }) + height, z });
  }

  private flash(place: GroundPoint, look: { height: number; size: number; turn: number }): void {
    this.stars[this.nextStar]?.flash(place, look);
    this.nextStar = (this.nextStar + 1) % STARS;
  }

  /** The camera shakes with what its own person does, takes or feels under their feet. */
  private feel(who: string, strength: number): void {
    if (who === this.feeling.me) {
      this.feeling.camera.shake(strength);
    }
  }
}
