import { type GroundPoint, metersBetween, type PlaceName, PLACES } from "@nelcota/game";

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

/** Where each name goes on a map. */
export const PLACE_SPOTS: readonly { readonly name: string; readonly spot: GroundPoint }[] = [
  { name: NAMES.ranch, spot: PLACES.ranch },
  { name: NAMES.crossroads, spot: PLACES.crossroads },
  { name: NAMES.bandstand, spot: PLACES.bandstand },
  { name: NAMES.lagoon, spot: PLACES.lagoon },
  { name: NAMES.marsh, spot: PLACES.marsh },
  { name: NAMES.quarry, spot: PLACES.quarry },
  { name: NAMES.stoneCircle, spot: PLACES.stoneCircle },
];

/** What the player calls the place where somebody is. */
export function nameOfPlaceAt(point: GroundPoint): string {
  let here = OPEN_FIELD;
  let nearest = PLACE_METERS;

  for (const { name, spot } of PLACE_SPOTS) {
    const meters = metersBetween(point, spot);

    if (meters < nearest) {
      here = name;
      nearest = meters;
    }
  }

  return here;
}
