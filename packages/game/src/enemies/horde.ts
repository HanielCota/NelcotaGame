import type { Whirlwind } from "../combat/called/whirlwind";
import { newSeal, sealAfter } from "../combat/eclipse/moon-seal";
import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { fitsBody } from "../movement/body";
import type { Phase } from "../phase";
import { callGuests, hideGuests, isGuest } from "../ritual/guests";
import type { LeftKind, Mend } from "./attacks/attack";
import { ATTACKS } from "./attacks/attacks";
import type { Prey } from "./attacks/choose-attack";
import { circle, middleOf } from "./attacks/shape";
import {
  type Blow,
  carryEnemy,
  hurtEnemy,
  isCaughtByWind,
  type Pull,
  pullEnemy,
  releaseEnemy,
  setAblaze,
  shareFelt,
  wrapEnemy,
} from "./blows";
import { hangLastBoss, hideLastBoss, isLastBoss, placeMiniBosses } from "./bosses";
import {
  type Blast,
  damageOf,
  type Enemy,
  faceParty,
  fullHealthOf,
  isInReach,
  type PartySize,
  partySizeOf,
  RIPE,
} from "./enemy";
import { isBlowing, MINE, type Mine, stepMine } from "./ground/mines";
import { dryPuddles, keepFreshest, type Puddle } from "./ground/puddles";
import { holdsGround, keepNewest, ROCK, type Rock } from "./ground/rocks";
import { isOutburst } from "./mind/outburst";
import { type Left, stepEnemy } from "./mind/step-enemy";
import { placeEnemies } from "./perches";
import { ENEMIES } from "./traits";

/** What is left on the ground needs this much room around it. */
const FEET: Readonly<Record<LeftKind, number>> = {
  mine: 0.3,
  rock: ROCK.radius,
  puddle: 0.3,
};

/** The step that comes takes one away before the enemy walks. */
const SLOW_STEPS = 2;

/** Something that an enemy did in one step, for who draws it, plays its sound or gets hurt by it. */
export type EnemyDeed =
  /** A branch shakes, and a cashew is about to fall from it. */
  | (GroundPoint & { readonly kind: "branchShaken"; readonly foe: string; readonly height: number })
  | (GroundPoint & { readonly kind: "enemyLanded"; readonly foe: string })
  /** The place is the middle of the shape. */
  | (Blast & GroundPoint & { readonly kind: "blast"; readonly foe: string })
  /** A boss lost half of its health, and roars. */
  | (GroundPoint & { readonly kind: "enraged"; readonly foe: string })
  /** A rock of the ground broke, by itself or under a blow. */
  | (GroundPoint & { readonly kind: "rockBroken"; readonly foe: string })
  /** A healer gave this much health back to a friend. */
  | (GroundPoint & { readonly kind: "mended"; readonly foe: string; readonly health: number });

/** What the change of action of an enemy means for who watches. */
function deedBetween(before: Enemy, after: Enemy): EnemyDeed | null {
  const { id: foe, x, z, perch } = after;
  const [was, is] = [before.action.kind, after.action.kind];

  if (was === "hanging" && is === "falling") {
    return { kind: "branchShaken", foe, ...perch };
  }

  if (was !== "roar" && is === "roar") {
    return { kind: "enraged", foe, x, z };
  }

  const isLanding = (was === "falling" && is === "waking") || (was === "lifted" && is === "rest");

  return isLanding ? { kind: "enemyLanded", foe, x, z } : null;
}

interface Healing extends Mend, GroundPoint {}

/** The one who heals is a friend of itself too. A boss needs nobody. */
function mendEnemy(enemy: Enemy, healings: readonly Healing[]): Enemy {
  if (healings.length === 0 || ENEMIES[enemy.kind].isBoss || !isInReach(enemy)) {
    return enemy;
  }

  const full = fullHealthOf(enemy);
  const share = healings
    .filter(({ meters, x, z }) => metersBetween(enemy, { x, z }) <= meters)
    .reduce((total, healing) => total + healing.share, 0);

  return share === 0 ? enemy : { ...enemy, health: Math.min(enemy.health + full * share, full) };
}

/** Who lives in the map when a phase starts. It is always the same for the same phase. */
export function growEnemies(phase: Phase): Enemy[] {
  const fruits = placeEnemies(phase).map((enemy) => ({ ...enemy, action: RIPE }));

  return [...fruits, ...hideGuests(phase), ...placeMiniBosses(phase), hideLastBoss(phase)];
}

/** Every enemy of a phase, in the trees and on the ground. */
export class Horde {
  enemies: readonly Enemy[];
  /** What the bosses left on the ground. */
  mines: readonly Mine[] = [];
  rocks: readonly Rock[] = [];
  puddles: readonly Puddle[] = [];
  private thingsLeft = 0;
  private party: PartySize = 1;
  /** Who is in reach, for as long as the list of enemies is the same one. */
  private reachable: { from: readonly Enemy[]; targets: readonly Enemy[] } | null = null;

  constructor(enemies: readonly Enemy[]) {
    this.enemies = enemies;
  }

  /** Everybody gets stronger or weaker as people enter and leave the match. */
  face(people: number): void {
    const party = partySizeOf(people);

    if (party === this.party) {
      return;
    }

    this.party = party;
    this.replace((enemy) => faceParty(enemy, party));
  }

  /** The last boss of the phase appears over the arena. It comes only once. */
  callLast(): void {
    this.replace((enemy) =>
      isLastBoss(enemy.kind) && enemy.action.kind === "gone" && enemy.health > 0
        ? faceParty(hangLastBoss(enemy.phase), this.party)
        : enemy,
    );
  }

  /** The ritual brings common cashews around the altar, more of them to a bigger group. */
  callGuests(): void {
    this.enemies = callGuests(this.enemies, this.party);
  }

  /** Who a blade can reach now. Every player and every skill asks this many times in one step. */
  readTargets(): readonly Enemy[] {
    if (this.reachable?.from !== this.enemies) {
      this.reachable = { from: this.enemies, targets: this.enemies.filter(isInReach) };
    }

    return this.reachable.targets;
  }

  /** Who the wind does not lift, and stays around instead. */
  readHeavy(): Enemy[] {
    return this.readTargets().filter(({ kind }) => ENEMIES[kind].isBoss);
  }

  find(id: string): Enemy | undefined {
    return this.enemies.find((enemy) => enemy.id === id);
  }

  /** The damage of the attack of an enemy, or 0 when nobody has this name. */
  damageOf(id: string): number {
    const enemy = this.find(id);

    return enemy === undefined ? 0 : damageOf(enemy);
  }

  /** The health of an enemy, or 0 when nobody has this name. */
  healthOf(id: string): number {
    return this.find(id)?.health ?? 0;
  }

  /** How much of this blow somebody feels. All of it for who is not an enemy, such as a dummy. */
  shareFelt(id: string, blow: Pick<Blow, "strike" | "from">): number {
    const enemy = this.find(id);

    return enemy === undefined ? 1 : shareFelt(enemy, blow);
  }

  /** Returns the enemy when this blow defeats it. Who is not an enemy, such as a dummy, is ignored. */
  hurt(id: string, blow: Blow): Enemy | null {
    const enemy = this.find(id);

    if (enemy === undefined || !isInReach(enemy)) {
      return null;
    }

    const hurt = hurtEnemy(enemy, blow);

    this.replace((other) => (other.id === id ? hurt : other));

    return hurt.health === 0 ? hurt : null;
  }

  seal(ids: readonly string[]): void {
    this.change(ids, (enemy) => ({ ...enemy, seal: sealAfter(enemy.seal, newSeal(enemy)) }));
  }

  /** Their seals turn into small eclipses, which last for this many steps. */
  doom(ids: readonly string[], steps: number): void {
    this.change(ids, (enemy) => ({ ...enemy, seal: { kind: "eclipse", steps, shards: [] } }));
  }

  breakShard(id: string, side: number): void {
    this.change([id], ({ seal, ...enemy }) => ({
      ...enemy,
      seal:
        seal === null ? null : { ...seal, shards: seal.shards.filter((other) => other !== side) },
    }));
  }

  /** Sets somebody on fire without a blow. */
  blaze(id: string, who: string): void {
    this.change([id], (enemy) => (isInReach(enemy) ? setAblaze(enemy, who) : enemy));
  }

  pull(hole: GroundPoint, pull: Pull): void {
    this.replace((enemy) => (isInReach(enemy) ? pullEnemy(enemy, hole, pull) : enemy));
  }

  /** Only in the step that comes. */
  slow(ids: readonly string[]): void {
    this.change(ids, (enemy) => ({ ...enemy, slowSteps: SLOW_STEPS }));
  }

  /** The same, but almost nobody walks in it. */
  sink(ids: readonly string[]): void {
    this.change(ids, (enemy) => ({ ...enemy, sunkSteps: SLOW_STEPS }));
  }

  /** Holds somebody in their place for this long. */
  wrap(id: string, seconds: number): void {
    this.change([id], (enemy) => (isInReach(enemy) ? wrapEnemy(enemy, seconds) : enemy));
  }

  /** Moves who is inside the wind with it. Without an after, the wind is over and lets them go. */
  blow(before: Whirlwind, after: Whirlwind | null): void {
    this.replace((enemy) => {
      if (!isInReach(enemy) || !isCaughtByWind(before, enemy)) {
        return enemy;
      }

      return after === null ? releaseEnemy(enemy, before) : carryEnemy(enemy, before, after);
    });
  }

  /** A boss heals after a fight that everybody left, but not while the match holds it for who fell. */
  step(preys: readonly Prey[], canBossesHeal = true): EnemyDeed[] {
    const others = this.enemies.filter((enemy) => isInReach(enemy) && enemy.height === 0);
    const deeds: EnemyDeed[] = [];
    const healings: Healing[] = [];
    const { rocks, puddles } = this;

    this.replace((before) => {
      // No fruit grows in its place: it comes back only when the ritual calls it.
      if (isGuest(before) && before.action.kind === "gone") {
        return before;
      }

      const around = { preys, others, rocks, puddles, canBossesHeal };
      const { enemy, blasts, left, broken, mend } = stepEnemy(before, around);
      const deed = deedBetween(before, enemy);

      if (deed !== null) {
        deeds.push(deed);
      }

      for (const blast of blasts) {
        deeds.push({ kind: "blast", foe: enemy.id, ...middleOf(blast.shape), ...blast });
      }

      if (mend !== null) {
        healings.push({ ...mend, x: enemy.x, z: enemy.z });
      }

      // A great moment does not count on the rocks that were already there, and breaks them.
      const isShaking = blasts.some(({ attack }) => attack !== null && isOutburst(enemy, attack));

      this.breakRocks(isShaking ? rocks.filter(({ foe }) => foe === enemy.id) : broken);
      this.burstMud(enemy, blasts);
      this.leave(enemy, left);

      return enemy;
    });

    this.stepPuddles();

    return [
      ...deeds,
      ...this.mendAll(healings),
      ...this.stepMines(preys),
      ...this.stepRocks(rocks),
    ];
  }

  private mendAll(healings: readonly Healing[]): EnemyDeed[] {
    const deeds: EnemyDeed[] = [];

    if (healings.length === 0) {
      return deeds;
    }

    this.replace((before) => {
      const enemy = mendEnemy(before, healings);
      const { id: foe, x, z } = enemy;

      if (enemy.health > before.health) {
        deeds.push({ kind: "mended", foe, health: enemy.health - before.health, x, z });
      }

      return enemy;
    });

    return deeds;
  }

  private leave({ id: foe }: Enemy, left: readonly Left[]): void {
    for (const { kind, x, z } of left) {
      if (!fitsBody({ x, z }, FEET[kind])) {
        continue;
      }

      this.thingsLeft += 1;

      const thing = { id: `${kind}-${this.thingsLeft}`, foe, x, z, steps: 0 };

      if (kind === "mine") {
        this.mines = [...this.mines, { ...thing, fuseSteps: null }];
        continue;
      }

      if (kind === "puddle") {
        this.puddles = keepFreshest([...this.puddles, thing]);
        continue;
      }

      this.rocks = keepNewest([...this.rocks, { ...thing, radius: ROCK.radius }]);
    }
  }

  /** The mud that jumped is not on the ground any more. */
  private burstMud({ id }: Enemy, blasts: readonly Blast[]): void {
    if (blasts.some(({ attack }) => attack !== null && ATTACKS[attack].needsMud !== undefined)) {
      this.puddles = this.puddles.filter(({ foe }) => foe !== id);
    }
  }

  private stepPuddles(): void {
    this.puddles = dryPuddles(this.puddles.filter(({ foe }) => holdsGround(this.find(foe))));
  }

  private breakRocks(broken: readonly Rock[]): void {
    if (broken.length > 0) {
      this.rocks = this.rocks.filter((rock) => !broken.includes(rock));
    }
  }

  /** Tells which rocks are not there any more since the start of the step. */
  private stepRocks(before: readonly Rock[]): EnemyDeed[] {
    const held = this.rocks.filter(({ foe }) => holdsGround(this.find(foe)));
    const gone = before.filter((rock) => !held.includes(rock));

    this.rocks = held.map((rock) => ({ ...rock, steps: rock.steps + 1 }));

    return gone.map(({ foe, x, z }) => ({ kind: "rockBroken", foe, x, z }));
  }

  /** The mines of who was defeated go away with them. */
  private stepMines(preys: readonly GroundPoint[]): EnemyDeed[] {
    const alive = this.mines.filter(({ foe }) => this.healthOf(foe) > 0);
    const stepped = alive.map((mine) => stepMine(mine, preys));

    this.mines = stepped.filter((mine) => !isBlowing(mine));

    return stepped.filter(isBlowing).map(({ foe, x, z }) => ({
      kind: "blast",
      foe,
      attack: null,
      x,
      z,
      shape: circle({ x, z }, MINE.radius),
      damage: Math.round(this.damageOf(foe) * MINE.share),
      isThrown: false,
    }));
  }

  /** Who is not an enemy, such as a dummy, is ignored. */
  private change(ids: readonly string[], change: (enemy: Enemy) => Enemy): void {
    if (ids.length > 0) {
      this.replace((enemy) => (ids.includes(enemy.id) ? change(enemy) : enemy));
    }
  }

  private replace(change: (enemy: Enemy) => Enemy): void {
    this.enemies = this.enemies.map(change);
  }
}
