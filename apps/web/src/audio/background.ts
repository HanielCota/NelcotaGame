import {
  distanceToArea,
  type GroundPoint,
  landAt,
  type LandName,
  LEASH_METERS,
  metersBetween,
  nextPhase,
  ROSTERS,
  watchOf,
  waterAt,
} from "@nelcota/game";

import type { HeardMatch } from "./cue";
import type { AmbienceName, MusicName } from "./mixer/sound-files";

/** From this far, the water is louder than the birds. */
const WATER_METERS = 4;

/** Null after the last king falls, when the tune of the victory plays alone. */
export function chooseMusic({
  phase,
  defeatedBosses,
  enemies,
  player,
  ear = player,
}: HeardMatch): MusicName | null {
  if (nextPhase(phase) === null && defeatedBosses.includes(ROSTERS[phase].last)) {
    return null;
  }

  // A friend may fight another boss at the other side of the map.
  const isInFight = enemies.some(
    (enemy) => watchOf(enemy) === "fighting" && metersBetween(enemy.home, ear) <= LEASH_METERS,
  );

  return isInFight ? "boss" : "theme";
}

/** The floor of the last fight has the wind between the stones, where there are any. */
const ARENA_AMBIENCES: Readonly<Record<LandName, AmbienceName>> = {
  meadow: "stones",
  beach: "farm",
  backlands: "stones",
};

export function chooseAmbience(place: GroundPoint): AmbienceName {
  const { arena, name } = landAt(place);

  if (distanceToArea(arena, place.x, place.z) <= 0) {
    return ARENA_AMBIENCES[name];
  }

  return waterAt(place.x, place.z) <= WATER_METERS ? "water" : "farm";
}
