import { turnBetween } from "../../geometry/blend";
import { headingTo } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import type { AxeAction } from "./axe-action";
import { BAT_POUNCE, CLEAVES, NIGHTFALL, REAP_ON_BLEEDING, REAP_STEP } from "./axe-skills";
import { isBleeding } from "./bleeding";

function landCleave(
  player: Player,
  action: Extract<AxeAction, { kind: "cleave" }>,
  foes: readonly Foe[],
): Strike | null {
  const { landsAt, reach, halfArc, damage } = CLEAVES[action.combo];

  if (!isNow(action, landsAt)) {
    return null;
  }

  const here = { x: player.x, z: player.z };
  const isReaping = action.combo === REAP_STEP;
  const reached = foes.filter(
    (foe) =>
      gapTo(here, foe) <= reach &&
      Math.abs(turnBetween(player.heading, headingTo(here, foe))) <= halfArc,
  );

  return {
    kind: isReaping ? "reap" : "cleave",
    from: here,
    to: here,
    hits: reached.map((foe) => ({
      foe,
      damage: isReaping && isBleeding(foe) ? REAP_ON_BLEEDING : damage,
    })),
  };
}

/** The blow that the axe lands in this step, or null. What flies alone is not here. */
export function landAxeBlow(
  player: Player,
  action: AxeAction,
  foes: readonly Foe[],
): Strike | null {
  if (action.kind === "cleave") {
    return landCleave(player, action, foes);
  }

  const here = { x: player.x, z: player.z };
  const hitsWithin = (reach: number, damage: number): Strike["hits"] =>
    foes.filter((foe) => gapTo(here, foe) <= reach).map((foe) => ({ foe, damage }));

  if (action.kind === "batPounce" && isNow(action, BAT_POUNCE.landsAt)) {
    const { reach, damage } = BAT_POUNCE;

    return { kind: "batPounce", from: action.from, to: here, hits: hitsWithin(reach, damage) };
  }

  if (action.kind === "nightfall" && isNow(action, NIGHTFALL.landsAt)) {
    const { reach, damage } = NIGHTFALL;

    return { kind: "nightfall", from: here, to: here, hits: hitsWithin(reach, damage) };
  }

  return null;
}
