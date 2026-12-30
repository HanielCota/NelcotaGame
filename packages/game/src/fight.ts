import { type Action, isNow, type MoveKind } from "./combat/action";
import { type ArrowRain, landArrowRain, rainOf, stepArrowRain } from "./combat/bow/arrow-rain";
import {
  type Arrow,
  type FlyingArrow,
  releasedArrow,
  shootArrow,
  steadyArrow,
  stepArrow,
} from "./combat/bow/arrows";
import { RAIN_SHOT } from "./combat/bow/bow-skills";
import { type FallingSword, landFallingSword, stepFallingSword } from "./combat/falling-sword";
import type { Foe } from "./combat/foe";
import { deflect } from "./combat/parry";
import { SKY_SWORD, WHIRLWIND } from "./combat/skills";
import { landStrike, type Strike, type StrikeKind } from "./combat/strikes";
import {
  callWhirlwind,
  calmWhirlwind,
  landWhirlwind,
  stepWhirlwind,
  type Whirlwind,
} from "./combat/whirlwind";
import { findBoss, MINI_BOSSES } from "./enemies/bosses";
import type { BossKind, Enemy, EnemyKind } from "./enemies/enemy";
import { type EnemyDeed, growEnemies, Horde } from "./enemies/horde";
import { createChance } from "./geometry/chance";
import { distanceToArea, type GroundPoint } from "./geometry/shapes";
import { type PlaceName, RANCH } from "./map/places";
import type { MatchEvent } from "./match-event";
import { nextPhase, type Phase, PHASE_REST_SECONDS } from "./phase";
import { arriveAt } from "./players/arrival";
import { type Body, type Held, type Presses, rememberWants, stepBody } from "./players/body";
import { type Command, STANDING } from "./players/command";
import { canRise, hurtPlayer, isFallen } from "./players/health";
import { canTakeHeart, healPlayer, HEART, type Heart, stepHeart } from "./players/hearts";
import type { HeroKind } from "./players/hero";
import { hasFullPower, placePlayer, type Player } from "./players/player";
import { stepsIn } from "./time";
import {
  type Dummy,
  DUMMY_STRIKE,
  isHitByDummy,
  placeDummies,
  stepDummy,
} from "./training/dummies";

/** What everybody sees in a match, besides the players. */
export interface Surroundings {
  readonly dummies: readonly Dummy[];
  readonly enemies: readonly Enemy[];
  readonly whirlwinds: readonly Whirlwind[];
  readonly fallingSwords: readonly FallingSword[];
  readonly arrows: readonly Arrow[];
  readonly arrowRains: readonly ArrowRain[];
  readonly hearts: readonly Heart[];
  readonly phase: Phase;
  /** The goal of the phase: each boss counts once for everybody, even after it comes back. */
  readonly defeatedBosses: readonly BossKind[];
}

/** What somebody wants, and for how many steps each press still counts. */
interface Wish {
  readonly held: Held;
  readonly presses: Presses;
}

const NO_WISH: Wish = { held: STANDING, presses: new Map() };

/** The move that began in the last step, or null. */
function startedMove(action: Action): MoveKind | null {
  if (action.kind === "free" || action.kind === "fallen") {
    return null;
  }

  return action.steps === 1 ? action.kind : null;
}

/** What spends the power, and the answers of a guard, do not fill it. */
const WITHOUT_POWER: ReadonlySet<StrikeKind> = new Set([
  "skySword",
  "sunArrow",
  "winterArrow",
  "finish",
]);

function powerFrom(strike: Strike): number {
  if (WITHOUT_POWER.has(strike.kind)) {
    return 0;
  }

  return strike.hits.reduce((sum, { damage }) => sum + damage, 0);
}

/** The players, what they called and what happens to them. */
export class Fight implements Surroundings {
  readonly players = new Map<string, Player>();
  private readonly wishes = new Map<string, Wish>();
  private horde: Horde;
  phase: Phase;
  dummies: Dummy[] = placeDummies();
  whirlwinds: Whirlwind[] = [];
  fallingSwords: FallingSword[] = [];
  arrows: FlyingArrow[] = [];
  arrowRains: ArrowRain[] = [];
  hearts: Heart[] = [];
  defeatedBosses: readonly BossKind[] = [];
  private events: MatchEvent[] = [];
  private called = 0;
  private readonly chance: () => number;
  /** Steps since the king of this phase was defeated. */
  private restedSteps = 0;

  constructor(phase: Phase = 1, horde = new Horde(growEnemies(phase)), seed = 1) {
    this.phase = phase;
    this.horde = horde;
    this.chance = createChance(seed);
  }

  get enemies(): readonly Enemy[] {
    return this.horde.enemies;
  }

  /** The command must be clean. */
  wish(id: string, { wants, ...held }: Command): void {
    const { presses } = this.wishes.get(id) ?? NO_WISH;

    this.wishes.set(id, {
      held,
      presses: rememberWants(presses, wants),
    });

    if (wants.includes("whirlwind")) {
      this.calmWinds(id);
    }
  }

  /** Only a wind that already blows ends: a double press must not waste the one being called. */
  private calmWinds(owner: string): void {
    this.whirlwinds = this.whirlwinds.map((wind) =>
      wind.owner === owner ? calmWhirlwind(wind) : wind,
    );
  }

  readBody(id: string): Body | undefined {
    const player = this.players.get(id);

    if (player === undefined) {
      return undefined;
    }

    return { player, presses: (this.wishes.get(id) ?? NO_WISH).presses };
  }

  /** Somebody who has just arrived in a place, beside who is already there. */
  arrive(id: string, place: PlaceName, hero: HeroKind): Player {
    const others = [...this.players].filter(([other]) => other !== id).map(([, player]) => player);

    return placePlayer(arriveAt(place, others), hero);
  }

  /** Puts somebody in the match, or in another place of it, with no wish left. */
  place(id: string, player: Player): void {
    this.players.set(id, player);
    this.wishes.delete(id);
  }

  remove(id: string): void {
    this.players.delete(id);
    this.wishes.delete(id);
  }

  step(): MatchEvent[] {
    this.events = [];

    for (const [id, player] of this.players) {
      this.movePlayer(id, player);
    }

    this.moveSkills();
    this.moveDummies();
    this.moveEnemies();
    this.moveHearts();
    this.movePhase();

    return this.events;
  }

  private movePlayer(id: string, before: Player): void {
    const { held, presses } = this.wishes.get(id) ?? NO_WISH;

    if (presses.has("rise") && canRise(before)) {
      this.rise(id, before.hero);

      return;
    }

    const foes = this.readFoes();
    const { player, presses: left } = stepBody({ player: before, presses }, held, foes);
    const { action, x, z } = player;
    const started = startedMove(action);

    this.players.set(id, player);
    this.wishes.set(id, { held, presses: left });

    if (started !== null) {
      this.events.push({ kind: "started", who: id, move: started, x, z });
    }

    this.callSkills(id, player);

    this.land(id, landStrike(player, foes, this.blowAnsweredBy(player)));
  }

  /** Everybody that a blade can reach now. */
  private readFoes(): Foe[] {
    return [...this.dummies, ...this.horde.readTargets()];
  }

  /** The damage of the blow that somebody is giving back, or 0. */
  private blowAnsweredBy({ action }: Player): number {
    const giver = action.kind === "counter" ? action.foe : null;

    if (giver === null) {
      return 0;
    }

    const isDummy = this.dummies.some(({ id }) => id === giver);

    return isDummy ? DUMMY_STRIKE.damage : this.horde.damageOf(giver);
  }

  /** Who fell starts again at the ranch, as if they had just arrived. */
  private rise(id: string, hero: HeroKind): void {
    const player = this.arrive(id, "ranch", hero);
    const { x, z } = player;

    this.place(id, player);
    this.events.push({ kind: "rose", who: id, x, z });
  }

  private callSkills(id: string, player: Player): void {
    const { action } = player;

    if (action.kind === "whirlwind" && isNow(action, WHIRLWIND.releasesAt)) {
      this.whirlwinds = [...this.whirlwinds, callWhirlwind(this.nextId(), id, player)];
    }

    if (action.kind === "skySword" && isNow(action, SKY_SWORD.callsAt)) {
      const { x, z } = action.target;

      this.fallingSwords = [
        ...this.fallingSwords,
        { id: this.nextId(), owner: id, x, z, steps: 0 },
      ];
    }

    if (action.kind === "arrowRain" && isNow(action, RAIN_SHOT.releasesAt)) {
      const { x, z } = action.target;

      this.arrowRains = [
        ...this.arrowRains,
        { id: this.nextId(), owner: id, kind: rainOf(player.hero), x, z, steps: 0 },
      ];
    }

    const shot = releasedArrow(player);

    if (shot !== null) {
      const straight = shootArrow(this.nextId(), id, shot, player);

      this.arrows = [...this.arrows, steadyArrow(straight, player, this.chance)];
    }
  }

  private nextId(): string {
    this.called += 1;

    return `skill-${this.called}`;
  }

  private moveSkills(): void {
    const heavy = [...this.dummies, ...this.horde.readHeavy()];

    this.whirlwinds = this.whirlwinds
      .map((wind) => {
        const next = stepWhirlwind(wind, heavy);

        this.horde.blow(wind, next);

        return next;
      })
      .filter((wind) => wind !== null);
    this.fallingSwords = this.fallingSwords.map(stepFallingSword).filter((sword) => sword !== null);

    for (const wind of this.whirlwinds) {
      this.land(wind.owner, landWhirlwind(wind, this.readFoes()));
    }

    for (const sword of this.fallingSwords) {
      this.land(sword.owner, landFallingSword(sword, this.readFoes()));
    }

    this.moveArrows();
  }

  private moveArrows(): void {
    this.arrowRains = this.arrowRains.map(stepArrowRain).filter((rain) => rain !== null);

    for (const rain of this.arrowRains) {
      this.land(rain.owner, landArrowRain(rain, this.readFoes()));
    }

    const flying: FlyingArrow[] = [];

    for (const before of this.arrows) {
      const { arrow, strike } = stepArrow(before, this.readFoes());

      this.land(before.owner, strike);

      if (arrow !== null) {
        flying.push(arrow);
      }
    }

    this.arrows = flying;
  }

  private land(who: string, strike: Strike | null): void {
    if (strike === null) {
      return;
    }

    const { kind, from, to, hits } = strike;

    this.events.push({ kind: "landed", who, strike: kind, from, to });

    for (const { foe, damage } of hits) {
      const { x, z } = foe;

      this.events.push({ kind: "hit", who, strike: kind, foe: foe.id, damage, from, x, z });

      const defeated = this.horde.hurt(foe.id, { strike: kind, damage, from });

      if (defeated !== null) {
        const { kind: enemy, height } = defeated;

        this.events.push({ kind: "defeated", who, foe: foe.id, enemy, height, x, z });
        this.countBoss(enemy);
        this.dropHeart({ x, z });
      }
    }

    this.gatherPower(who, powerFrom(strike));
  }

  private dropHeart({ x, z }: GroundPoint): void {
    if (this.chance() < HEART.chance) {
      this.hearts = [...this.hearts, { id: this.nextId(), x, z, steps: 0 }];
    }
  }

  private moveHearts(): void {
    this.hearts = this.hearts
      .map(stepHeart)
      .filter((heart) => heart !== null)
      .filter((heart) => !this.takeHeart(heart));
  }

  /** If somebody took it now. */
  private takeHeart(heart: Heart): boolean {
    const taker = [...this.players].find(([, player]) => canTakeHeart(heart, player));

    if (taker === undefined) {
      return false;
    }

    const [who, player] = taker;
    const healed = healPlayer(player);
    const { x, z } = player;

    this.players.set(who, healed);
    this.events.push({ kind: "healed", who, health: healed.health - player.health, x, z });

    return true;
  }

  private countBoss(enemy: EnemyKind): void {
    const boss = findBoss(enemy);

    if (boss === null || this.defeatedBosses.includes(boss)) {
      return;
    }

    this.defeatedBosses = [...this.defeatedBosses, boss];

    if (MINI_BOSSES.every((mini) => this.defeatedBosses.includes(mini))) {
      this.horde.callKing();
    }
  }

  private movePhase(): void {
    const next = nextPhase(this.phase);

    if (next === null || !this.defeatedBosses.includes("kingCashew")) {
      return;
    }

    this.restedSteps += 1;

    if (this.restedSteps >= stepsIn(PHASE_REST_SECONDS)) {
      this.startPhase(next);
    }
  }

  /** Everybody starts it at the ranch, whole again, even who had fallen. Only the power stays. */
  private startPhase(phase: Phase): void {
    this.phase = phase;
    this.restedSteps = 0;
    this.horde = new Horde(growEnemies(phase));
    this.whirlwinds = [];
    this.fallingSwords = [];
    this.arrows = [];
    this.arrowRains = [];
    this.hearts = [];
    this.defeatedBosses = [];

    for (const [id, { hero, power }] of this.players) {
      this.place(id, { ...this.arrive(id, "ranch", hero), power });
    }
  }

  private gatherPower(who: string, more: number): void {
    const player = this.players.get(who);

    // Who left the match may still have a wind blowing in it.
    if (player === undefined || more === 0 || hasFullPower(player)) {
      return;
    }

    const stronger = { ...player, power: Math.min(player.power + more, SKY_SWORD.damageToFill) };

    this.players.set(who, stronger);

    if (hasFullPower(stronger)) {
      this.events.push({ kind: "powerFull", who });
    }
  }

  private moveDummies(): void {
    const bodies = [...this.players.values()].filter((player) => !isFallen(player));

    this.dummies = this.dummies.map((dummy) => stepDummy(dummy, bodies));

    for (const dummy of this.dummies) {
      for (const [id, player] of this.players) {
        if (isHitByDummy(dummy, player)) {
          this.takeBlow(id, dummy, DUMMY_STRIKE.damage);
        }
      }
    }
  }

  /** The ranch is home: no cashew goes after who is there. */
  private moveEnemies(): void {
    const preys = [...this.players.values()].filter(
      (player) => !isFallen(player) && distanceToArea(RANCH, player.x, player.z) > 0,
    );

    for (const deed of this.horde.step(preys)) {
      this.events.push(deed);

      if (deed.kind === "blast") {
        this.takeBlast(deed);
      }
    }
  }

  private takeBlast({ foe, x, z, radius, damage }: Extract<EnemyDeed, { kind: "blast" }>): void {
    const enemy = this.horde.find(foe);

    for (const [id, player] of this.players) {
      if (enemy !== undefined && Math.hypot(player.x - x, player.z - z) <= radius) {
        this.takeBlow(id, enemy, damage);
      }
    }
  }

  private takeBlow(id: string, foe: Foe, damage: number): void {
    const player = this.players.get(id);

    if (player === undefined) {
      return;
    }

    const { x, z } = player;
    const answer = deflect(player, foe);

    if (answer !== null && answer.action.kind === "counter") {
      const { isPerfect } = answer.action;

      this.players.set(id, answer);
      this.events.push({ kind: "deflected", who: id, foe: foe.id, isPerfect, x, z });

      return;
    }

    const hurt = hurtPlayer(player, damage);

    if (hurt === player) {
      return;
    }

    this.players.set(id, hurt);
    this.events.push({ kind: "hurt", who: id, damage, x, z });

    if (isFallen(hurt)) {
      this.events.push({ kind: "fell", who: id, x, z });
    }
  }
}
