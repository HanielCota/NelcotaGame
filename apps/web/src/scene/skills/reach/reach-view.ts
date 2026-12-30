import { type GroundPoint, type SkillReach } from "@nelcota/game";
import { Group, MathUtils, type Object3D } from "three";

import { Pool } from "../../drawing/pool";
import { type CaughtMark, createCaughtMark } from "./caught-mark";
import { createReachArea } from "./reach-area";
import { createReachLimit } from "./reach-limit";

const OPEN_SECONDS = 0.16;

/** Around the body of who would be hit. */
const MARK_MARGIN = 0.35;

/** Somebody that a skill may hit. */
export interface Standing extends GroundPoint {
  readonly id: string;
  readonly radius: number;
}

export interface ReachView {
  object: Object3D;
  /** Without a reach, it fades. */
  show: (
    reach: SkillReach | null,
    caller: GroundPoint,
    foes: readonly Standing[],
    seconds: number,
  ) => void;
}

/** Shows on the ground how far a skill goes and who it would hit, before it is used. */
export function createReachView(): ReachView {
  const object = new Group();
  const area = createReachArea();
  const limit = createReachLimit();
  const marks = new Pool<CaughtMark>(object, createCaughtMark);
  let open = 0;
  let last: SkillReach | null = null;

  object.add(area.object, limit.object);

  return {
    object,
    show(reach, caller, foes, seconds) {
      last = reach ?? last;
      open += (reach === null ? -seconds : seconds) / OPEN_SECONDS;
      open = MathUtils.clamp(open, 0, 1);

      const shown = open === 0 ? null : last;
      const caught = new Set(reach?.foes);

      marks.show(
        foes.filter(({ id }) => caught.has(id)),
        (mark, foe) => {
          mark.show(foe, foe.radius + MARK_MARGIN, open);
        },
      );
      area.object.visible = shown !== null;
      limit.object.visible = shown !== null && shown.farthest !== null;

      if (shown === null) {
        return;
      }

      area.show(shown, open, seconds);

      if (shown.farthest !== null) {
        limit.show(caller, shown.farthest, open);
      }
    },
  };
}
