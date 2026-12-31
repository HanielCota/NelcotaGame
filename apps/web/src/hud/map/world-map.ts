import { type GroundPoint, type Land, landOf, type Phase } from "@nelcota/game";

import { findPart, setText } from "../page";
import { CELLS, Exploration } from "./exploration";
import { BIGGEST_FOE, createMapMarks } from "./map-marks";
import { openBrush, PICTURE_RADIUS } from "./map-picture";
import { placeSpotsOf } from "./place-names";

/** What nobody saw yet: dark, but the shapes under it promise that there is something. */
const FOG = [30, 20, 13, 236] as const;
const CHANNELS = 4;
const ALPHA = 3;

/** From a square to itself and to the ones around it. */
const AROUND = [-CELLS, 0, CELLS].flatMap((row) => [row - 1, row, row + 1]);

const FOE_COLOR = "#e0452f";
const FRIEND_COLOR = "#7fd0f5";
const SMALLEST_DOT = 3;
const DOT_PER_METER = 3.6;
const FRIEND_DOT = 4.4;

/** The marks are drawn for a map of the surroundings, which shows much less at once. */
const MARKS_PER_SIDE = 260;

interface Foe extends GroundPoint {
  readonly radius: number;
}

/** What moves over the map. */
export interface MapView {
  readonly player: GroundPoint & { readonly heading: number };
  readonly foes: readonly Foe[];
  readonly friends: readonly GroundPoint[];
  readonly goal: GroundPoint | null;
  /** Where to help who fell. Null while nobody needs it. */
  readonly rescue: GroundPoint | null;
}

export interface WorldMap {
  /** A new phase starts in the dark, wherever it is. */
  start: (phase: Phase) => void;
  show: (view: MapView) => void;
}

/** How dark a square is, from 0 to 1. Its neighbors count too, so the fog has no steps. */
function darknessOf(cell: number, exploration: Exploration): number {
  let dark = 0;

  for (const step of AROUND) {
    dark += Number(!exploration.isKnownCell(cell + step));
  }

  return dark / AROUND.length;
}

/** One pixel for each square, so the browser makes the borders soft when it grows. */
function createFog(): { picture: HTMLCanvasElement; paint: (exploration: Exploration) => void } {
  const picture = document.createElement("canvas");

  picture.width = CELLS;
  picture.height = CELLS;

  const brush = openBrush(picture);
  const pixels = brush.createImageData(CELLS, CELLS);
  const [red, green, blue, dark] = FOG;

  for (let place = 0; place < pixels.data.length; place += CHANNELS) {
    pixels.data.set([red, green, blue], place);
  }

  return {
    picture,
    paint(exploration) {
      for (let cell = 0; cell < CELLS * CELLS; cell += 1) {
        pixels.data[cell * CHANNELS + ALPHA] = Math.round(dark * darknessOf(cell, exploration));
      }

      brush.putImageData(pixels, 0, 0);
    },
  };
}

interface Names {
  /** Writes the names of another land. */
  start: (land: Land) => void;
  /** Nobody reads the name of where they have not been. */
  show: (exploration: Exploration) => void;
}

/** The name of each place, over it. */
function createNames(list: HTMLElement): Names {
  let names: { item: HTMLElement; spot: GroundPoint }[] = [];

  return {
    start(land) {
      const radius = radiusOf(land);

      names = placeSpotsOf(land).map(({ name, spot }) => {
        const item = document.createElement("li");

        item.className = "title";
        item.textContent = name;
        item.style.left = `${shareOf(spot.x - land.middle.x, radius) * 100}%`;
        item.style.top = `${shareOf(spot.z - land.middle.z, radius) * 100}%`;
        item.hidden = true;

        return { item, spot };
      });
      list.replaceChildren(...names.map(({ item }) => item));
    },
    show(exploration) {
      for (const { item, spot } of names) {
        item.hidden = !exploration.isKnown(spot);
      }
    },
  };
}

/** A small land would be a dot in the middle of the window, so the map comes closer to it. */
const ROOM_AROUND = 1.6;

/** From the middle of the window to its border, in meters. */
function radiusOf({ walkRadius }: Land): number {
  return Math.min(walkRadius * ROOM_AROUND, PICTURE_RADIUS);
}

/** From the middle of the land to a share of the window: from 0, the west or the north, to 1. */
function shareOf(meters: number, radius: number): number {
  return (meters + radius) / (radius * 2);
}

/** Where something is in a window with this many pixels on each side. */
function placeIn(land: Land, { x, z }: GroundPoint, side: number): [x: number, y: number] {
  const { middle } = land;
  const radius = radiusOf(land);

  return [shareOf(x - middle.x, radius) * side, shareOf(z - middle.z, radius) * side];
}

/** Fills the window with the middle of a drawing, and with only this share of it. */
function drawLand(
  brush: CanvasRenderingContext2D,
  drawing: HTMLCanvasElement,
  share: number,
): void {
  const { width, height } = brush.canvas;
  const start = (drawing.width * (1 - share)) / 2;
  const seen = drawing.width * share;

  brush.drawImage(drawing, start, start, seen, seen, 0, 0, width, height);
}

/** The whole map in a window, which clears where the person of this page walks. */
export function createWorldMap(canvas: HTMLCanvasElement, picture: HTMLCanvasElement): WorldMap {
  const panel = findPart("world-map");
  const explored = findPart("explored");
  const names = createNames(findPart("map-names"));
  const brush = openBrush(canvas);
  const fog = createFog();
  const side = canvas.width;
  const marks = createMapMarks(brush, side / MARKS_PER_SIDE);
  let land = landOf(1);
  let exploration = new Exploration(land);
  let isFogOld = true;

  const placeOf = (point: GroundPoint): [x: number, y: number] => placeIn(land, point, side);

  function draw({ player, foes, friends, goal, rescue }: MapView): void {
    for (const drawing of [picture, fog.picture]) {
      drawLand(brush, drawing, radiusOf(land) / PICTURE_RADIUS);
    }

    brush.fillStyle = FOE_COLOR;

    for (const foe of foes.filter((one) => exploration.isKnown(one))) {
      marks.drawDot(
        ...placeOf(foe),
        Math.max(Math.min(foe.radius, BIGGEST_FOE) * DOT_PER_METER, SMALLEST_DOT),
      );
    }

    brush.fillStyle = FRIEND_COLOR;

    for (const friend of friends) {
      marks.drawDot(...placeOf(friend), FRIEND_DOT);
    }

    if (goal !== null) {
      marks.drawGoal(...placeOf(goal));
    }

    if (rescue !== null) {
      marks.drawRescue(...placeOf(rescue));
    }

    marks.drawPlayer(...placeOf(player), player.heading);
  }

  return {
    start(phase) {
      land = landOf(phase);
      exploration = new Exploration(land);
      names.start(land);
    },
    show(view) {
      if (exploration.visit(view.player)) {
        isFogOld = true; // painted only when somebody opens the map
        names.show(exploration);
        setText(explored, `${Math.floor(exploration.share * 100)}% explorado`);
      }

      if (!panel.matches(":popover-open")) {
        return;
      }

      if (isFogOld) {
        isFogOld = false;
        fog.paint(exploration);
      }

      draw(view);
    },
  };
}
