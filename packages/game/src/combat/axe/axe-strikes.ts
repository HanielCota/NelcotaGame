import { turnBetween } from "../../geometry/blend";
import { headingTo } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import type { AxeAction } from "./axe-action";
import { BAT_POUNCE, CLEAVES, NIGHTFALL, REAP_STEP } from "./axe-skills";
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
  const reached = foes.filter(
    (foe) =>
      gapTo(here, foe) <= reach &&
      Math.abs(turnBetween(player.heading, headingTo(here, foe))) <= halfArc,
  );

  return {
    kind: action.combo === REAP_STEP ? "reap" : "cleave",
    from: here,
    to: here,
    hits: reached.map((foe) => ({ foe, damage })),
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
  const within = (reach: number): Foe[] => foes.filter((foe) => gapTo(here, foe) <= reach);

  if (action.kind === "batPounce" && isNow(action, BAT_POUNCE.landsAt)) {
    const { reach, damage, damageOnBleeding } = BAT_POUNCE;
    const hits = within(reach).map((foe) => ({
      foe,
      damage: isBleeding(foe) ? damageOnBleeding : damage,
    }));

    return { kind: "batPounce", from: action.from, to: here, hits };
  }

  if (action.kind === "nightfall" && isNow(action, NIGHTFALL.landsAt)) {
    const { reach, damage } = NIGHTFALL;

    const hits = within(reach).map((foe) => ({ foe, damage }));

    return { kind: "nightfall", from: here, to: here, hits };
  }

  return null;
}
