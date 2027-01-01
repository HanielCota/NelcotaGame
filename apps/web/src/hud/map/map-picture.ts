import {
  BURITIS,
  type GroundPoint,
  type Land,
  landmarksOf,
  type LandName,
  landOf,
  MAP_RADIUS,
  type Phase,
  PINK_IPES,
  type Placement,
  terrainAt,
  type TerrainPoint,
  thingsOf,
  WALK_RADIUS,
  WILD_TREES,
  YELLOW_IPES,
} from "@nelcota/game";

import { MAP_TONES, type MapTones, type Tone } from "./map-tones";

export const PIXELS_PER_METER = 3;

/** From the middle of the map to the border of the picture. The forest is all there is out there. */
export const PICTURE_RADIUS = MAP_RADIUS + 16;

/** What is drawn past the last step of who walks. */
const EDGE_METERS = MAP_RADIUS - WALK_RADIUS;

const SIDE = PICTURE_RADIUS * 2 * PIXELS_PER_METER;
const CHANNELS = 4;

/** Less than a millisecond of work. At 60 pictures per second, a whole land takes 2.5 seconds. */
const ROWS_AT_ONCE = 3;

const CROWN_METERS = 1.7;
const ROCK_METERS = 2.4;
const CUT_STONE_METERS = 1.5;
const MINE_METERS = 3;
const RAIL_METERS = 0.45;

/** The dark line where two kinds of ground meet, in meters. */
const LIP_METERS = 0.35;

export const INK = "#3b2618";
/** What is seen from above, and its color. */
type Crowns = readonly (readonly [readonly Placement[], string])[];

function crownsOf(land: Land): Crowns {
  const cashewTrees = [land.orchard, "#e58a35"] as const;

  if (land.name === "meadow") {
    return [
      [WILD_TREES, "#5f9032"],
      [BURITIS, "#7fae3f"],
      cashewTrees,
      [YELLOW_IPES, "#f4cc45"],
      [PINK_IPES, "#ee8fb2"],
    ];
  }

  return [
    [thingsOf(land, "palm"), "#6fa83a"],
    [thingsOf(land, "dryTree"), "#8d6a52"],
    [thingsOf(land, "cactus"), "#5f8f4a"],
    [thingsOf(land, "parasol"), "#ef5a4c"],
    [thingsOf(land, "emberRock"), "#4a3230"],
    cashewTrees,
  ];
}

function chooseTrail({ path, soil }: TerrainPoint, tones: MapTones): Tone {
  if (path > -LIP_METERS) {
    return tones.trailLip;
  }

  if (soil < -0.5) {
    return tones.paleTrail;
  }

  return soil > 0.5 ? tones.darkTrail : tones.trail;
}

function chooseField({ gold, soil }: TerrainPoint, tones: MapTones): Tone {
  if (gold > 0.5) {
    return tones.leaves;
  }

  if (soil < -0.5) {
    return tones.paleField;
  }

  return soil > 0.5 ? tones.darkField : tones.field;
}

function chooseTone({ middle, name, walkRadius }: Land, x: number, z: number): Tone {
  const tones = MAP_TONES[name];
  const here = terrainAt(middle.x + x, middle.z + z);

  if (here.water < 0) {
    return here.water > -LIP_METERS ? tones.waterLip : tones.water;
  }

  if (Math.hypot(x, z) > walkRadius + EDGE_METERS) {
    return tones.outside;
  }

  return here.path < 0 ? chooseTrail(here, tones) : chooseField(here, tones);
}

/** From the middle of the land. */
export function toPixels(meters: number): number {
  return (meters + PICTURE_RADIUS) * PIXELS_PER_METER;
}

export function openBrush(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const brush = canvas.getContext("2d");

  if (brush === null) {
    throw new Error("This browser cannot draw the map.");
  }

  return brush;
}

/** One line of pixels, from the west to the east. */
function paintRow(brush: CanvasRenderingContext2D, land: Land, row: number): void {
  const ground = brush.createImageData(SIDE, 1);
  const z = (row + 0.5) / PIXELS_PER_METER - PICTURE_RADIUS;

  for (let column = 0; column < SIDE; column += 1) {
    const x = (column + 0.5) / PIXELS_PER_METER - PICTURE_RADIUS;
    const place = column * CHANNELS;

    ground.data.set(chooseTone(land, x, z), place);
    ground.data[place + 3] = 255;
  }

  brush.putImageData(ground, 0, row);
}

function paintDisc(brush: CanvasRenderingContext2D, { x, z }: GroundPoint, meters: number): void {
  brush.beginPath();
  brush.arc(toPixels(x), toPixels(z), meters * PIXELS_PER_METER, 0, Math.PI * 2);
  brush.fill();
  brush.stroke();
}

/** A roof with its ridge in the middle, half as wide and as deep as this, in pixels. */
function paintRoof(
  brush: CanvasRenderingContext2D,
  { x, z }: GroundPoint,
  halfWidth: number,
  halfDepth: number,
): void {
  brush.save();
  brush.translate(toPixels(x), toPixels(z));
  brush.fillStyle = "#c4502f";
  brush.beginPath();
  brush.rect(-halfWidth, -halfDepth, halfWidth * 2, halfDepth * 2);
  brush.moveTo(-halfWidth, 0);
  brush.lineTo(halfWidth, 0);
  brush.fill();
  brush.stroke();
  brush.restore();
}

/** What stands over the ground: the trees, the rocks and the roofs. */
function paintThings(brush: CanvasRenderingContext2D, land: Land): void {
  const { arena, middle } = land;

  /** The brush draws as if the land were alone in the world. */
  function onLand({ x, z }: GroundPoint): GroundPoint {
    return { x: x - middle.x, z: z - middle.z };
  }

  function paintDiscs(color: string, places: readonly Placement[], meters: number): void {
    brush.fillStyle = color;

    for (const place of places) {
      paintDisc(brush, onLand(place), meters * (place.scale ?? 1));
    }
  }

  brush.strokeStyle = "rgb(59 38 24 / 55%)";
  brush.lineWidth = 1.2;

  paintDiscs(MAP_TONES[land.name].arena, [arena], arena.radiusX * 0.8);

  for (const [trees, color] of crownsOf(land)) {
    paintDiscs(color, trees, CROWN_METERS);
  }

  paintDiscs("#a3a294", landmarksOf(land, "ledge"), ROCK_METERS);
  paintDiscs("#d3c59f", thingsOf(land, "cutStone"), CUT_STONE_METERS);
  paintDiscs("#d3c59f", thingsOf(land, "grassyStone"), CUT_STONE_METERS);
  paintDiscs("#a3a294", thingsOf(land, "mineMouth"), MINE_METERS);
  paintDiscs("#6b4a34", thingsOf(land, "rail"), RAIL_METERS);

  brush.strokeStyle = INK;

  paintDiscs("#f6e7c8", landmarksOf(land, "bandstand"), 3);
  paintDiscs("#c4502f", landmarksOf(land, "bandstand"), 1.6);

  for (const house of landmarksOf(land, "house")) {
    paintRoof(brush, onLand(house), 10, 8);
  }

  for (const mill of landmarksOf(land, "mill")) {
    paintRoof(brush, onLand(mill), 7, 7);
  }
}

/** The whole map from above, painted once from the same ground that stops the feet. */
class Plain {
  readonly canvas = document.createElement("canvas");
  private readonly brush: CanvasRenderingContext2D;
  private readonly land: Land;
  private paintedRows = 0;

  constructor(land: Land) {
    this.canvas.width = SIDE;
    this.canvas.height = SIDE;
    this.brush = openBrush(this.canvas);
    this.land = land;
  }

  /** Goes on from where it stopped, and does nothing when all of it is ready. */
  paint(rows: number): void {
    if (this.paintedRows === SIDE) {
      return;
    }

    const last = Math.min(this.paintedRows + rows, SIDE);

    for (let row = this.paintedRows; row < last; row += 1) {
      paintRow(this.brush, this.land, row);
    }

    this.paintedRows = last;

    if (last === SIDE) {
      paintThings(this.brush, this.land);
    }
  }
}

/** The light of each phase over the same paper. */
const WASHES: Readonly<Partial<Record<Phase, { color: string; way: GlobalCompositeOperation }>>> = {
  2: { color: "rgb(222 130 48 / 62%)", way: "color" },
  3: { color: "rgb(52 122 168 / 65%)", way: "color" },
};

export interface MapPicture {
  readonly canvas: HTMLCanvasElement;
  /** Draws the land of a phase, in its colors. */
  paint: (phase: Phase) => void;
  /**
   * A small part of the land of a phase that comes later, on each picture of the scene. All of it at
   * once would stop the game for a moment.
   */
  prepare: (phase: Phase) => void;
}

export function createMapPicture(): MapPicture {
  const plains = new Map<LandName, Plain>();
  const canvas = document.createElement("canvas");

  canvas.width = SIDE;
  canvas.height = SIDE;

  const brush = openBrush(canvas);

  /** Nobody waits for the map of a land where the match may never arrive. */
  function plainOf(phase: Phase): Plain {
    const land = landOf(phase);
    const plain = plains.get(land.name) ?? new Plain(land);

    plains.set(land.name, plain);

    return plain;
  }

  return {
    canvas,
    paint(phase) {
      const wash = WASHES[phase];
      const plain = plainOf(phase);

      plain.paint(SIDE);

      brush.globalCompositeOperation = "source-over";
      brush.drawImage(plain.canvas, 0, 0);

      if (wash !== undefined) {
        brush.globalCompositeOperation = wash.way;
        brush.fillStyle = wash.color;
        brush.fillRect(0, 0, SIDE, SIDE);
      }
    },
    prepare(phase) {
      plainOf(phase).paint(ROWS_AT_ONCE);
    },
  };
}
