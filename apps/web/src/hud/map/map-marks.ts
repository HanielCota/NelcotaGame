import { INK } from "./map-picture";

/** In meters. The giant of the last phase would cover the whole map. */
export const BIGGEST_FOE = 2;

const GOAL_COLOR = "#ffd34d";
const RESCUE_COLOR = "#ff9d2e";
const PLAYER_COLOR = "#fff6e0";

/** The shapes, in hundredths of the map. The arrow points to the south, as a heading of 0. */
const ARROW = [
  [0, 8],
  [5.6, -5.6],
  [0, -2.6],
  [-5.6, -5.6],
] as const;

/** A diamond, so nobody has to tell it from the round dots by the color. */
const DIAMOND = [
  [0, -7.4],
  [7.4, 0],
  [0, 7.4],
  [-7.4, 0],
] as const;

/** A sun, as the ones that count who may still come back. */
const SUN_POINTS = 8;
const SUN = Array.from({ length: SUN_POINTS * 2 }, (_, corner) => {
  const angle = (corner * Math.PI) / SUN_POINTS;
  const reach = corner % 2 === 0 ? 8.6 : 5;

  return [Math.sin(angle) * reach, -Math.cos(angle) * reach] as const;
});

export interface MapMarks {
  /** With the color that the brush already has. */
  drawDot: (x: number, y: number, radius: number) => void;
  drawGoal: (x: number, y: number) => void;
  /** Where a friend helps who fell. */
  drawRescue: (x: number, y: number) => void;
  drawPlayer: (x: number, y: number, heading: number) => void;
}

/** What moves over the picture of the map. One unit is a hundredth of its side. */
export function createMapMarks(brush: CanvasRenderingContext2D, unit: number): MapMarks {
  brush.lineJoin = "round";
  brush.strokeStyle = INK;
  brush.lineWidth = 1.6 * unit;

  function drawShape(corners: readonly (readonly [number, number])[], color: string): void {
    brush.beginPath();

    for (const [x, y] of corners) {
      brush.lineTo(x * unit, y * unit);
    }

    brush.closePath();
    brush.fillStyle = color;
    brush.fill();
    brush.stroke();
  }

  return {
    drawDot(x, y, radius) {
      brush.beginPath();
      brush.arc(x, y, radius * unit, 0, Math.PI * 2);
      brush.fill();
      brush.stroke();
    },
    drawGoal(x, y) {
      brush.save();
      brush.translate(x, y);
      drawShape(DIAMOND, GOAL_COLOR);
      brush.restore();
    },
    drawRescue(x, y) {
      brush.save();
      brush.translate(x, y);
      drawShape(SUN, RESCUE_COLOR);
      brush.restore();
    },
    drawPlayer(x, y, heading) {
      brush.save();
      brush.translate(x, y);
      brush.rotate(-heading);
      drawShape(ARROW, PLAYER_COLOR);
      brush.restore();
    },
  };
}
