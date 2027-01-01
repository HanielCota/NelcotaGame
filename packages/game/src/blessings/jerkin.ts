import type { Player } from "../players/player";
import { stepsIn } from "../time";
import { blessingOf, jerkinWait } from "./blessings";

/** Who wears a jerkin that took the whole blow, or null when the blow goes on. */
export function holdWithJerkin(player: Player): Player | null {
  const level = blessingOf(player, "jerkin");

  if (level === 0 || player.jerkinSteps > 0) {
    return null;
  }

  return { ...player, jerkinSteps: stepsIn(jerkinWait(level)) };
}
