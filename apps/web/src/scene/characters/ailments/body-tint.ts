import type { AilmentKind } from "@nelcota/game";
import { MathUtils } from "three";
import { mix, saturation, sin, smoothstep, time, uniform, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";

const CHANGE_PER_SECOND = 14;

/** The ice around the body already is blue, so the body inside it keeps some of its colors. */
const COLD = 0.6;
const VENOM = 0.72;

/** The blood that she drinks shines for a moment and is gone. */
const FED = 0.8;
const FED_FADES_PER_SECOND = 7;

/** Only a flash, at each beat of the heart. */
const WOUND = 0.6;
const BEATS_PER_SECOND = 2;

export interface BodyTint {
  /** The color of a body, with what it suffers. */
  recolor: (color: Node<"vec4">) => Node<"vec4">;
  follow: (ailment: AilmentKind | null, seconds: number) => void;
  /** Shines once in the color of wine. */
  feed: () => void;
}

/** From the dark parts of a drawing to the light ones, so its lines are still there. */
function ramp(
  light: Node<"float">,
  [dark, middle, bright]: readonly [Node<"vec3">, Node<"vec3">, Node<"vec3">],
): Node<"vec3"> {
  return mix(mix(dark, middle, smoothstep(0, 0.35, light)), bright, smoothstep(0.35, 0.95, light));
}

/** Blue inside the ice, all of gold as a statue, green from the poison, red at each beat of a cut, and wine when blood arrives. */
export function createBodyTint(): BodyTint {
  const cold = uniform(0);
  const gold = uniform(0);
  const venom = uniform(0);
  const wound = uniform(0);
  const fed = uniform(0);

  return {
    recolor(color) {
      const light = saturation(color.rgb, 0).x;
      const icy = ramp(light, [vec3(0.02, 0.16, 0.6), vec3(0.2, 0.6, 1), vec3(0.8, 0.97, 1)]);
      const golden = ramp(light.sqrt(), [
        vec3(0.3, 0.1, 0.005),
        vec3(0.95, 0.5, 0.03),
        vec3(1, 0.9, 0.35),
      ]);
      const sick = ramp(light, [
        vec3(0.03, 0.12, 0.02),
        vec3(0.2, 0.62, 0.06),
        vec3(0.75, 1, 0.35),
      ]);
      const bloody = ramp(light, [vec3(0.2, 0, 0.02), vec3(0.85, 0.05, 0.08), vec3(1, 0.5, 0.45)]);
      const wine = ramp(light, [
        vec3(0.16, 0, 0.05),
        vec3(0.62, 0.03, 0.18),
        vec3(0.92, 0.28, 0.42),
      ]);
      const beat = sin(time.mul(Math.PI * 2 * BEATS_PER_SECOND)).max(0);
      const pulse = sin(time.mul(7)).mul(0.18).add(0.82);
      const poisoned = mix(color.rgb, sick, venom.mul(pulse));
      const wounded = mix(poisoned, bloody, wound.mul(beat));

      const drunk = mix(wounded, wine, fed);

      return vec4(mix(mix(drunk, icy, cold), golden, gold), color.a);
    },
    follow(ailment, seconds) {
      const damp = (from: number, goal: number): number =>
        MathUtils.damp(from, goal, CHANGE_PER_SECOND, seconds);

      cold.value = damp(cold.value, ailment === "frozen" ? COLD : 0);
      gold.value = damp(gold.value, ailment === "gilded" ? 1 : 0);
      venom.value = damp(venom.value, ailment === "poisoned" ? VENOM : 0);
      wound.value = damp(wound.value, ailment === "bleeding" ? WOUND : 0);
      fed.value = MathUtils.damp(fed.value, 0, FED_FADES_PER_SECOND, seconds);
    },
    feed() {
      fed.value = FED;
    },
  };
}
