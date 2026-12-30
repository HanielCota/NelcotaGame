import {
  BANDSTAND,
  BURITIS,
  type GroundPoint,
  HOUSE,
  LANDMARKS,
  MAP_RADIUS,
  MILL,
  ORCHARD_TREES,
  type Phase,
  PINK_IPES,
  type Placement,
  STONE_CIRCLE,
  terrainAt,
  type TerrainPoint,
  WILD_TREES,
  YELLOW_IPES,
} from "@nelcota/game";

export const PIXELS_PER_METER = 3;

/** From the middle of the map to the border of the picture. The forest is all there is out there. */
export const PICTURE_RADIUS = MAP_RADIUS + 16;

const SIDE = PICTURE_RADIUS * 2 * PIXELS_PER_METER;
const CHANNELS = 4;
const CROWN_METERS = 1.7;
const ROCK_METERS = 2.4;

/** The dark line where two kinds of ground meet, in meters. */
const LIP_METERS = 0.35;

type Tone = readonly [number, number, number];

/** The same colors of the ground of the scene, a little flatter. */
const TONES = {
  forest: [79, 122, 44],
  grass: [147, 189, 66],
  wetGrass: [112, 152, 62],
  leaves: [223, 171, 85],
  earth: [210, 154, 99],
  dust: [216, 196, 164],
  mud: [125, 96, 71],
  trailLip: [128, 83, 47],
  water: [93, 186, 196],
  waterLip: [47, 116, 130],
} as const satisfies Record<string, Tone>;

export const INK = "#3b2618";
export const FOREST = `rgb(${TONES.forest.join(" ")})`;

const CROWNS: [Placement[], string][] = [
  [WILD_TREES, "#5f9032"],
  [BURITIS, "#7fae3f"],
  [ORCHARD_TREES, "#e58a35"],
  [YELLOW_IPES, "#f4cc45"],
  [PINK_IPES, "#ee8fb2"],
];

function chooseTrail({ path, soil }: TerrainPoint): Tone {
  if (path > -LIP_METERS) {
    return TONES.trailLip;
  }

  if (soil < -0.5) {
    return TONES.dust;
  }

  return soil > 0.5 ? TONES.mud : TONES.earth;
}

function chooseTone(x: number, z: number): Tone {
  if (Math.hypot(x, z) > MAP_RADIUS) {
    return TONES.forest;
  }

  const here = terrainAt(x, z);

  if (here.water < 0) {
    return here.water > -LIP_METERS ? TONES.waterLip : TONES.water;
  }

  if (here.path < 0) {
    return chooseTrail(here);
  }

  if (here.gold > 0.5) {
    return TONES.leaves;
  }

  return here.soil > 0.5 ? TONES.wetGrass : TONES.grass;
}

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

function paintGround(brush: CanvasRenderingContext2D): void {
  const ground = brush.createImageData(SIDE, SIDE);

  for (let row = 0; row < SIDE; row += 1) {
    const z = (row + 0.5) / PIXELS_PER_METER - PICTURE_RADIUS;

    for (let column = 0; column < SIDE; column += 1) {
      const x = (column + 0.5) / PIXELS_PER_METER - PICTURE_RADIUS;
      const place = (row * SIDE + column) * CHANNELS;

      ground.data.set(chooseTone(x, z), place);
      ground.data[place + 3] = 255;
    }
  }

  brush.putImageData(ground, 0, 0);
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

/** The whole map from above, painted once from the same ground that stops the feet. */
function paintMap(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");

  canvas.width = SIDE;
  canvas.height = SIDE;

  const brush = openBrush(canvas);

  paintGround(brush);
  brush.strokeStyle = "rgb(59 38 24 / 55%)";
  brush.lineWidth = 1.2;
  brush.fillStyle = "#d9cdb4";
  paintDisc(brush, STONE_CIRCLE, STONE_CIRCLE.radiusX * 0.8);

  for (const [trees, color] of CROWNS) {
    brush.fillStyle = color;

    for (const tree of trees) {
      paintDisc(brush, tree, CROWN_METERS * (tree.scale ?? 1));
    }
  }

  brush.fillStyle = "#a3a294";

  for (const rock of LANDMARKS.ledge.places) {
    paintDisc(brush, rock, ROCK_METERS * rock.scale);
  }

  brush.strokeStyle = INK;
  brush.fillStyle = "#f6e7c8";
  paintDisc(brush, BANDSTAND, 3);
  brush.fillStyle = "#c4502f";
  paintDisc(brush, BANDSTAND, 1.6);
  paintRoof(brush, HOUSE, 10, 8);
  paintRoof(brush, MILL, 7, 7);

  return canvas;
}

/** The light of each phase over the same paper. */
const WASHES: Readonly<Record<Phase, { color: string; way: GlobalCompositeOperation } | null>> = {
  1: null,
  2: { color: "rgb(222 130 48 / 62%)", way: "color" },
  3: { color: "rgb(52 122 168 / 65%)", way: "color" },
};

export interface MapPicture {
  readonly canvas: HTMLCanvasElement;
  /** The colors of a phase. */
  paint: (phase: Phase) => void;
}

export function createMapPicture(): MapPicture {
  const plain = paintMap();
  const canvas = document.createElement("canvas");

  canvas.width = SIDE;
  canvas.height = SIDE;

  const brush = openBrush(canvas);

  return {
    canvas,
    paint(phase) {
      const wash = WASHES[phase];

      brush.globalCompositeOperation = "source-over";
      brush.drawImage(plain, 0, 0);

      if (wash !== null) {
        brush.globalCompositeOperation = wash.way;
        brush.fillStyle = wash.color;
        brush.fillRect(0, 0, SIDE, SIDE);
      }
    },
  };
}
