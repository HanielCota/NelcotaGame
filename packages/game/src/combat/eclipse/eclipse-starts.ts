import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimPlace, aimShot, aimSkill, headingTowards, walkHeading } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import { CONSTELLATION, DART, SEAL_CALL, UMBRAL_STEP } from "./eclipse-skills";

function startDart(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;

  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "astralDart", steps: 0, combo },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(DART.seconds + COMBO_SECONDS) },
  };
}

function startLunarSeal(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, SEAL_CALL.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "lunarSeal", steps: 0, target },
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", SEAL_CALL.wait) },
  };
}

function startConstellation(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, CONSTELLATION.sight);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "constellation", steps: 0, target },
    waits: { ...player.waits, dash: waitSteps(player, "dash", CONSTELLATION.wait) },
  };
}

/** To where she walks. Without a direction she backs away from what she aims at. */
function startUmbralStep(player: Player, command: Command, foes: readonly Foe[]): Player {
  const way = walkHeading(command);

  return {
    ...player,
    heading: way ?? aimSkill(player, command, foes),
    action: {
      kind: "umbralStep",
      steps: 0,
      isBack: way === null,
      from: { x: player.x, z: player.z },
    },
    waits: { ...player.waits, parry: waitSteps(player, "parry", UMBRAL_STEP.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(UMBRAL_STEP.safeSeconds)),
  };
}

function startTotalEclipse(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "totalEclipse", steps: 0 },
    power: 0,
  };
}

/** What the scepter does behind each button, in this order when somebody asks for many things at once. */
export const ECLIPSE_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startUmbralStep,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startTotalEclipse,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startLunarSeal,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startConstellation,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startDart },
];
