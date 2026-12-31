import {
  type GroundPoint,
  type Land,
  landAt,
  type LandName,
  metersBetween,
  type PlaceName,
} from "@nelcota/game";

interface LandNames {
  /** Between the places. */
  readonly open: string;
  readonly places: Readonly<Record<PlaceName, string>>;
}

const NAMES: Readonly<Record<LandName, LandNames>> = {
  meadow: {
    open: "Campo aberto",
    places: {
      ranch: "Rancho",
      crossroads: "Encruzilhada",
      bandstand: "Coreto",
      lagoon: "Lagoa",
      marsh: "Brejo",
      quarry: "Pedreira",
      stoneCircle: "Roda de Pedra",
    },
  },
  beach: {
    open: "Areal",
    places: {
      ranch: "Vila dos Pescadores",
      crossroads: "Barraca de Coco",
      bandstand: "Dunas",
      lagoon: "Píer",
      marsh: "Mangue",
      quarry: "Banco de Areia",
      stoneCircle: "Coqueiral",
    },
  },
  backlands: {
    open: "Caatinga",
    places: {
      ranch: "Arraial",
      crossroads: "Cruzeiro",
      bandstand: "Mandacarus",
      lagoon: "Açude",
      marsh: "Cinzas",
      quarry: "Lajedo",
      stoneCircle: "Terreiro de Fogo",
    },
  },
};

/** Farther than this from the middle of every place, somebody is between them. */
const PLACE_METERS = 13;

export interface PlaceSpot {
  readonly name: string;
  readonly spot: GroundPoint;
}

/** Where each name goes on the map of a land. */
export function placeSpotsOf({ name: land, places }: Land): PlaceSpot[] {
  const names = NAMES[land].places;

  return [
    { name: names.ranch, spot: places.ranch },
    { name: names.crossroads, spot: places.crossroads },
    { name: names.bandstand, spot: places.bandstand },
    { name: names.lagoon, spot: places.lagoon },
    { name: names.marsh, spot: places.marsh },
    { name: names.quarry, spot: places.quarry },
    { name: names.stoneCircle, spot: places.stoneCircle },
  ];
}

const SPOTS = new Map<LandName, readonly PlaceSpot[]>();

/** The name of the place is asked on every frame, so each land makes its list only once. */
function spotsAround(land: Land): readonly PlaceSpot[] {
  const known = SPOTS.get(land.name);

  if (known !== undefined) {
    return known;
  }

  const spots = placeSpotsOf(land);

  SPOTS.set(land.name, spots);

  return spots;
}

/** What the player calls the place where somebody is. */
export function nameOfPlaceAt(point: GroundPoint): string {
  const land = landAt(point);
  let here = NAMES[land.name].open;
  let nearest = PLACE_METERS;

  for (const { name, spot } of spotsAround(land)) {
    const meters = metersBetween(point, spot);

    if (meters < nearest) {
      here = name;
      nearest = meters;
    }
  }

  return here;
}
