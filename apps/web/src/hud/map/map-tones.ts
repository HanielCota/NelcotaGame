import type { LandName } from "@nelcota/game";

export type Tone = readonly [red: number, green: number, blue: number];

/** The colors of the ground of a land, the same of the scene and a little flatter. */
export interface MapTones {
  /** Where nobody walks. */
  readonly outside: Tone;
  readonly field: Tone;
  readonly darkField: Tone;
  readonly paleField: Tone;
  readonly leaves: Tone;
  readonly trail: Tone;
  readonly darkTrail: Tone;
  readonly paleTrail: Tone;
  readonly trailLip: Tone;
  readonly water: Tone;
  readonly waterLip: Tone;
  /** The floor of the last fight. */
  readonly arena: string;
}

const GRASS: Tone = [147, 189, 66];

export const MAP_TONES: Readonly<Record<LandName, MapTones>> = {
  meadow: {
    outside: [79, 122, 44],
    field: GRASS,
    darkField: [112, 152, 62],
    paleField: GRASS,
    leaves: [223, 171, 85],
    trail: [210, 154, 99],
    darkTrail: [125, 96, 71],
    paleTrail: [216, 196, 164],
    trailLip: [128, 83, 47],
    water: [93, 186, 196],
    waterLip: [47, 116, 130],
    arena: "#d9cdb4",
  },
  beach: {
    outside: [92, 140, 62],
    field: [240, 214, 154],
    darkField: [150, 126, 88],
    paleField: [160, 194, 88],
    leaves: [226, 178, 92],
    trail: [214, 174, 112],
    darkTrail: [118, 94, 70],
    paleTrail: [208, 170, 108],
    trailLip: [170, 124, 74],
    water: [66, 194, 206],
    waterLip: [28, 128, 152],
    arena: "#ecd29a",
  },
  backlands: {
    outside: [88, 56, 42],
    field: [188, 104, 66],
    darkField: [78, 50, 48],
    paleField: [172, 142, 122],
    leaves: [204, 120, 62],
    trail: [224, 156, 104],
    darkTrail: [112, 68, 58],
    paleTrail: [206, 178, 152],
    trailLip: [120, 60, 38],
    water: [96, 142, 134],
    waterLip: [52, 78, 78],
    arena: "#5a3734",
  },
  heart: {
    outside: [24, 14, 16],
    field: [40, 24, 22],
    darkField: [40, 24, 22],
    paleField: [40, 24, 22],
    leaves: [40, 24, 22],
    trail: [92, 58, 42],
    darkTrail: [92, 58, 42],
    paleTrail: [92, 58, 42],
    trailLip: [150, 96, 58],
    water: [24, 14, 16],
    waterLip: [24, 14, 16],
    arena: "#6a4530",
  },
};

export function toColor(tone: Tone): string {
  return `rgb(${tone.join(" ")})`;
}
