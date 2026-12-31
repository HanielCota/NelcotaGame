import { CRUSH, type GroundPoint, HURL, landingOf } from "@nelcota/game";
import type { Mesh } from "three";
import { atan, float, fract, mix, smoothstep, step, uniform } from "three/tsl";

import type { ShownPerson } from "../../characters/people";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { drawArms, drawFourStar, ECLIPSE, paintOver, pastArm } from "../../eclipse/eclipse-paint";
import { createGroundDisc, discSpot } from "../../eclipse/ground-disc";
import type { ShownGrasp } from "./grasp-view";

/** The biggest one that there is, with room for its border. */
const REACH_METERS = 4.4;

/** Where something in the air falls if its owner lets go now. */
export interface ThrowPlace extends GroundPoint {
  /** How far it hurts, in meters. */
  readonly reach: number;
  readonly seconds: number;
}

type Holder = Pick<ShownPerson, "id" | "x" | "z" | "action" | "actionSeconds">;

function throwOf(
  { id, x, z, action, actionSeconds: seconds }: Holder,
  grasps: readonly ShownGrasp[],
): ThrowPlace[] {
  if (action.kind === "collapse" || (action.kind === "crush" && seconds < CRUSH.landsAt)) {
    return [{ ...action.target, reach: CRUSH.reach, seconds }];
  }

  if (action.kind !== "levitation" && action.kind !== "hurl") {
    return [];
  }

  const held = grasps.find(({ owner }) => owner === id);

  if (held === undefined) {
    return [];
  }

  const reach = held.thing === "barrel" ? HURL.barrelReach : HURL.reach;

  return [{ ...landingOf({ x, z }, action.target), reach, seconds }];
}

/** Every place that the gravity mages point at now. */
export function throwsOf(people: readonly Holder[], grasps: readonly ShownGrasp[]): ThrowPlace[] {
  return people.flatMap((person) => throwOf(person, grasps));
}

interface ThrowMark {
  object: Mesh;
  show: (place: ThrowPlace) => void;
}

/** The violet circle on the ground: broken lines that turn, and arms that go to where it falls. */
export function createThrowMark(): ThrowMark {
  const age = uniform(0);
  const wide = uniform(1);
  const spot = discSpot.mul(REACH_METERS).div(wide); // 1 is where it stops to hurt
  const far = spot.length();
  const angle = atan(spot.x, spot.y).div(Math.PI * 2);
  const dashes = step(fract(angle.mul(8).add(age.mul(0.6))), 0.62);
  const border = ring(far, float(0.965), float(0.034));
  const inner = ring(far, float(0.78), float(0.02)).mul(dashes);
  const arms = pastArm(drawArms(spot, { arms: 6, twist: 0.9, turned: age.mul(1.1) }), 0.74)
    .mul(smoothstep(0.74, 0.5, far))
    .mul(smoothstep(0.14, 0.3, far));
  const star = past(drawFourStar(spot, 0.3), 0);
  const inside = step(far, 0.965);
  const shade = {
    color: mix(paint(ECLIPSE.violet), paint(ECLIPSE.ink), smoothstep(1, 0.1, far)),
    opacity: inside.mul(smoothstep(0, 1, far).mul(0.2).add(0.34)),
  };
  const lit = paintOver(shade, paint(ECLIPSE.pale), arms.mul(0.8).max(inner));
  const { color, opacity } = paintOver(lit, paint(ECLIPSE.light), border.max(star));
  const disc = createGroundDisc(
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
    REACH_METERS,
  );

  return {
    object: disc.object,
    show({ x, z, reach, seconds }) {
      age.value = seconds;
      wide.value = reach;
      disc.lay({ x, z });
    },
  };
}
