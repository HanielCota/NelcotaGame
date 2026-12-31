import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimPlace, aimShot, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import { EMBER_CLOAK, FLAME_LANE, HEARTH_CALL, METEOR_CALL, SPARK } from "./bonfire-skills";

function startSpark(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;

  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "spark", steps: 0, combo },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(SPARK.seconds + COMBO_SECONDS) },
  };
}

function startHearthCall(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, HEARTH_CALL.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "hearthCall", steps: 0, target },
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", HEARTH_CALL.wait) },
  };
}

function startFlameLane(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "flameLane", steps: 0 },
    waits: { ...player.waits, dash: waitSteps(player, "dash", FLAME_LANE.wait) },
  };
}

function startEmberCloak(player: Player): Player {
  return {
    ...player,
    action: { kind: "emberCloak", steps: 0 },
    waits: { ...player.waits, parry: waitSteps(player, "parry", EMBER_CLOAK.wait) },
  };
}

function startMeteorCall(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, METEOR_CALL.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "meteorCall", steps: 0, target },
    power: 0,
  };
}

/** What the staff does behind each button, in this order when somebody asks for many things at once. */
export const BONFIRE_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startEmberCloak,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startMeteorCall,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startHearthCall,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startFlameLane,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startSpark },
];
