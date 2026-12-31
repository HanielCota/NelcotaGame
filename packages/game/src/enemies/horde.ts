import type { Whirlwind } from "../combat/called/whirlwind";
import { newSeal, sealAfter } from "../combat/eclipse/moon-seal";
import type { UmbralRift } from "../combat/eclipse/umbral-rift";
import { weaknessTo } from "../combat/gravity/weakness";
import type { StrikeKind } from "../combat/strikes";
import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { fitsBody } from "../movement/body";
import type { Phase } from "../phase";
import { callGuests, hideGuests, isGuest } from "../ritual/guests";
import type { Mend } from "./attacks/attack";
import type { Prey } from "./attacks/choose-attack";
import { circle, middleOf } from "./attacks/shape";
import {
  type Blow,
  carryEnemy,
  floatEnemy,
  hurtEnemy,
  isCaughtByWind,
  pullEnemy,
  releaseEnemy,
  setAblaze,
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
  type Perch,
  RIPE,
} from "./enemy";
import { stepEnemy } from "./mind/step-enemy";
import { isBlowing, MINE, type Mine, stepMine } from "./mines";
import { placeEnemies } from "./perches";
import { isBlocked } from "./shield";
import { ENEMIES } from "./traits";

/** A mine needs this much free ground around it. */
const MINE_FEET = 0.3;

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
  private minesLeft = 0;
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

  /** If somebody stops this blow with a shield. */
  isBlocking(id: string, blow: Pick<Blow, "strike" | "from">): boolean {
    const enemy = this.find(id);

    return enemy !== undefined && isBlocked(enemy, blow);
  }

  /** How many times the usual damage this blow does to somebody without weight. */
  weaknessOf(id: string, strike: StrikeKind): number {
    const enemy = this.find(id);

    return enemy === undefined ? 1 : weaknessTo(enemy, strike);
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

  pull(rift: UmbralRift): void {
    this.replace((enemy) => (isInReach(enemy) ? pullEnemy(enemy, rift) : enemy));
  }

  /** Only in the step that comes. */
  slow(ids: readonly string[]): void {
    this.change(ids, (enemy) => ({ ...enemy, slowSteps: SLOW_STEPS }));
  }

  weaken(ids: readonly string[], steps: number): void {
    this.change(ids, (enemy) => ({ ...enemy, weakSteps: Math.max(enemy.weakSteps, steps) }));
  }

  float(id: string, spot: Perch): void {
    this.change([id], (enemy) => (isInReach(enemy) ? floatEnemy(enemy, spot) : enemy));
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

    this.replace((before) => {
      // No fruit grows in its place: it comes back only when the ritual calls it.
      if (isGuest(before) && before.action.kind === "gone") {
        return before;
      }

      const { enemy, blasts, mines, mend } = stepEnemy(before, { preys, others, canBossesHeal });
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

      this.leaveMines(enemy, mines);

      return enemy;
    });

    return [...deeds, ...this.mendAll(healings), ...this.stepMines(preys)];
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

  private leaveMines({ id: foe }: Enemy, places: readonly GroundPoint[]): void {
    // Every enemy asks this in every step, and almost none of them leaves something.
    if (places.length === 0) {
      return;
    }

    const free = places.filter((place) => fitsBody(place, MINE_FEET));

    this.mines = [
      ...this.mines,
      ...free.map(({ x, z }) => {
        this.minesLeft += 1;

        return { id: `mine-${this.minesLeft}`, foe, x, z, steps: 0, fuseSteps: null };
      }),
    ];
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
