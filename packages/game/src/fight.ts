import { blessedDamage, blessedPower, type Blessing } from "./blessings/blessings";
import { Miracles } from "./blessings/miracles";
import { startedMove } from "./combat/action";
import { feedOwner } from "./combat/axe/bat-night";
import { BLEEDING } from "./combat/axe/bleeding";
import { type Called, CalledSkills, type Field } from "./combat/called/called-skills";
import type { Foe } from "./combat/foe";
import { cleanDelay, type LandedBlow, LateBlows } from "./combat/received/late-blows";
import { takeBlow } from "./combat/received/take-blow";
import {
  landStrike,
  powerFrom,
  type Strike,
  STRIKE_EFFECTS,
  type StrikeKind,
} from "./combat/strikes";
import { damageWith } from "./combat/upgrades";
import { ATTACKS } from "./enemies/attacks/attacks";
import { readPrey } from "./enemies/attacks/choose-attack";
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
import { drainIn } from "./players/vitals/ailments";
import { drinkCajuina } from "./players/vitals/cajuina";
import { FallenHearts } from "./players/vitals/fallen-hearts";
import { canRise, isFallen } from "./players/vitals/health";
import type { Heart } from "./players/vitals/hearts";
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

/** Null when another seat already used the last drink. */
export type TakeDrink = (id: string) => number | null;

/** The players and what happens to them. It keeps the order of a step, and each part does its own work. */
export class Fight {
  readonly players = new Map<string, Player>();
  private readonly wishes = new Map<string, Wish>();
  private readonly blows = new LateBlows();
  private horde: Horde;
  progress: PhaseProgress;
  called: CalledSkills;
  dummies: Dummy[] = placeDummies();
  hearts: FallenHearts;
  /** What each person did until the match was won. Null before that. */
  results: ReadonlyMap<string, Tally> | null = null;
  private readonly miracles: Miracles;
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
    this.hearts = this.dropNothing();
    this.miracles = new Miracles(this.players, this.chance);
  }

  get enemies(): readonly Enemy[] {
    return this.horde.enemies;
  }

  readSurroundings(): Surroundings {
    const { dummies, enemies } = this;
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
      hearts: this.hearts.now,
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
  arrive(id: string, place: PlaceName, { hero, levels, outfit, drinks, gifts }: Build): Player {
    const others = [...this.players].filter(([other]) => other !== id).map(([, player]) => player);

    return placePlayer(arriveAt(place, others), { hero, levels, outfit, drinks, gifts });
  }

  /** Somebody who was not in the match enters it, and chooses as much as who saw its beginning. */
  enter(id: string, place: PlaceName, build: Omit<Build, "gifts">): void {
    this.tallies.start(id);
    this.place(id, this.arrive(id, place, { ...build, gifts: this.miracles.welcome() }));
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
    this.miracles.forget(id);
    this.wishes.delete(id);
    this.blows.forget(id);
  }

  step(takeDrink?: TakeDrink): MatchEvent[] {
    const before = new Map<string, GroundPoint>(this.players);

    this.events = this.miracles.takeNews();

    for (const [id, player] of this.players) {
      this.movePlayer(id, player, takeDrink);
    }

    this.horde.face(this.players.size);
    this.called.step(this.field);
    this.dripWounds();
    this.burn();
    this.moveDummies();
    this.moveEnemies(before);
    this.landBlows();
    this.events.push(...this.hearts.step(this.players));
    this.movePhase();

    return this.events;
  }

  /** Somebody chooses one of the blessings that they are offered. */
  bless(id: string, blessing: Blessing): void {
    this.miracles.choose(id, blessing);
  }

  /** How many drinks somebody still has, when they also spend them somewhere else. */
  restock(id: string, drinks: number): void {
    const player = this.players.get(id);

    if (player !== undefined) {
      this.players.set(id, { ...player, drinks });
    }
  }

  private movePlayer(id: string, before: Player, takeDrink?: TakeDrink): void {
    const wish = this.wishes.get(id) ?? NO_WISH;
    const { held, presses } = wish;

    if (presses.has("rise") && canRise(before)) {
      this.rise(id, before);

      return;
    }

    const foes = this.readFoes();
    const ready = presses.has("drink") ? this.drink(id, before, takeDrink) : before;
    const { player, presses: left } = stepBody({ player: ready, presses }, held, foes);
    const { action, x, z } = player;
    const started = startedMove(action);
    const drain = drainIn(ready);

    this.players.set(id, player);
    this.wishes.set(id, { ...wish, presses: left });

    if (started !== null) {
      this.events.push({ kind: "started", who: id, move: started, x, z });
    }

    if (drain !== null) {
      this.events.push({ kind: "drained", who: id, ...drain, x, z });
    }

    this.called.call(id, player);

    const strike = landStrike(player, foes, this.blowAnsweredBy(player));

    if (strike !== null) {
      this.land(id, strike);
    }
  }

  private drink(who: string, before: Player, takeDrink?: TakeDrink): Player {
    const player = drinkCajuina(before);

    if (player === before) {
      return before;
    }

    const drinks = takeDrink === undefined ? player.drinks : takeDrink(who);

    if (drinks === null) {
      return { ...before, drinks: 0 };
    }

    const { x, z, health } = player;

    this.events.push({ kind: "drank", who, health: health - before.health, x, z });

    return { ...player, drinks };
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

  private dropNothing(): FallenHearts {
    return new FallenHearts(this.chance, () => this.createId());
  }

  /** The name of something that appears during the match. */
  private createId(): string {
    this.named += 1;

    return `skill-${this.named}`;
  }

  private land(who: string, strike: Strike): void {
    const { kind, from, to, hits } = strike;

    this.events.push({ kind: "landed", who, strike: kind, from, to });

    for (const { foe, damage: usual } of hits) {
      const { x, z } = foe;
      const damage = this.damageOf(who, kind, usual);

      this.events.push({ kind: "hit", who, strike: kind, foe: foe.id, damage, from, x, z });

      const before = this.horde.healthOf(foe.id);
      const defeated = this.horde.hurt(foe.id, { who, strike: kind, damage, from });

      this.tallies.add(who, { damage: before - this.horde.healthOf(foe.id) });

      if (defeated !== null) {
        this.countDefeat(who, defeated);
      }
    }

    // The usual damage, so that the power is always a whole number and no upgrade fills it sooner.
    this.gatherPower(who, powerFrom(strike));
    feedOwner(this.players, who, strike, this.events);

    const answer = this.miracles.answer(who, strike, () => this.readFoes());

    if (answer !== null) {
      this.land(who, answer);
    }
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

  private damageOf(who: string, kind: StrikeKind, usual: number): number {
    const player = this.players.get(who);
    const { move } = STRIKE_EFFECTS[kind];

    // Who left the match may still have an arrow flying in it.
    if (player === undefined) {
      return usual;
    }

    const damage = move === null ? usual : damageWith(player.levels[move], usual);

    return blessedDamage(player, damage, this.chance);
  }

  private countDefeat(who: string, { id: foe, kind: enemy, height, phase, x, z }: Enemy): void {
    const coins = prizeOf(enemy, phase);
    const fallen = this.progress.defeatedBosses.length;

    this.events.push({ kind: "defeated", who, foe, enemy, height, coins, x, z });
    this.tallies.add(who, { defeats: 1 });
    this.tallies.addToAll({ coins });

    if (this.progress.count(enemy)) {
      this.horde.callKing();
    }

    // After the last king there is nobody left to use it on.
    if (this.progress.defeatedBosses.length > fallen && !this.progress.isDecided) {
      this.miracles.give();
    }

    this.events.push(...this.miracles.drinkSap(who));
    this.hearts.drop({ x, z });
  }

  /** What the fires of the embers hurt in this step. */
  private burn(): void {
    for (const { who, strike } of this.miracles.burn(this.readFoes())) {
      this.land(who, strike);
    }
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
    this.hearts = this.dropNothing();
    this.miracles.putOut();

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

    const stronger = gainPower(player, blessedPower(player, more));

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
        ailment: null,
        reaches: (body) => isHitByDummy(dummy, body),
      });
    }
  }

  /** The ranch is home: no cashew goes after who is there. */
  private moveEnemies(before: ReadonlyMap<string, GroundPoint>): void {
    const preys = [...this.players]
      .filter(([, player]) => !isFallen(player) && distanceToArea(RANCH, player.x, player.z) > 0)
      .map(([id, player]) => readPrey(player, before.get(id) ?? player));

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
        ailment: blast.attack === null ? null : (ATTACKS[blast.attack].ailment ?? null),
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
    for (const { who, reaches, ...blow } of this.blows.take(
      (id) => this.wishes.get(id)?.delay ?? 0,
    )) {
      const player = this.players.get(who);

      if (player === undefined || this.progress.isWon || !reaches(player)) {
        continue;
      }

      const after = takeBlow(who, player, blow, this.events);

      if (after !== player) {
        this.players.set(who, after);
      }

      if (!isFallen(player) && isFallen(after)) {
        this.tallies.add(who, { falls: 1 });
      }
    }
  }
}
