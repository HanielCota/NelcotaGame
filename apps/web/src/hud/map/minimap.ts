import { type GroundPoint, landAt, metersBetween } from "@nelcota/game";

import { createMapMarks } from "./map-marks";
import { openBrush, PIXELS_PER_METER, toPixels } from "./map-picture";
import { MAP_TONES, toColor } from "./map-tones";

/** From who plays to the border of the map, in meters. */
const VIEW_RADIUS = 21;

/** A friend or a goal that is farther stays at the border, which tells where to go. */
const BORDER_RADIUS = 18;

/** The dot of a foe, in hundredths of the map. A big one is easy to tell from the others. */
const SMALLEST_DOT = 3.2;
const FRIEND_DOT = 4.4;
const DOT_PER_METER = 5.4;

const FOE_COLOR = "#e0452f";
const FRIEND_COLOR = "#7fd0f5";

interface Foe extends GroundPoint {
  readonly radius: number;
}

/**
 * The surroundings of who plays, with the north always up, as the camera shows them. The caller
 * chooses the foes: who still hangs from a tree is a surprise.
 */
export function createMinimap(
  canvas: HTMLCanvasElement,
  picture: HTMLCanvasElement,
): (
  player: GroundPoint & { heading: number },
  foes: readonly Foe[],
  friends: readonly GroundPoint[],
  goal: GroundPoint | null,
) => void {
  const brush = openBrush(canvas);
  const side = canvas.width;
  const middle = side / 2;
  const scale = middle / VIEW_RADIUS;
  const span = VIEW_RADIUS * 2 * PIXELS_PER_METER;
  const marks = createMapMarks(brush, side / 100);

  /** Where something is on the map, or the way to it when it is outside. */
  function placeOf(point: GroundPoint, player: GroundPoint): [x: number, y: number] {
    const meters = metersBetween(player, point);
    const near = scale * Math.min(1, BORDER_RADIUS / Math.max(meters, 0.01));

    return [middle + (point.x - player.x) * near, middle + (point.z - player.z) * near];
  }

  return (player, foes, friends, goal) => {
    const { middle: heart, name } = landAt(player);
    const left = toPixels(player.x - heart.x - VIEW_RADIUS);
    const top = toPixels(player.z - heart.z - VIEW_RADIUS);

    brush.fillStyle = toColor(MAP_TONES[name].outside);
    brush.fillRect(0, 0, side, side);
    brush.drawImage(picture, left, top, span, span, 0, 0, side, side);
    brush.fillStyle = FOE_COLOR;

    for (const foe of foes) {
      if (metersBetween(player, foe) < VIEW_RADIUS) {
        const dot = Math.max(foe.radius * DOT_PER_METER, SMALLEST_DOT);

        marks.drawDot(
          middle + (foe.x - player.x) * scale,
          middle + (foe.z - player.z) * scale,
          dot,
        );
      }
    }

    brush.fillStyle = FRIEND_COLOR;

    for (const friend of friends) {
      marks.drawDot(...placeOf(friend, player), FRIEND_DOT);
    }

    if (goal !== null) {
      marks.drawGoal(...placeOf(goal, player));
    }

    marks.drawPlayer(middle, middle, player.heading);
  };
}
