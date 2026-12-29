import { type GroundPoint, type PlaceName, PLACES } from "@nelcota/game";

const NAMES: Record<PlaceName, string> = {
  ranch: "Rancho",
  crossroads: "Encruzilhada",
  bandstand: "Coreto",
  lagoon: "Lagoa",
  marsh: "Brejo",
  quarry: "Pedreira",
  stoneCircle: "Roda de Pedra",
};

const OPEN_FIELD = "Campo aberto";

/** Farther than this from the middle of every place, somebody is between them. */
const PLACE_METERS = 13;

const SPOTS = [
  ["ranch", PLACES.ranch],
  ["crossroads", PLACES.crossroads],
  ["bandstand", PLACES.bandstand],
  ["lagoon", PLACES.lagoon],
  ["marsh", PLACES.marsh],
  ["quarry", PLACES.quarry],
  ["stoneCircle", PLACES.stoneCircle],
] as const satisfies [PlaceName, GroundPoint][];

/** What the player calls the place where somebody is. */
export function nameOfPlaceAt({ x, z }: GroundPoint): string {
  let name = OPEN_FIELD;
  let nearest = PLACE_METERS;

  for (const [place, spot] of SPOTS) {
    const meters = Math.hypot(spot.x - x, spot.z - z);

    if (meters < nearest) {
      name = NAMES[place];
      nearest = meters;
    }
  }

  return name;
}
