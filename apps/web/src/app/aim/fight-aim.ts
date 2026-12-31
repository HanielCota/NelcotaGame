import { type Command, type Foe, pointedMark, reachOfSkill, type SkillReach } from "@nelcota/game";

import type { Controls } from "../../input/controls";
import type { FightView } from "../../scene/combat";
import type { ShownPlayer } from "../match/shown-match";

export type FightAim = Parameters<FightView["show"]>[1];

export const NO_AIM: FightAim = { aimed: null, reach: null, foes: [], pointedMark: null };

/** What the skill that is being aimed would touch now. Who fell uses none. */
function findReach(
  { readAimedSkill }: Controls,
  player: ShownPlayer,
  command: Command,
  foes: readonly Foe[],
): SkillReach | null {
  const skill = readAimedSkill();

  if (skill === null || player.action.kind === "fallen") {
    return null;
  }

  return reachOfSkill(player, skill, command, foes);
}

/** What the skills would touch now, and where a jump would end. */
export function readFightAim(
  controls: Controls,
  player: ShownPlayer,
  command: Command,
  foes: readonly Foe[],
): Omit<FightAim, "aimed"> {
  return {
    reach: findReach(controls, player, command, foes),
    foes,
    pointedMark: pointedMark(player, command, foes)?.id ?? null,
  };
}
