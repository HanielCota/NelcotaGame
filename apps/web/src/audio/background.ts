import {
  distanceToArea,
  type GroundPoint,
  isInsideLeash,
  landAt,
  type LandName,
  watchOf,
  waterAt,
} from "@nelcota/game";

import type { HeardMatch } from "./cue";
import type { AmbienceName, MusicName } from "./mixer/sound-files";

/** From this far, the water is louder than the birds. */
const WATER_METERS = 4;

/** The last phase only has the music of its fight. Before it and after it, the silence tells more. */
export function chooseMusic({
  finale,
  enemies,
  player,
  ear = player,
}: HeardMatch): MusicName | null {
  if (finale !== null) {
    return finale.stage === "fight" ? "boss" : null;
  }

  // A friend may fight another boss at the other side of the map.
  const isInFight = enemies.some(
    (enemy) => watchOf(enemy) === "fighting" && isInsideLeash(enemy, ear),
  );

  return isInFight ? "boss" : "theme";
}

/** The floor of the last fight has the wind between the stones, where there are any. */
const ARENA_AMBIENCES: Readonly<Record<LandName, AmbienceName>> = {
  meadow: "stones",
  beach: "farm",
  backlands: "stones",
  heart: "stones",
};

export function chooseAmbience(place: GroundPoint): AmbienceName {
  const { arena, name } = landAt(place);

  if (distanceToArea(arena, place.x, place.z) <= 0) {
    return ARENA_AMBIENCES[name];
  }

  return waterAt(place.x, place.z) <= WATER_METERS ? "water" : "farm";
}
