import {
  type Enemy,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  isHome,
  metersBetween,
  pointAhead,
  REBIRTH,
  SPRINT_METERS_PER_SECOND,
} from "@nelcota/game";

import { createPurse } from "../hud/coins/coin-counter";
import { createFirstSteps, type Lessons } from "../hud/guide/first-steps-panel";
import { createGoal } from "../hud/guide/goal";
import { findNextBoss } from "../hud/guide/goal-text";
import { findPart } from "../hud/page";
import { createHopeRow } from "../hud/rebirth/hope-row";
import type { GameCamera } from "../scene/view/camera";
import { placeOnScreen } from "../scene/view/place-on-screen";
import type { ShownMatch } from "./match/shown-match";
import { findRescue, findRescuePlace } from "./rescue";

/** From who plays to the arrow, on the ground. */
const ARROW_METERS = 2.3;

/** Closer than this the boss is already on the screen. */
const NEAR_METERS = 9;

/** Nobody walks this fast without sprinting. A roll goes faster, and is not a run. */
const SPRINTING = SPRINT_METERS_PER_SECOND * 0.9;

export interface Guide {
  /** Somebody has just entered a match. */
  start: () => void;
  /** The eyes are where the screen looks: at who plays or, on the ground, at a friend. */
  show: (match: ShownMatch, goal: Enemy | null, eyes: GroundPoint) => void;
}

/** The next boss to defeat, wherever it is now. Null after the victory. */
export function findGoal(match: ShownMatch): Enemy | null {
  const next = findNextBoss(match);

  return match.enemies.find(({ kind }) => kind === next) ?? null;
}

/** Where who plays has to walk to now. Null when they cannot walk, or have nowhere to go. */
function findWay(match: ShownMatch, goal: Enemy | null): GroundPoint | null {
  return match.player.action.kind === "fallen" ? null : (findRescuePlace(match) ?? goal);
}

/** An arrow on the ground, around who plays, that points to the goal. */
function createWay(
  camera: GameCamera,
): (player: GroundPoint, goal: GroundPoint | null, isRescue: boolean) => void {
  const arrow = findPart("way");

  return (player, goal, isRescue) => {
    const isFar =
      goal !== null && metersBetween(player, goal) > (isRescue ? REBIRTH.reach : NEAR_METERS);

    arrow.hidden = !isFar;

    if ("rescue" in arrow.dataset !== isRescue) {
      arrow.toggleAttribute("data-rescue", isRescue);
    }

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
  const showHope = createHopeRow();
  const showPurse = createPurse();
  const showWay = createWay(camera);
  const showSteps = createFirstSteps(me, lessons);
  const hint = findPart("sprint");

  return {
    start: goalPanel.start,
    show(match, goal, eyes) {
      const { player, events, phase, defeatedBosses, hope } = match;
      const rescue = findRescue(match);
      const isSprinting = player.action.kind === "free" && player.speed > SPRINTING;
      const meters = goal === null ? 0 : metersBetween(eyes, goal);

      goalPanel.show({ phase, defeatedBosses, losses: hope.losses }, meters, rescue);
      showHope(hope.rebirthsLeft);
      showPurse(player.purse);
      showWay(player, findWay(match, goal), rescue !== null);

      if (hint.dataset["on"] !== String(isSprinting)) {
        hint.dataset["on"] = String(isSprinting);
      }

      showSteps({
        isWalking: player.speed > 0,
        isSprinting,
        isAtRanch: isHome(player),
        events,
      });
    },
  };
}
