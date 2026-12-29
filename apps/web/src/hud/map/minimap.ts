import type { GroundPoint } from "@nelcota/game";

import { FOREST, INK, openBrush, paintMap, PIXELS_PER_METER, toPixels } from "./map-picture";

/** From who plays to the border of the map, in meters. */
const VIEW_RADIUS = 21;

/** A friend who is farther stays at the border, which tells where to go. */
const FRIEND_RADIUS = 19;

/** The dot of a foe, in hundredths of the map. A big one is easy to tell from the others. */
const SMALLEST_DOT = 3.2;
const FRIEND_DOT = 4.4;
const DOT_PER_METER = 5.4;

const FOE_COLOR = "#e0452f";
const FRIEND_COLOR = "#7fd0f5";
const PLAYER_COLOR = "#fff6e0";

/** The arrow of who plays, in hundredths of the map. It points to the south, as a heading of 0. */
const ARROW = [
  [0, 8],
  [5.6, -5.6],
  [0, -2.6],
  [-5.6, -5.6],
] as const;

interface Foe extends GroundPoint {
  readonly radius: number;
}

/**
 * The surroundings of who plays, with the north always up, as the camera shows them. The caller
 * chooses the foes: who still hangs from a tree is a surprise.
 */
export function createMinimap(
  canvas: HTMLCanvasElement,
): (
  player: GroundPoint & { heading: number },
  foes: readonly Foe[],
  friends: readonly GroundPoint[],
) => void {
  const brush = openBrush(canvas);
  const picture = paintMap();
  const side = canvas.width;
  const middle = side / 2;
  const unit = side / 100;
  const scale = middle / VIEW_RADIUS;
  const span = VIEW_RADIUS * 2 * PIXELS_PER_METER;

  brush.lineJoin = "round";
  brush.strokeStyle = INK;
  brush.lineWidth = 1.6 * unit;

  function drawDot(x: number, y: number, radius: number): void {
    brush.beginPath();
    brush.arc(x, y, radius * unit, 0, Math.PI * 2);
    brush.fill();
    brush.stroke();
  }

  function drawPlayer(heading: number): void {
    brush.save();
    brush.translate(middle, middle);
    brush.rotate(-heading);
    brush.beginPath();

    for (const [x, y] of ARROW) {
      brush.lineTo(x * unit, y * unit);
    }

    brush.closePath();
    brush.fillStyle = PLAYER_COLOR;
    brush.fill();
    brush.stroke();
    brush.restore();
  }

  return ({ x, z, heading }, foes, friends) => {
    const left = toPixels(x - VIEW_RADIUS);
    const top = toPixels(z - VIEW_RADIUS);

    brush.fillStyle = FOREST;
    brush.fillRect(0, 0, side, side);
    brush.drawImage(picture, left, top, span, span, 0, 0, side, side);
    brush.fillStyle = FOE_COLOR;

    for (const foe of foes) {
      if (Math.hypot(foe.x - x, foe.z - z) < VIEW_RADIUS) {
        const radius = Math.max(foe.radius * DOT_PER_METER, SMALLEST_DOT);

        drawDot(middle + (foe.x - x) * scale, middle + (foe.z - z) * scale, radius);
      }
    }

    brush.fillStyle = FRIEND_COLOR;

    for (const friend of friends) {
      const meters = Math.hypot(friend.x - x, friend.z - z);
      const near = scale * Math.min(1, FRIEND_RADIUS / Math.max(meters, 0.01));

      drawDot(middle + (friend.x - x) * near, middle + (friend.z - z) * near, FRIEND_DOT);
    }

    drawPlayer(heading);
  };
}
