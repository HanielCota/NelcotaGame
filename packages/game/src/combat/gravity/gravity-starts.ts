import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimFoe, aimPlace, aimShot, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import { NEW_MIRROR } from "./arcane-mirror";
import { ARCANE_MIRROR, ARCANE_SHOT, COLLAPSE, LEVITATION, REPULSION } from "./gravity-skills";

function startShot(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;

  return {
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "arcaneShot", steps: 0, combo },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(ARCANE_SHOT.seconds + COMBO_SECONDS) },
  };
}

function startLevitation(player: Player, command: Command, foes: readonly Foe[]): Player {
  const foe = aimFoe(player, command, foes, LEVITATION.sight);
  const target = aimPlace(player, command, foes, LEVITATION.sight);

  return {
    ...player,
    heading: headingTowards(player, foe ?? target) ?? player.heading,
    action: {
      kind: "levitation",
      steps: 0,
      foe: foe?.id ?? null,
      target,
      slams: 0,
      slamAt: 0,
    },
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", LEVITATION.wait) },
  };
}

function startRepulsion(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "repulsion", steps: 0 },
    waits: { ...player.waits, dash: waitSteps(player, "dash", REPULSION.wait) },
  };
}

function startMirror(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "arcaneMirror", steps: 0 },
    waits: { ...player.waits, parry: waitSteps(player, "parry", ARCANE_MIRROR.wait) },
    mirror: NEW_MIRROR,
  };
}

function startReturn(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "mirrorReturn", steps: 0 },
  };
}

function startCollapse(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, COLLAPSE.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "collapse", steps: 0, target },
    power: 0,
  };
}

/** What the wand does behind each button, in this order when somebody asks for many things at once. */
export const GRAVITY_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    // The press that opened the barrier already paid for this one.
    isFree: true,
    isReady: ({ action, mirror }) => mirror !== null && mirror.caught.length > 0 && canCut(action),
    start: startReturn,
  },
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startMirror,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startCollapse,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startLevitation,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startRepulsion,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startShot },
];
