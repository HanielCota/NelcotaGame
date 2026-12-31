import { HERO_COMBAT } from "../../balance/hero-combat";
import type { Command } from "../../players/command";
import { hasFullPower } from "../../players/player";
import { type Foe, gapToWay } from "../foe";
import { followLock } from "./lock";
import type { AimedSkill, Caller, SkillReach } from "./skill-paths";

export { AIMED_SKILLS, type AimedSkill, type SkillReach } from "./skill-paths";

/** What a skill would touch if it started now. It uses the aim of the real one, and changes nothing. */
export function reachOfSkill(
  caller: Caller,
  skill: AimedSkill,
  command: Command,
  foes: readonly Foe[],
): SkillReach {
  const { caught, ...way } = HERO_COMBAT[caller.hero].paths[skill](
    caller,
    followLock(command, foes),
    foes,
  );
  const reached = caught ?? foes.filter((foe) => gapToWay(way.from, way.to, foe) <= way.halfWidth);

  return {
    skill,
    isReady: skill === "skySword" ? hasFullPower(caller) : caller.waits[skill] === 0,
    ...way,
    foes: reached.map(({ id }) => id),
  };
}
