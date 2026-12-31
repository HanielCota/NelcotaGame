import { canFloat } from "../../enemies/blows";
import { isEnemy } from "../../enemies/enemy";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { FREE, isPast } from "../action";
import { aimPlace } from "../aiming/aim";
import { followLock } from "../aiming/lock";
import type { Foe } from "../foe";
import { canSlam, type Levitation } from "./gravity-action";
import { COLLAPSE, LEVITATION } from "./gravity-skills";

/** Where what floats falls if he lets go now. Who is in the air is no place to throw themselves at. */
function aimThrow(player: Player, { foe: held }: Levitation, asked: Command, foes: readonly Foe[]) {
  const foe = foes.find(({ id }) => id === held);
  const isLight = foe !== undefined && isEnemy(foe) && canFloat(foe);
  const others = isLight ? foes.filter((other) => other !== foe) : foes;

  return aimPlace(player, followLock(asked, others), others, LEVITATION.farthest);
}

function stepLevitation(
  player: Player,
  action: Levitation,
  asked: Command,
  foes: readonly Foe[],
): Player {
  // A friend may defeat who was floating.
  if (action.foe !== null && !foes.some(({ id }) => id === action.foe)) {
    return { ...player, action: FREE };
  }

  const target = aimThrow(player, action, asked, foes);
  const isOver =
    isPast(action, LEVITATION.mostSeconds) ||
    (!asked.isHolding && isPast(action, LEVITATION.leastSeconds));

  if (isOver) {
    return { ...player, action: { kind: "hurl", steps: 0, target } };
  }

  const isSlamming = asked.wants.includes("swing") && canSlam(action);

  return {
    ...player,
    action: isSlamming
      ? { ...action, target, slams: action.slams + 1, slamAt: action.steps }
      : { ...action, target },
  };
}

/** What he still decides after a move of the gravity started: where it falls, and when. */
export function stepHold(player: Player, asked: Command, foes: readonly Foe[]): Player {
  const { action } = player;

  if (action.kind === "levitation") {
    return stepLevitation(player, action, asked, foes);
  }

  if (action.kind !== "collapse") {
    return player;
  }

  const target = aimPlace(player, followLock(asked, foes), foes, COLLAPSE.farthest);
  const isAsked = asked.wants.includes("swing") && isPast(action, COLLAPSE.readyAt);

  return {
    ...player,
    action:
      isAsked || isPast(action, COLLAPSE.closesAt)
        ? { kind: "crush", steps: 0, target }
        : { ...action, target },
  };
}
