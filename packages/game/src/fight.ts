import type { Blessing } from "./blessings/blessings";
import { Miracles } from "./blessings/miracles";
import { drinkBlood } from "./combat/axe/bat-night";
import { Care } from "./combat/bonfire/care";
import { CalledSkills } from "./combat/called/called-skills";
import type { Field } from "./combat/called/field";
import type { Foe } from "./combat/foe";
import { baitOf } from "./combat/leaves/leaf-form";
import { spendPride } from "./combat/leaves/leaf-guard";
import { butterfliesBetween, keepRebuildWait } from "./combat/paper/paper-body";
import { blowOfBlast, blowOfDummy } from "./combat/received/enemy-blow";
import { type LandedBlow, LateBlows } from "./combat/received/late-blows";
import { takeBlow } from "./combat/received/take-blow";
import { rewardMark, settleStorm } from "./combat/storm/storm-guard";
import { landStorm } from "./combat/storm/storm-strikes";
import { landStrike, powerFrom, type Strike } from "./combat/strikes";
import { damageBy } from "./combat/wounds/damage";
import { dropsOn } from "./combat/wounds/drops";
import { readPrey } from "./enemies/attacks/choose-attack";
import { type Enemy, isEnemy } from "./enemies/enemy";
import { growEnemies, Horde } from "./enemies/horde";
import { prizeOf } from "./enemies/prizes";
import { advanceGoals } from "./finale/ending";
import { createChance } from "./geometry/chance";
import type { GroundPoint } from "./geometry/shapes";
import { isHome, landOf } from "./map/lands/lands";
import type { PlaceName } from "./map/places";
import type { MatchEvent } from "./match-event";
import type { Phase } from "./phase";
import { PhaseProgress } from "./phase-progress";
import { arriveAt } from "./players/arrival";
import { type Body, stepBody, Wishes } from "./players/body";
import type { Command } from "./players/command";
import { type Build, type Kit, placePlayer, type Player } from "./players/player";
import { newsOf } from "./players/player-news";
import { gatherPower } from "./players/power";
import { fillPurses, payPurses } from "./players/purse";
import { drinkCajuina } from "./players/vitals/cajuina";
import { FallenHearts } from "./players/vitals/fallen-hearts";
import { isFallen } from "./players/vitals/health";
import { REBIRTH } from "./rebirth/hearth";
import { Rebirths } from "./rebirth/rebirths";
import { followTrace, type Trace } from "./rebirth/trace";
import { readOpenBarks } from "./ritual/bound-trees";
import { isGuest } from "./ritual/guests";
import { Ritual } from "./ritual/ritual";
import type { Surroundings } from "./surroundings";
import { Tallies, type Tally } from "./tallies";
import { stepsIn } from "./time";
import { type Dummy, DUMMY_STRIKE, isStriking, placeDummies, stepDummy } from "./training/dummies";

/** Null when another seat already used the last drink. */
export type TakeDrink = (id: string) => number | null;

/** The players and what happens to them. It keeps the order of a step, and each part does its own work. */
export class Fight {
  readonly players = new Map<string, Player>();
  private readonly wishes = new Wishes();
  private readonly blows = new LateBlows();
  private horde: Horde;
  progress: PhaseProgress;
  called: CalledSkills;
  dummies: Dummy[];
  hearts: FallenHearts;
  private rebirths: Rebirths;
  ritual: Ritual;
  /** What each person did until the match was won. Null before that. */
  results: ReadonlyMap<string, Tally> | null = null;
  private readonly miracles: Miracles;
  private readonly tallies = new Tallies();
  private readonly care = new Care(this.players, this.tallies);
  private events: MatchEvent[] = [];
  private named = 0;
  private readonly chance: () => number;
  private readonly field: Field = {
    readFoes: () => [...this.readFoes(), ...this.ritual.trees.readBarks()],
    readHeavy: () => [...this.dummies, ...this.horde.readHeavy()],
    readCrowd: () => this.horde, // another one comes with each phase
    land: (owner, strike) => {
      this.land(owner, strike);
    },
    gather: (owner, gain) => {
      gatherPower(this.players, owner, gain, this.events);
    },
    findOwner: (id) => {
      const owner = this.players.get(id);

      return owner === undefined || isFallen(owner) ? null : owner;
    },
  };

  constructor(phase: Phase = 1, horde = new Horde(growEnemies(phase)), seed = 1) {
    this.progress = new PhaseProgress(phase);
    this.horde = horde;
    this.dummies = placeDummies(phase);
    this.chance = createChance(seed);
    this.called = new CalledSkills(() => this.createId(), this.chance);
    this.hearts = new FallenHearts(this.chance, () => this.createId());
    this.rebirths = new Rebirths(phase);
    this.ritual = new Ritual(phase);
    this.miracles = new Miracles(this.players, this.chance);
  }

  get enemies(): readonly Enemy[] {
    return this.horde.enemies;
  }

  readSurroundings(): Surroundings {
    const { dummies, enemies } = this;
    const { phase, defeatedBosses, finale } = this.progress;

    return {
      dummies,
      enemies,
      ...this.called.read(),
      mines: this.horde.mines,
      rocks: this.horde.rocks,
      hearts: this.hearts.now,
      phase,
      defeatedBosses,
      trees: this.ritual.trees.now,
      rite: this.ritual.read(),
      hope: this.rebirths.read(),
      finale,
    };
  }

  /** The command must be clean. The delay says how many steps in the past they see the match. */
  wish(id: string, command: Command, delay = 0): void {
    this.wishes.add(id, command, delay);

    if (command.wants.includes("whirlwind")) {
      this.called.calm(id);
    }
  }

  readBody(id: string): Body | undefined {
    const player = this.players.get(id);

    return player === undefined ? undefined : { player, presses: this.wishes.of(id).presses };
  }

  /** Somebody who has just arrived in a place, beside who is already there. */
  arrive(id: string, place: PlaceName, build: Build): Player {
    return this.appear(id, landOf(this.progress.phase).places[place], build);
  }

  /** Somebody who was not in the match enters it, and chooses as much as who saw its beginning. */
  enter(id: string, place: PlaceName, build: Kit & Pick<Build, "hero">): void {
    const gifts = this.miracles.welcome();

    this.tallies.start(id);
    this.place(id, this.arrive(id, place, { ...build, gifts, rebirths: 0, purse: 0 }));
  }

  /** Who has just entered may have been here before, and is not better now than when they left. */
  recall(id: string, trace: Trace | null): void {
    const player = this.players.get(id);

    if (player !== undefined && trace !== null) {
      this.place(id, followTrace(player, trace, this.now));
    }
  }

  /** Puts somebody in the match, or in another place of it, with no wish left. */
  place(id: string, player: Player): void {
    this.players.set(id, player);
    this.wishes.forget(id);
    this.blows.forget(id);
  }

  /** Tells how they were. Null when they were not in the match. */
  remove(id: string): Trace | null {
    const player = this.players.get(id);

    this.players.delete(id);
    this.tallies.forget(id);
    this.miracles.forget(id);
    this.wishes.forget(id);
    this.blows.forget(id);

    return player === undefined ? null : { ...this.now, player };
  }

  step(takeDrink?: TakeDrink): MatchEvent[] {
    const before = new Map<string, GroundPoint>(this.players);

    this.events = this.miracles.takeNews();

    for (const [id, player] of this.players) {
      this.movePlayer(id, player, takeDrink);
    }

    this.horde.face(this.players.size);
    this.called.step(this.field);
    this.care.warm(this.called.hearths, this.events);
    this.landAll(this.horde.readTargets().flatMap(dropsOn));
    this.landAll(this.miracles.burn(this.readFoes()));
    this.moveDummies();
    this.moveEnemies(before);
    this.landBlows();
    this.events.push(...this.hearts.step(this.players));
    this.helpFallen();

    advanceGoals(this, this.horde, this.events);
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
    const { held, presses } = this.wishes.of(id);

    const foes = this.readAims();
    const ready = presses.has("drink") ? this.drink(id, before, takeDrink) : before;
    const near = { foes, rocks: this.horde.rocks };
    const { player, presses: left } = stepBody({ player: ready, presses }, held, near);

    this.players.set(id, player);
    this.wishes.leave(id, left);

    this.events.push(...newsOf(id, ready, player));
    this.called.call(id, player, foes);
    this.care.cover(id, this.events);

    const strike = landStrike(player, this.field.readFoes(), this.blowAnsweredBy(player));

    if (strike !== null) {
      this.land(id, strike);
    }

    for (const more of landStorm(ready, player, this.field.readFoes())) {
      this.land(id, more);
    }
  }

  private drink(who: string, before: Player, takeDrink?: TakeDrink): Player {
    const player = drinkCajuina(before, takeDrink === undefined ? undefined : () => takeDrink(who));
    const { x, z } = player;
    const health = player.health - before.health;

    if (health > 0) {
      this.events.push({ kind: "drank", who, health, x, z });
    }

    return player;
  }

  /** Everybody that a blade can hurt now. */
  private readFoes(): Foe[] {
    return [...this.dummies, ...this.horde.readTargets()];
  }

  /** Who a move turns to: also the barks that somebody can already break. */
  private readAims(): Foe[] {
    const { phase, defeatedBosses } = this.progress;

    return [...this.readFoes(), ...readOpenBarks(phase, this.ritual.trees.now, defeatedBosses)];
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

  private get now(): Omit<Trace, "player"> {
    return { phase: this.progress.phase, losses: this.rebirths.read().losses };
  }

  private appear(id: string, middle: GroundPoint, build: Build): Player {
    const others = [...this.players].filter(([other]) => other !== id).map(([, player]) => player);

    return placePlayer(arriveAt(middle, others), build);
  }

  /** Who fell is taken to the campfire, and stands again when a friend stays there with them. */
  private helpFallen(): void {
    const id = this.rebirths.step(this.players, this.events);
    const player = id === null ? undefined : this.players.get(id);

    if (id !== null && player !== undefined) {
      this.beBornAgain(id, player);
    }
  }

  /** Who fell stands right there, with a little less health than before. */
  private beBornAgain(id: string, before: Player): void {
    const { x, z, rebirths } = before;
    const born = keepRebuildWait(
      placePlayer({ x, z }, { ...before, rebirths: rebirths + 1 }),
      before,
    );

    this.rebirths.spend(id);
    this.place(id, { ...born, safeSteps: stepsIn(REBIRTH.safeSeconds) });
    this.events.push({ kind: "rose", who: id, x, z });
  }

  /** The name of something that appears during the match. */
  private createId(): string {
    this.named += 1;

    return `skill-${this.named}`;
  }

  private land(who: string, all: Strike): void {
    const { kind, from, to } = all;

    let caused = 0;

    this.events.push({ kind: "landed", who, strike: kind, from, to });

    // The barks take their share first, and nothing that comes after counts them.
    const strike = this.ritual.trees.receive(who, all, this.progress.defeatedBosses, this.events);

    for (const { foe, damage: usual } of strike.hits) {
      const { x, z } = foe;
      const share = this.horde.shareFelt(foe.id, { strike: kind, from });
      const damage = damageBy(this.players.get(who), kind, usual, this.chance) * share;

      this.events.push({ kind: "hit", who, strike: kind, foe: foe.id, damage, from, x, z });

      if (share < 1) {
        this.events.push({ kind: "blocked", foe: foe.id, x, z });
      }

      const before = this.horde.healthOf(foe.id);
      const defeated = this.horde.hurt(foe.id, { who, strike: kind, damage, from });

      const lost = before - this.horde.healthOf(foe.id);

      this.tallies.add(who, { damage: lost });
      caused += isEnemy(foe) ? lost : damage; // a dummy has no health to lose

      if (defeated !== null) {
        this.countDefeat(who, defeated);
        rewardMark(this.players, who, defeated.id);
      }
    }

    spendPride(this.players, who, strike);

    // The usual damage, so that the power is always a whole number and no upgrade fills it sooner.
    gatherPower(this.players, who, { power: powerFrom(strike) }, this.events);
    drinkBlood(this.players, who, { strike, caused }, this.events);
    settleStorm(this.players, who, { strike, caused });

    const answer = this.miracles.answer(who, strike, () => this.readFoes());

    if (answer !== null) {
      this.land(who, answer);
    }
  }

  /** Wounds and fires hurt by themselves, for who opened them. */
  private landAll(strikes: readonly { who: string; strike: Strike }[]): void {
    for (const { who, strike } of strikes) {
      this.land(who, strike);
    }
  }

  private countDefeat(who: string, defeated: Enemy): void {
    const { id: foe, kind: enemy, height, phase, x, z } = defeated;
    const coins = isGuest(defeated) ? 0 : prizeOf(enemy, phase);

    this.events.push({ kind: "defeated", who, foe, enemy, height, coins, x, z });
    this.tallies.add(who, { defeats: 1 });
    fillPurses(this.players, coins);

    // After the last king there is nobody left to use it on.
    if (this.progress.count(enemy) && !this.progress.isDecided) {
      this.miracles.give();
    }

    this.events.push(...this.miracles.drinkSap(who));
    this.hearts.drop({ x, z });
  }

  /** The coins of the phase only count when its last boss falls. */
  private pay(): void {
    const paid = payPurses(this.players);

    for (const { who, coins } of paid) {
      this.tallies.add(who, { coins });
    }

    this.events.push(...paid);
  }

  private movePhase(): void {
    // Also who came back with coins after the last boss fell.
    if (this.progress.hasFallenLast) {
      this.pay();
    }

    const next = this.progress.step();

    if (next !== null) {
      this.startPhase(next);

      return;
    }

    if (!this.progress.hasFallenLast && this.rebirths.isOver(this.players)) {
      this.startAgain();

      return;
    }

    if (this.progress.isWon) {
      this.results ??= this.tallies.copy();
    }
  }

  /** Everybody fell. What they won in the phase is gone, and what they had before it stays. */
  private startAgain(): void {
    const { phase, losses } = this.now;

    this.miracles.loseLatest();

    for (const [id, player] of this.players) {
      this.players.set(id, { ...player, power: 0 });
    }

    this.startPhase(phase, losses + 1);
  }

  /** Everybody starts it at home, whole again, even who had fallen. Only the power stays. */
  private startPhase(phase: Phase, losses = 0): void {
    this.progress = new PhaseProgress(phase, losses);
    this.horde = new Horde(growEnemies(phase));
    this.dummies = placeDummies(phase);
    this.called = new CalledSkills(() => this.createId(), this.chance);
    this.hearts = new FallenHearts(this.chance, () => this.createId());
    this.rebirths = new Rebirths(phase, losses);
    this.ritual = new Ritual(phase);
    this.miracles.putOut();
    this.miracles.keep();

    for (const [id, player] of this.players) {
      const build = { ...player, rebirths: 0, purse: 0 };

      this.place(id, { ...this.arrive(id, "ranch", build), power: player.power });
    }
  }

  private moveDummies(): void {
    const bodies = [...this.players.values()].filter((player) => !isFallen(player));

    this.dummies = this.dummies.map((dummy) => stepDummy(dummy, bodies));

    for (const dummy of this.dummies.filter(isStriking)) {
      this.strikeAll(blowOfDummy(dummy));
    }
  }

  /** The ranch is home: no cashew goes after who is there. */
  private moveEnemies(before: ReadonlyMap<string, GroundPoint>): void {
    const preys = [...this.players]
      .filter(([, player]) => !isFallen(player) && !isHome(player))
      .map(([id, player]) => {
        const bait = baitOf(player);

        return bait === null
          ? readPrey(player, before.get(id) ?? player, player.ailment?.kind)
          : readPrey(bait, bait);
      });

    this.rebirths.holdBosses(this.players);

    const { rocks } = this.horde;

    for (const deed of this.horde.step(preys, this.rebirths.read().canBossesHeal)) {
      this.events.push(deed);

      const enemy = deed.kind === "blast" ? this.horde.find(deed.foe) : undefined;

      if (deed.kind === "blast" && enemy !== undefined) {
        this.strikeAll(blowOfBlast(enemy, deed, rocks));
      }
    }
  }

  private strikeAll(blow: LandedBlow): void {
    for (const id of this.players.keys()) {
      this.blows.add(id, blow);
    }
  }

  private landBlows(): void {
    for (const { who, ...blow } of this.blows.take((id) => this.wishes.of(id).delay)) {
      const player = this.players.get(who);

      // Nobody falls after the last boss of all, not even by what he had already thrown.
      if (player === undefined || this.progress.isDecided) {
        continue;
      }

      if (!blow.reaches(player)) {
        continue;
      }

      const after = takeBlow(who, player, blow, this.events);

      if (after !== player) {
        this.players.set(who, after);
        this.called.shed(who, after, butterfliesBetween(player, after), this.readFoes());
        const hit = { striker: blow.foe, horde: this.horde };
        this.care.thankOwner(player, after, hit, this.events);
      }

      if (!isFallen(player) && isFallen(after)) {
        this.tallies.add(who, { falls: 1 });
      }
    }
  }
}
