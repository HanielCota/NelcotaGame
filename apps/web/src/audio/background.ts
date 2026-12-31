import {
  distanceToArea,
  distanceToAreas,
  type GroundPoint,
  LAGOON,
  LEASH_METERS,
  MARSH,
  metersBetween,
  nextPhase,
  STONE_CIRCLE,
  watchOf,
} from "@nelcota/game";

import type { HeardMatch } from "./cue";
import type { AmbienceName, MusicName } from "./mixer/sound-files";

/** From this far, the water is louder than the birds. */
const WATER_METERS = 5;

/** Null after the last king falls, when the tune of the victory plays alone. */
export function chooseMusic({
  phase,
  defeatedBosses,
  enemies,
  player,
}: HeardMatch): MusicName | null {
  if (nextPhase(phase) === null && defeatedBosses.includes("kingCashew")) {
    return null;
  }

  // A friend may fight another boss at the other side of the map.
  const isInFight = enemies.some(
    (enemy) => watchOf(enemy) === "fighting" && metersBetween(enemy.home, player) <= LEASH_METERS,
  );

  return isInFight ? "boss" : "theme";
}

export function chooseAmbience(place: GroundPoint): AmbienceName {
  if (distanceToArea(STONE_CIRCLE, place.x, place.z) <= 0) {
    return "stones";
  }

  return distanceToAreas([...LAGOON, MARSH], place.x, place.z) <= WATER_METERS ? "water" : "farm";
}
