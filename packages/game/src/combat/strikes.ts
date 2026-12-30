import { turnBetween } from "../geometry/blend";
import { type GroundPoint, headingTo } from "../geometry/shapes";
import type { Player } from "../players/player";
import { type Action, isNow } from "./action";
import type { ArrowKind } from "./bow/arrow-kinds";
import { FROST_LEAP } from "./bow/ice-skills";
import { type Foe, gapTo, gapToWay } from "./foe";
import { COUNTER, DASH, FINISH, SWINGS } from "./skills";

/** Everything that hurts, by the name of its effect on the screen. */
export type StrikeKind =
  | "swing"
  | "spin"
  | "dash"
  | "counter"
  | "finish"
  | "whirlwind"
  | "skySword"
  | ArrowKind
  | "iceRain"
  | "frostNova";

/** What a blow does besides its damage. */
interface StrikeEffect {
  /** Meters per second that it gives to who takes it. The wind carries instead of pushing. */
  readonly push: number;
  /** A common cut or arrow hurts who is about to attack, and only a strong blow stops the attack. */
  readonly isLight: boolean;
  /** For how long its cold makes somebody slow. Who leaves the ice is still cold for a while. */
  readonly chillSeconds: number;
  /** For how long it keeps somebody inside the ice. */
  readonly freezeSeconds: number;
  /** What spends the power, and the second answer of a guard, do not fill it. */
  readonly givesPower: boolean;
}

const STEEL = { isLight: false, chillSeconds: 0, freezeSeconds: 0, givesPower: true } as const;

export const STRIKE_EFFECTS: Record<StrikeKind, StrikeEffect> = {
  swing: { ...STEEL, push: 4, isLight: true },
  spin: { ...STEEL, push: 9 },
  dash: { ...STEEL, push: 5 },
  counter: { ...STEEL, push: 3 },
  finish: { ...STEEL, push: 11, givesPower: false },
  whirlwind: { ...STEEL, push: 0 },
  skySword: { ...STEEL, push: 20, givesPower: false },
  iceArrow: { ...STEEL, push: 2, isLight: true, chillSeconds: 2 },
  strongIceArrow: { ...STEEL, push: 6, chillSeconds: 2.5 },
  volleyArrow: { ...STEEL, push: 0.6, isLight: true, chillSeconds: 1.5 },
  winterArrow: { ...STEEL, push: 14, chillSeconds: 3, givesPower: false },
  iceRain: { ...STEEL, push: 0, chillSeconds: 4, freezeSeconds: 2.5 },
  frostNova: { ...STEEL, push: 0, chillSeconds: 3, freezeSeconds: 1.4 },
};

/** A blade that reached its place in this step, with who was there. */
export interface Strike {
  readonly kind: StrikeKind;
  /** The way that the blade opened. Both ends are the same when it did not travel. */
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly hits: readonly { readonly foe: Foe; readonly damage: number }[];
}

function strike(
  kind: StrikeKind,
  way: { from: GroundPoint; to: GroundPoint },
  reached: readonly Foe[],
  damage: number,
): Strike {
  return { kind, ...way, hits: reached.map((foe) => ({ foe, damage })) };
}

function landCounter(
  { x, z }: Player,
  action: Extract<Action, { kind: "counter" }>,
  foes: readonly Foe[],
  blowDamage: number,
): Strike | null {
  const here = { x, z };

  if (isNow(action, COUNTER.cutsAt)) {
    // Who gave the blow always takes the answer, even when a tree stopped the way.
    const reached = foes.filter(
      (foe) => foe.id === action.foe || gapToWay(action.from, here, foe) <= COUNTER.halfWidth,
    );

    return strike(
      "counter",
      { from: action.from, to: here },
      reached,
      COUNTER.damage + blowDamage * COUNTER.returnedShare,
    );
  }

  if (!action.isPerfect || !isNow(action, FINISH.landsAt)) {
    return null;
  }

  const target = foes.find(({ id }) => id === action.foe) ?? here;

  return strike(
    "finish",
    { from: here, to: { x: target.x, z: target.z } }, // only the place: pages refuse a message with more
    foes.filter((foe) => foe.id === action.foe || gapTo(here, foe) <= FINISH.reach),
    FINISH.damage + blowDamage * FINISH.returnedShare,
  );
}

/** The ice that stays where a leap started. */
function landFrost(
  { x, z }: Player,
  action: Extract<Action, { kind: "frostLeap" }>,
  foes: readonly Foe[],
): Strike | null {
  const here = { x, z };

  return isNow(action, FROST_LEAP.freezesAt)
    ? strike(
        "frostNova",
        { from: here, to: here },
        foes.filter((foe) => gapTo(here, foe) <= FROST_LEAP.reach),
        FROST_LEAP.damage,
      )
    : null;
}

/** The blow that a player lands in this step, or null. The skills that fly alone are not here. */
export function landStrike(
  player: Player,
  foes: readonly Foe[],
  blowDamage: number,
): Strike | null {
  const { action, heading } = player;
  const here = { x: player.x, z: player.z };

  if (action.kind === "swing") {
    const { landsAt, reach, halfArc, damage } = SWINGS[action.combo];
    const isInFront = (foe: Foe): boolean =>
      Math.abs(turnBetween(heading, headingTo(player, foe))) <= halfArc;

    return isNow(action, landsAt)
      ? strike(
          action.combo === 2 ? "spin" : "swing",
          { from: here, to: here },
          foes.filter((foe) => gapTo(player, foe) <= reach && isInFront(foe)),
          damage,
        )
      : null;
  }

  if (action.kind === "dash") {
    return isNow(action, DASH.landsAt)
      ? strike(
          "dash",
          { from: action.from, to: here },
          foes.filter((foe) => gapToWay(action.from, here, foe) <= DASH.halfWidth),
          DASH.damage,
        )
      : null;
  }

  if (action.kind === "frostLeap") {
    return landFrost(player, action, foes);
  }

  return action.kind === "counter" ? landCounter(player, action, foes, blowDamage) : null;
}
