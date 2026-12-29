import { INK } from "./map-picture";

const GOAL_COLOR = "#ffd34d";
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

export interface MapMarks {
  /** With the color that the brush already has. */
  drawDot: (x: number, y: number, radius: number) => void;
  drawGoal: (x: number, y: number) => void;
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
    drawPlayer(x, y, heading) {
      brush.save();
      brush.translate(x, y);
      brush.rotate(-heading);
      drawShape(ARROW, PLAYER_COLOR);
      brush.restore();
    },
  };
}
