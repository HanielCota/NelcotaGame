import {
  ALTAR,
  FINALE_ALTAR,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  isHome,
  metersBetween,
  pointAhead,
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
import { findAltar, findRescue } from "./rescue";

/** From who plays to the arrow, on the ground. */
const ARROW_METERS = 2.3;

/** Closer than this the boss is already on the screen. */
const NEAR_METERS = 9;

/** Nobody walks this fast without sprinting. A roll goes faster, and is not a run. */
const SPRINTING = SPRINT_METERS_PER_SECOND * 0.9;

export interface Guide {
  /** Somebody has just entered a match. */
  start: () => void;
  show: (match: ShownMatch, goal: GroundPoint | null) => void;
}

/** The next boss to defeat, wherever it is now, or the altar of the last phase. Null with nowhere to go. */
export function findGoal(match: ShownMatch): GroundPoint | null {
  const stage = match.finale?.stage;

  if (stage === "altar" || stage === "seed") {
    return FINALE_ALTAR;
  }

  const next = findNextBoss(match);

  return match.enemies.find(({ kind }) => kind === next) ?? null;
}

/** Where who plays has to walk to now. Null when they cannot walk, or have nowhere to go. */
function findWay(match: ShownMatch, goal: GroundPoint | null): GroundPoint | null {
  return match.player.action.kind === "fallen" ? null : (findAltar(match) ?? goal);
}

/** An arrow on the ground, around who plays, that points to the goal. */
function createWay(
  camera: GameCamera,
): (player: GroundPoint, goal: GroundPoint | null, isAltar: boolean) => void {
  const arrow = findPart("way");

  return (player, goal, isAltar) => {
    const isFar =
      goal !== null && metersBetween(player, goal) > (isAltar ? ALTAR.radius : NEAR_METERS);

    arrow.hidden = !isFar;

    if ("altar" in arrow.dataset !== isAltar) {
      arrow.toggleAttribute("data-altar", isAltar);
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
    show(match, goal) {
      const { player, events, phase, defeatedBosses, finale, hope } = match;
      const rescue = findRescue(match);
      const isSprinting = player.action.kind === "free" && player.speed > SPRINTING;
      const meters = goal === null ? 0 : metersBetween(player, goal);

      goalPanel.show({ phase, defeatedBosses, finale, losses: hope.losses }, meters, rescue);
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
