import { isBossFoe } from "../../enemies/bosses";
import { headingTo } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing, FREE } from "../action";
import { aimPlace, aimShot, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, NEXT_IN_COMBO, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { waitSteps } from "../upgrades";
import { NEW_MIRROR } from "./arcane-mirror";
import {
  ARCANE_MIRROR,
  ARCANE_SHOT,
  BOSS_LEVITATION,
  COLLAPSE,
  LEVITATION,
  REPULSION,
} from "./gravity-skills";
import { isHeldUp } from "./hold/carried";
import { throwTarget } from "./hold/flight";
import { findLifted } from "./hold/lifted";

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
  const lifted = findLifted(player, command, foes);

  return {
    ...player,
    heading: headingTowards(player, lifted) ?? player.heading,
    action: { kind: "levitation", steps: 0 },
    carried: { ...lifted, height: 0, steps: 0 },
  };
}

/** The hand is empty, and the next one waits. A boss makes it wait longer. */
function release(player: Player, foes: readonly Foe[]): Player {
  const held = foes.find(({ id }) => id === player.carried?.foe);
  const { wait } = isBossFoe(held) ? BOSS_LEVITATION : LEVITATION;

  return {
    ...player,
    carried: null,
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", wait) },
  };
}

/** Far away, from him and through where it floats. Without a pointer it goes to who is near. */
export function startThrow(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { carried } = player;

  if (carried === null) {
    return player;
  }

  const held = foes.find(({ id }) => id === carried.foe);
  const others = foes.filter((foe) => foe !== held);
  const heading =
    command.target === null ? aimSkill(player, command, others) : headingTo(player, carried);
  const target = throwTarget(player, carried, held, heading);

  return { ...release(player, foes), heading, action: { kind: "hurl", steps: 0, target } };
}

/** It falls slowly from where it is, and hurts nobody. */
function letGo(player: Player, _command: Command, foes: readonly Foe[]): Player {
  return { ...release(player, foes), action: FREE };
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

/** Who was already in the air goes with the others. */
function startCollapse(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, COLLAPSE.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "collapse", steps: 0, target },
    carried: null,
    power: 0,
  };
}

/** What the wand does behind each button, in this order when somebody asks for many things at once. */
export const GRAVITY_MOVES: readonly Move[] = [
  ROLL,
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
    want: "swing",
    isFree: true,
    isReady: (player) => isHeldUp(player) && canSwing(player.action),
    start: startThrow,
  },
  {
    want: "whirlwind",
    isFree: true,
    isReady: (player) => isHeldUp(player) && canCut(player.action),
    start: letGo,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits, carried }) =>
      carried === null && waits.whirlwind === 0 && canCut(action),
    start: startLevitation,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startRepulsion,
  },
  {
    want: "swing",
    isReady: ({ action, carried }) => carried === null && canSwing(action),
    start: startShot,
  },
];
