import { type HeroKind, isAscended } from "@nelcota/game";
import { MathUtils } from "three";
import { attribute, mix, saturation, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";

import type { Pose } from "./pose";

const CHANGE_PER_SECOND = 9;

/** The hair of who takes the supreme form, which turns white with a little of gold in its shade. */
export interface StormHair {
  readonly recolor: (color: Node<"vec4">) => Node<"vec4">;
  readonly follow: (pose: Pose, seconds: number) => void;
}

/** Null for the bodies that have no hair to change. The model marks it, corner by corner. */
export function createStormHair(hero: HeroKind): StormHair | null {
  if (hero !== "stormRunner") {
    return null;
  }

  const amount = uniform(0);

  return {
    recolor(color) {
      const isHair = smoothstep(0.3, 0.7, attribute<"float">("_hair", "float"));
      const light = smoothstep(0.02, 0.5, saturation(color.rgb, 0).x);
      const white = mix(vec3(0.6, 0.47, 0.3), vec3(1, 0.99, 0.93), light);

      return vec4(mix(color.rgb, white, isHair.mul(amount)), color.a);
    },
    follow({ storm }, seconds) {
      const wanted = isAscended({ storm: storm ?? null }) ? 1 : 0;

      amount.value = MathUtils.damp(amount.value, wanted, CHANGE_PER_SECOND, seconds);
    },
  };
}
