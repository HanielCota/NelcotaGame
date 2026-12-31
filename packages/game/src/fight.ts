import type { Action, MoveKind } from "./combat/action";
import { feedOnBlow } from "./combat/axe/bat-night";
import { BLEEDING } from "./combat/axe/bleeding";
import { type Called, CalledSkills, type Field } from "./combat/called/called-skills";
import type { Foe } from "./combat/foe";
import { cleanDelay, type LandedBlow, LateBlows } from "./combat/received/late-blows";
import { deflect } from "./combat/received/parry";
import { landStrike, powerFrom, type Strike, STRIKE_EFFECTS } from "./combat/strikes";
import { damageWith } from "./combat/upgrades";
import { isInShape } from "./enemies/attacks/shape";
import type { BossKind, Enemy } from "./enemies/enemy";
import { type EnemyDeed, growEnemies, Horde } from "./enemies/horde";
import type { Mine } from "./enemies/mines";
import { prizeOf } from "./enemies/prizes";
import { createChance } from "./geometry/chance";
import { distanceToArea, type GroundPoint } from "./geometry/shapes";
import { type PlaceName, RANCH } from "./map/places";
import type { MatchEvent } from "./match-event";
import type { Phase } from "./phase";
import { PhaseProgress } from "./phase-progress";
import { arriveAt } from "./players/arrival";
import { type Body, type Held, type Presses, rememberWants, stepBody } from "./players/body";
import { type Command, STANDING } from "./players/command";
import { type Build, gainPower, hasFullPower, placePlayer, type Player } from "./players/player";
import { drinkCajuina } from "./players/vitals/cajuina";
import { canRise, hurtPlayer, isFallen } from "./players/vitals/health";
import { canTakeHeart, healPlayer, HEART, type Heart, stepHeart } from "./players/vitals/hearts";
import { Tallies, type Tally } from "./tallies";
import {
  type Dummy,
  DUMMY_STRIKE,
  isHitByDummy,
  isStriking,
  placeDummies,
  stepDummy,
} from "./training/dummies";

/** What everybody sees in a match, besides the players. */
export interface Surroundings extends Called {
  readonly dummies: readonly Dummy[];
  readonly enemies: readonly Enemy[];
  /** What the bosses left on the ground, and blows up under who comes close. */
  readonly mines: readonly Mine[];
  readonly hearts: readonly Heart[];
  readonly phase: Phase;
  /** The goal of the phase: each boss counts once for everybody, even after it comes back. */
  readonly defeatedBosses: readonly BossKind[];
}

/** What somebody wants, and for how many steps each press still counts. */
interface Wish {
  readonly held: Held;
  /** How many steps in the past they see the match. */
  readonly delay: number;
  readonly presses: Presses;
}

const NO_WISH: Wish = { held: STANDING, delay: 0, presses: new Map() };

/** The move that began in the last step, or null. */
function startedMove(action: Action): MoveKind | null {
  if (action.kind === "free" || action.kind === "fallen") {
    return null;
  }

  return action.steps === 1 ? action.kind : null;
}

/** The players and what happens to them. It keeps the order of a step, and each part does its own work. */
export class Fight {
  readonly players = new Map<string, Player>();
  private readonly wishes = new Map<string, Wish>();
  private readonly blows = new LateBlows();
  private horde: Horde;
  progress: PhaseProgress;
  called: CalledSkills;
  dummies: Dummy[] = placeDummies();
  hearts: Heart[] = [];
  /** What each person did until the match was won. Null before that. */
  results: ReadonlyMap<string, Tally> | null = null;
  private readonly tallies = new Tallies();
  private events: MatchEvent[] = [];
  private named = 0;
  private readonly chance: () => number;
  private readonly field: Field = {
    readFoes: () => this.readFoes(),
    readHeavy: () => [...this.dummies, ...this.horde.readHeavy()],
    blow: (before, after) => {
      this.horde.blow(before, after);
    },
    land: (owner, strike) => {
      this.land(owner, strike);
    },
    findOwner: (id) => {
      const owner = this.players.get(id);

      return owner === undefined || isFallen(owner) ? null : owner;
    },
  };

  constructor(phase: Phase = 1, horde = new Horde(growEnemies(phase)), seed = 1) {
    this.progress = new PhaseProgress(phase);
    this.horde = horde;
    this.chance = createChance(seed);
    this.called = this.callNothing();
  }

  get enemies(): readonly Enemy[] {
    return this.horde.enemies;
  }

  readSurroundings(): Surroundings {
    const { dummies, enemies, hearts } = this;
    const { whirlwinds, fallingSwords, arrows, arrowRains, thrownAxes, batFlocks } = this.called;
    const { phase, defeatedBosses } = this.progress;

    return {
      dummies,
      enemies,
      whirlwinds,
      fallingSwords,
      arrows,
      arrowRains,
      thrownAxes,
      batFlocks,
      mines: this.horde.mines,
      hearts,
      phase,
      defeatedBosses,
    };
  }

  /** The command must be clean. The delay says how many steps in the past they see the match. */
  wish(id: string, { wants, ...held }: Command, delay = 0): void {
    const { presses } = this.wishes.get(id) ?? NO_WISH;

    this.wishes.set(id, {
      held,
      delay: cleanDelay(delay),
      presses: rememberWants(presses, wants),
    });

    if (wants.includes("whirlwind")) {
      this.called.calm(id);
    }
  }

  readBody(id: string): Body | undefined {
    const player = this.players.get(id);

    if (player === undefined) {
      return undefined;
    }

    return { player, presses: (this.wishes.get(id) ?? NO_WISH).presses };
  }

  /** Somebody who has just arrived in a place, beside who is already there. */
  arrive(id: string, place: PlaceName, { hero, levels, outfit, drinks }: Build): Player {
    const others = [...this.players].filter(([other]) => other !== id).map(([, player]) => player);

    return placePlayer(arriveAt(place, others), { hero, levels, outfit, drinks });
  }

  /** Somebody who was not in the match enters it. */
  enter(id: string, place: PlaceName, build: Build): void {
    this.tallies.start(id);
    this.place(id, this.arrive(id, place, build));
  }

  /** Puts somebody in the match, or in another place of it, with no wish left. */
  place(id: string, player: Player): void {
    this.players.set(id, player);
    this.wishes.delete(id);
    this.blows.forget(id);
  }

  remove(id: string): void {
    this.players.delete(id);
    this.tallies.forget(id);
    this.wishes.delete(id);
    this.blows.forget(id);
  }

  step(): MatchEvent[] {
    this.events = [];

    for (const [id, player] of this.players) {
      this.movePlayer(id, player);
    }

    this.called.step(this.field);
    this.dripWounds();
    this.moveDummies();
    this.moveEnemies();
    this.landBlows();
    this.moveHearts();
    this.movePhase();

    return this.events;
  }

  /** How many drinks somebody still has, when they also spend them somewhere else. */
  restock(id: string, drinks: number): void {
    const player = this.players.get(id);

    if (player !== undefined) {
      this.players.set(id, { ...player, drinks });
    }
  }

  private movePlayer(id: string, before: Player): void {
    const wish = this.wishes.get(id) ?? NO_WISH;
    const { held, presses } = wish;

    if (presses.has("rise") && canRise(before)) {
      this.rise(id, before);

      return;
    }

    const foes = this.readFoes();
    const { player, presses: left } = stepBody(
      { player: presses.has("drink") ? this.drink(id, before) : before, presses },
      held,
      foes,
    );
    const { action, x, z } = player;
    const started = startedMove(action);

    this.players.set(id, player);
    this.wishes.set(id, { ...wish, presses: left });

    if (started !== null) {
      this.events.push({ kind: "started", who: id, move: started, x, z });
    }

    this.called.call(id, player);

    const strike = landStrike(player, foes, this.blowAnsweredBy(player));

    if (strike !== null) {
      this.land(id, strike);
    }
  }

  private drink(who: string, before: Player): Player {
    const player = drinkCajuina(before);

    if (player !== before) {
      const { x, z, health } = player;

      this.events.push({ kind: "drank", who, health: health - before.health, x, z });
    }

    return player;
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
  private rise(id: string, build: Build): void {
    const player = this.arrive(id, "ranch", build);
    const { x, z } = player;

    this.place(id, player);
    this.events.push({ kind: "rose", who: id, x, z });
  }

  private callNothing(): CalledSkills {
    return new CalledSkills(() => this.createId(), this.chance);
  }

  /** The name of something that appears during the match. */
  private createId(): string {
    this.named += 1;

    return `skill-${this.named}`;
  }

  private land(who: string, strike: Strike): void {
    const { kind, from, to, hits } = strike;

    // Who left the match may still have an arrow flying in it.
    const level = this.players.get(who)?.levels[STRIKE_EFFECTS[kind].move] ?? 0;

    this.events.push({ kind: "landed", who, strike: kind, from, to });

    for (const { foe, damage: usual } of hits) {
      const { x, z } = foe;
      const damage = damageWith(level, usual);

      this.events.push({ kind: "hit", who, strike: kind, foe: foe.id, damage, from, x, z });

      const before = this.horde.healthOf(foe.id);
      const defeated = this.horde.hurt(foe.id, { who, strike: kind, damage, from });

      this.tallies.add(who, { damage: before - this.horde.healthOf(foe.id) });

      if (defeated !== null) {
        const { kind: enemy, height, phase } = defeated;
        const coins = prizeOf(enemy, phase);

        this.events.push({ kind: "defeated", who, foe: foe.id, enemy, height, coins, x, z });
        this.tallies.add(who, { defeats: 1 });
        this.tallies.addToAll({ coins });

        if (this.progress.count(enemy)) {
          this.horde.callKing();
        }

        this.dropHeart({ x, z });
      }
    }

    // The usual damage, so that the power is always a whole number and no hero fills it sooner.
    this.gatherPower(who, powerFrom(strike));
    this.feed(who, strike);
  }

  /** In the night of the bat, a blow that hits somebody gives health back. */
  private feed(who: string, { kind, hits }: Strike): void {
    const player = this.players.get(who);

    if (player === undefined || hits.length === 0 || !STRIKE_EFFECTS[kind].feeds) {
      return;
    }

    const fed = feedOnBlow(player);

    if (fed !== player) {
      this.heal(who, player, fed);
    }
  }

  private heal(who: string, { health, x, z }: Player, healed: Player): void {
    this.players.set(who, healed);
    this.events.push({ kind: "healed", who, health: healed.health - health, x, z });
  }

  /** The wounds hurt by themselves, for who opened them. */
  private dripWounds(): void {
    for (const foe of this.horde.readDripping()) {
      const here = { x: foe.x, z: foe.z };
      const hits = [{ foe, damage: BLEEDING.damagePerSecond }];

      if (foe.woundedBy !== null) {
        this.land(foe.woundedBy, { kind: "bleeding", from: here, to: here, hits });
      }
    }
  }

  private dropHeart({ x, z }: GroundPoint): void {
    if (this.chance() < HEART.chance) {
      this.hearts = [...this.hearts, { id: this.createId(), x, z, steps: 0 }];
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

    this.heal(who, player, healPlayer(player));

    return true;
  }

  private movePhase(): void {
    const next = this.progress.step();

    if (next !== null) {
      this.startPhase(next);

      return;
    }

    if (this.progress.isWon) {
      this.results ??= this.tallies.copy();
    }
  }

  /** Everybody starts it at the ranch, whole again, even who had fallen. Only the power stays. */
  private startPhase(phase: Phase): void {
    this.progress = new PhaseProgress(phase);
    this.horde = new Horde(growEnemies(phase));
    this.called = this.callNothing();
    this.hearts = [];

    for (const [id, player] of this.players) {
      this.place(id, { ...this.arrive(id, "ranch", player), power: player.power });
    }
  }

  private gatherPower(who: string, more: number): void {
    const player = this.players.get(who);

    // Who left the match may still have a wind blowing in it.
    if (player === undefined || more === 0 || hasFullPower(player)) {
      return;
    }

    const stronger = gainPower(player, more);

    this.players.set(who, stronger);

    if (hasFullPower(stronger)) {
      this.events.push({ kind: "powerFull", who });
    }
  }

  private moveDummies(): void {
    const bodies = [...this.players.values()].filter((player) => !isFallen(player));

    this.dummies = this.dummies.map((dummy) => stepDummy(dummy, bodies));

    for (const dummy of this.dummies.filter(isStriking)) {
      this.strikeAll({
        foe: dummy,
        damage: DUMMY_STRIKE.damage,
        reaches: (body) => isHitByDummy(dummy, body),
      });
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

  private takeBlast(blast: Extract<EnemyDeed, { kind: "blast" }>): void {
    const enemy = this.horde.find(blast.foe);

    if (enemy !== undefined) {
      this.strikeAll({
        foe: enemy,
        damage: blast.damage,
        reaches: (body) => isInShape(blast.shape, body),
      });
    }
  }

  private strikeAll(blow: LandedBlow): void {
    for (const id of this.players.keys()) {
      this.blows.add(id, blow);
    }
  }

  private landBlows(): void {
    for (const { who, foe, damage, reaches } of this.blows.take(
      (id) => this.wishes.get(id)?.delay ?? 0,
    )) {
      const player = this.players.get(who);

      if (player !== undefined && reaches(player)) {
        this.takeBlow(who, foe, damage);
      }
    }
  }

  private takeBlow(id: string, foe: Foe, damage: number): void {
    const player = this.players.get(id);

    // Nobody falls behind the results of a match that is won.
    if (player === undefined || this.progress.isWon) {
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
      this.tallies.add(id, { falls: 1 });
    }
  }
}
