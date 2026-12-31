import { CRUSH, type GroundPoint, HURL, landingOfThrow, throwTarget } from "@nelcota/game";
import type { Mesh } from "three";
import { atan, float, fract, mix, smoothstep, step, uniform } from "three/tsl";

import type { ShownPerson } from "../../characters/people";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { drawArms, drawFourStar, ECLIPSE, paintOver, pastArm } from "../../eclipse/eclipse-paint";
import { createGroundDisc, discSpot } from "../../eclipse/ground-disc";
import type { ShownFight } from "../../shown-fight";

/** The biggest one that there is, with room for its border. */
const REACH_METERS = 5.4;

const HELD_STRENGTH = 0.45;

/** Where something in the air falls if its owner lets go now. */
export interface ThrowPlace extends GroundPoint {
  /** How far it hurts, in meters. */
  readonly reach: number;
  readonly seconds: number;
  /** It is not on its way yet, so the mark hides less of the ground. */
  readonly isOnlyHeld: boolean;
}

type Holder = Pick<ShownPerson, "id" | "x" | "z" | "action" | "actionSeconds">;

function throwOf(
  person: Holder,
  isMe: boolean,
  { grasps, enemies }: Pick<ShownFight, "grasps" | "enemies">,
): ThrowPlace[] {
  const { id, action, actionSeconds: seconds } = person;

  if (action.kind === "collapse" || (action.kind === "crush" && seconds < CRUSH.landsAt)) {
    return [{ ...action.target, reach: CRUSH.reach, seconds, isOnlyHeld: false }];
  }

  const held = grasps.find(({ owner }) => owner === id);

  // Where a friend may still throw it would only fill the ground with circles.
  if (held === undefined || (action.kind !== "hurl" && !(isMe && action.kind === "levitation"))) {
    return [];
  }

  const foe = enemies.find((enemy) => enemy.id === held.foe);
  const target = action.kind === "hurl" ? action.target : throwTarget(person, held, foe);
  const reach = held.thing === "barrel" ? HURL.barrelReach : HURL.reach;

  const isOnlyHeld = action.kind === "levitation";

  return [{ ...landingOfThrow(held, target, foe).place, reach, seconds, isOnlyHeld }];
}

/** Every place where the gravity mages are about to throw something. */
export function throwsOf(
  people: readonly Holder[],
  me: string,
  fight: Pick<ShownFight, "grasps" | "enemies">,
): ThrowPlace[] {
  return people.flatMap((person) => throwOf(person, person.id === me, fight));
}

interface ThrowMark {
  object: Mesh;
  show: (place: ThrowPlace) => void;
}

/** The violet circle on the ground: broken lines that turn, and arms that go to where it falls. */
export function createThrowMark(): ThrowMark {
  const age = uniform(0);
  const wide = uniform(1);
  const strength = uniform(1);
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
    createGlowPaint({ colorNode: color, opacityNode: opacity.mul(strength) }),
    REACH_METERS,
  );

  return {
    object: disc.object,
    show({ x, z, reach, seconds, isOnlyHeld }) {
      age.value = seconds;
      wide.value = reach;
      strength.value = isOnlyHeld ? HELD_STRENGTH : 1;
      disc.lay({ x, z });
    },
  };
}
