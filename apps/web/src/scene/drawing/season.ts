import type { Phase } from "@nelcota/game";
import { Color } from "three";
import { luminance, mix, smoothstep, uniform } from "three/tsl";
import type { Node } from "three/webgpu";

/** The scenery of a phase: the light, the color of what is green and what floats in the air. */
interface Season {
  readonly sun: string;
  readonly sunStrength: number;
  readonly sky: string;
  /** The light that the ground gives back. */
  readonly earth: string;
  readonly skyStrength: number;
  /** Behind everything, where the map ends. */
  readonly horizon: string;
  readonly meadow: string;
  readonly leaves: string;
  /** How much of the green is gone, from 0 to 1. */
  readonly change: number;
  /** From 0 to 1, all over the map. */
  readonly fallingLeaves: number;
  readonly fireflies: number;
  readonly butterflies: number;
}

export const SEASONS: Readonly<Record<Phase, Season>> = {
  /** A clear morning. */
  1: {
    sun: "#fff0d6",
    sunStrength: 2.3,
    sky: "#fff6e0",
    earth: "#b9b06a",
    skyStrength: 1.5,
    horizon: "#33561f",
    meadow: "#ffffff",
    leaves: "#ffffff",
    change: 0,
    fallingLeaves: 0,
    fireflies: 0,
    butterflies: 1,
  },
  /** The dry season at the end of the afternoon. */
  2: {
    sun: "#ffb778",
    sunStrength: 2.6,
    sky: "#ffdcc4",
    earth: "#b07a5c",
    skyStrength: 1.25,
    horizon: "#6b3417",
    meadow: "#ffb84d",
    leaves: "#ff6a2b",
    change: 0.9,
    fallingLeaves: 1,
    fireflies: 0,
    butterflies: 1,
  },
  /** A night with a full moon. */
  3: {
    sun: "#a9c4ff",
    sunStrength: 1.7,
    sky: "#8d9dff",
    earth: "#3d4a86",
    skyStrength: 1.3,
    horizon: "#0f1b3a",
    meadow: "#6fd0c4",
    leaves: "#7a8cff",
    change: 0.75,
    fallingLeaves: 0,
    fireflies: 1,
    butterflies: 0, // asleep
  },
};

/** The darker a green is, the more light the new color needs to look as strong as it was. */
const NEW_COLOR_LIGHT = 1.7;

const change = uniform(0);
const meadow = uniform(new Color());
const leaves = uniform(new Color());

/** What moves in the air reads these, and disappears with 0. */
export const fallingLeaves = uniform(0);
export const fireflies = uniform(0);
export const butterflies = uniform(0);

/** Every paint of the scene that depends on the phase takes its new color at once. */
export function changeSeason(phase: Phase): void {
  const season = SEASONS[phase];

  change.value = season.change;
  meadow.value.set(season.meadow);
  leaves.value.set(season.leaves);
  fallingLeaves.value = season.fallingLeaves;
  fireflies.value = season.fireflies;
  butterflies.value = season.butterflies;
}

/** Only what is green changes: the gold of the stone circle and the ipes in flower stay. */
function repaint(color: Node<"vec3">, into: Node<"color">): Node<"vec3"> {
  const green = smoothstep(0, 0.06, color.g.sub(color.r));

  return mix(color, luminance(color).mul(into).mul(NEW_COLOR_LIGHT), green.mul(change));
}

export function seasonMeadow(color: Node<"vec3">): Node<"vec3"> {
  return repaint(color, meadow);
}

export function seasonLeaves(color: Node<"vec3">): Node<"vec3"> {
  return repaint(color, leaves);
}
