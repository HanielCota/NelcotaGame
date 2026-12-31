import { CONSTELLATION, floorHeightAt, smoothstep } from "@nelcota/game";
import { Group } from "three";

import type { Pose } from "../characters/pose";
import type { StrikeEffect } from "../strikes/strike-effect";
import { createStarGem } from "./star-gem";

/** The arc behind the shoulders, in meters from the feet. */
const ARC = { aside: 1.15, middleUp: 1.85, up: 0.8, behind: 0.4, radians: 0.52 } as const;

const SIZE = 1.1;
const GROW_SECONDS = 0.12;

/** The ones at the borders appear last. */
const LATE_SECONDS = 0.025;

/** They look up until she closes the hand, and then to the danger. */
const UPRIGHT = -Math.PI / 2;
const TURNS_FROM = 0.12;

/** The five crystals that wait in the air. Each one is gone when the real one leaves. */
export function createWaitingCrystals(): StrikeEffect {
  const gem = createStarGem();
  const object = new Group();
  const crystals = Array.from({ length: CONSTELLATION.crystals }, () => gem.clone());

  object.add(...crystals);

  function place({ x, z, heading, actionSeconds }: Pose, index: number): void {
    const { startsAt, secondsPerCrystal } = CONSTELLATION;
    const crystal = crystals[index];

    if (crystal === undefined) {
      return;
    }

    const away = index - (crystals.length - 1) / 2;
    const angle = away * ARC.radians;
    const aside = Math.sin(angle) * ARC.aside;
    const born = Math.abs(away) * LATE_SECONDS;
    const turned = smoothstep(actionSeconds, TURNS_FROM, startsAt);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];

    crystal.visible = actionSeconds < startsAt + index * secondsPerCrystal;
    crystal.scale.setScalar(
      Math.max(SIZE * smoothstep(actionSeconds, born, born + GROW_SECONDS), 0.001),
    );
    crystal.position.set(
      x + cos * aside - sin * ARC.behind,
      floorHeightAt({ x, z }) + ARC.middleUp + Math.cos(angle) * ARC.up,
      z - sin * aside - cos * ARC.behind,
    );
    crystal.rotation.set(UPRIGHT * (1 - turned), heading + angle * (1 - turned), 0, "YXZ");
  }

  return {
    object,
    show(pose) {
      object.visible = pose.action.kind === "constellation";

      if (!object.visible) {
        return;
      }

      for (const index of crystals.keys()) {
        place(pose, index);
      }
    },
  };
}
