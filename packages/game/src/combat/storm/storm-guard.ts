import { mostHealthOf, type Player } from "../../players/player";
import { isFallen } from "../../players/vitals/health";
import type { LandedBlow } from "../received/late-blows";
import type { Strike, StrikeKind } from "../strikes";
import { hasSpeed, isAscended, type StormForm } from "./storm-form";
import { ASCENSION, DIVINE_SPEED, MARKED_DAGGER } from "./storm-skills";

/** They already say everything that they do. */
const WHOLE: ReadonlySet<StrikeKind> = new Set(["judgement", "judgementCut"]);

/** The blows of the dagger in his hand. */
const CUTS: ReadonlySet<StrikeKind> = new Set(["stormCut", "stormFinish"]);

/** Him after a blow that missed him, which he answers in the next step. Null when it gets to him. */
export function missedInStorm(player: Player, { foe }: Pick<LandedBlow, "foe">): Player | null {
  const { storm } = player;

  return storm === null || storm.guardSteps === 0
    ? null
    : { ...player, storm: { ...storm, missedBy: foe.id } };
}

/** The damage of a blow that does get to him. */
export function softenedByStorm(player: Player, damage: number): number {
  return isAscended(player) ? damage * ASCENSION.takenShare : damage;
}

function isTriple(player: Player, kind: StrikeKind): boolean {
  return CUTS.has(kind) && hasSpeed(player, DIVINE_SPEED.most);
}

/** The damage of a blow of his, with what the jumps and the supreme form add to it. */
export function strongerInStorm(player: Player, kind: StrikeKind, damage: number): number {
  if (player.storm === null || WHOLE.has(kind)) {
    return damage;
  }

  const ascended = isAscended(player) ? ASCENSION.damageShare : 1;
  const speed = hasSpeed(player, 3) ? DIVINE_SPEED.damageShare : 1;
  const triple = isTriple(player, kind) ? DIVINE_SPEED.tripleShare : 1;

  return damage * ascended * speed * triple;
}

function change(
  players: Map<string, Player>,
  who: string,
  next: (player: Player, storm: StormForm) => Player,
): void {
  const player = players.get(who);
  const storm = player?.storm ?? null;

  if (player !== undefined && storm !== null && !isFallen(player)) {
    players.set(who, next(player, storm));
  }
}

/** The triple cut spends all the speed, and the supreme form drinks from what he causes. */
export function settleStorm(
  players: Map<string, Player>,
  who: string,
  { strike, caused }: { strike: Strike; caused: number },
): void {
  if (strike.hits.length === 0) {
    return;
  }

  change(players, who, (player, storm) => {
    const drunk = isAscended(player) ? caused * ASCENSION.drinksShare : 0;
    const most = Math.max(mostHealthOf(player), player.health);

    return {
      ...player,
      health: Math.min(player.health + drunk, most),
      storm: isTriple(player, strike.kind) ? { ...storm, speed: { charges: 0, steps: 0 } } : storm,
    };
  });
}

/** Who had a mark and was defeated gives him one more dagger to throw. */
export function rewardMark(players: Map<string, Player>, who: string, defeated: string): void {
  change(players, who, (player, storm) => {
    const hadMark = storm.marks.some(({ foe }) => foe === defeated);
    const daggers = Math.min(storm.daggers + 1, MARKED_DAGGER.charges);

    return hadMark
      ? { ...player, waits: { ...player.waits, whirlwind: 0 }, storm: { ...storm, daggers } }
      : player;
  });
}
