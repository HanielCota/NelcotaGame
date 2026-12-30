import {
  distanceToArea,
  type Enemy,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  metersBetween,
  pointAhead,
  RANCH,
  SPRINT_METERS_PER_SECOND,
} from "@nelcota/game";

import { createFirstSteps, type Lessons } from "../hud/guide/first-steps-panel";
import { createGoal } from "../hud/guide/goal";
import { findNextBoss } from "../hud/guide/goal-text";
import { findPart } from "../hud/page";
import type { GameCamera } from "../scene/view/camera";
import { placeOnScreen } from "../scene/view/place-on-screen";
import type { ShownMatch } from "./match/shown-match";

/** From who plays to the arrow, on the ground. */
const ARROW_METERS = 2.3;

/** Closer than this the boss is already on the screen. */
const NEAR_METERS = 9;

/** Nobody walks this fast without sprinting. A roll goes faster, and is not a run. */
const SPRINTING = SPRINT_METERS_PER_SECOND * 0.9;

export interface Guide {
  /** Somebody has just entered a match. */
  start: () => void;
  show: (match: ShownMatch, goal: Enemy | null) => void;
}

/** The next boss to defeat, wherever it is now. Null after the victory. */
export function findGoal(match: ShownMatch): Enemy | null {
  const next = findNextBoss(match);

  return match.enemies.find(({ kind }) => kind === next) ?? null;
}

/** An arrow on the ground, around who plays, that points to the goal. */
function createWay(camera: GameCamera): (player: GroundPoint, goal: GroundPoint | null) => void {
  const arrow = findPart("way");

  return (player, goal) => {
    const isFar = goal !== null && metersBetween(player, goal) > NEAR_METERS;

    arrow.hidden = !isFar;

    if (!isFar) {
      return;
    }

    const y = floorHeightAt(player);
    const ahead = pointAhead(player, headingTo(player, goal), ARROW_METERS);
    const from = placeOnScreen(camera, { x: player.x, y, z: player.z });
    const to = placeOnScreen(camera, { ...ahead, y });
    const angle = Math.atan2(to.y - from.y, to.x - from.x);

    arrow.style.translate = `${to.x.toFixed(1)}px ${to.y.toFixed(1)}px`;
    arrow.style.rotate = `${angle.toFixed(2)}rad`;
  };
}

/** What to do in the match, where to go and how to play. */
export function createGuide(me: string, camera: GameCamera, lessons: Lessons): Guide {
  const goalPanel = createGoal();
  const showWay = createWay(camera);
  const showSteps = createFirstSteps(me, lessons);
  const hint = findPart("sprint");

  return {
    start: goalPanel.start,
    show({ player, events, phase, defeatedBosses }, goal) {
      const isSprinting = player.action.kind === "free" && player.speed > SPRINTING;
      const meters = goal === null ? 0 : metersBetween(player, goal);

      goalPanel.show({ phase, defeatedBosses }, meters);
      showWay(player, goal);

      if (hint.dataset["on"] !== String(isSprinting)) {
        hint.dataset["on"] = String(isSprinting);
      }

      showSteps({
        isWalking: player.speed > 0,
        isSprinting,
        isAtRanch: distanceToArea(RANCH, player.x, player.z) <= 0,
        events,
      });
    },
  };
}
