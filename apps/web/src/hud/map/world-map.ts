import type { GroundPoint } from "@nelcota/game";

import { findPart, setText } from "../page";
import { CELLS, Exploration } from "./exploration";
import { createMapMarks } from "./map-marks";
import { openBrush, PICTURE_RADIUS } from "./map-picture";
import { PLACE_SPOTS } from "./place-names";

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
}

export interface WorldMap {
  /** A new match starts in the dark. */
  start: () => void;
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

/** The name of each place, over it. Nobody reads the name of where they have not been. */
function createNames(list: HTMLElement): (exploration: Exploration) => void {
  const names = PLACE_SPOTS.map(({ name, spot }) => {
    const item = document.createElement("li");

    item.className = "title";
    item.textContent = name;
    item.style.left = `${shareOf(spot.x) * 100}%`;
    item.style.top = `${shareOf(spot.z) * 100}%`;
    list.append(item);

    return { item, spot };
  });

  return (exploration) => {
    for (const { item, spot } of names) {
      item.hidden = !exploration.isKnown(spot);
    }
  };
}

/** From 0, the west or the north, to 1. */
function shareOf(meters: number): number {
  return (meters + PICTURE_RADIUS) / (PICTURE_RADIUS * 2);
}

/** The whole map in a window, which clears where the person of this page walks. */
export function createWorldMap(canvas: HTMLCanvasElement, picture: HTMLCanvasElement): WorldMap {
  const panel = findPart("world-map");
  const explored = findPart("explored");
  const showNames = createNames(findPart("map-names"));
  const brush = openBrush(canvas);
  const fog = createFog();
  const side = canvas.width;
  const marks = createMapMarks(brush, side / MARKS_PER_SIDE);
  let exploration = new Exploration();
  let isFogOld = true;

  function placeOf({ x, z }: GroundPoint): [x: number, y: number] {
    return [shareOf(x) * side, shareOf(z) * side];
  }

  function draw({ player, foes, friends, goal }: MapView): void {
    brush.drawImage(picture, 0, 0, side, side);
    brush.drawImage(fog.picture, 0, 0, side, side);
    brush.fillStyle = FOE_COLOR;

    for (const foe of foes.filter((one) => exploration.isKnown(one))) {
      marks.drawDot(...placeOf(foe), Math.max(foe.radius * DOT_PER_METER, SMALLEST_DOT));
    }

    brush.fillStyle = FRIEND_COLOR;

    for (const friend of friends) {
      marks.drawDot(...placeOf(friend), FRIEND_DOT);
    }

    if (goal !== null) {
      marks.drawGoal(...placeOf(goal));
    }

    marks.drawPlayer(...placeOf(player), player.heading);
  }

  return {
    start() {
      exploration = new Exploration();
    },
    show(view) {
      if (exploration.visit(view.player)) {
        isFogOld = true; // painted only when somebody opens the map
        showNames(exploration);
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
