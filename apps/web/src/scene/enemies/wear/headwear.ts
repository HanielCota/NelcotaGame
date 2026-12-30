import { type Phase, PHASES } from "@nelcota/game";
import { type BufferGeometry, ConeGeometry, Group, Matrix4, OctahedronGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { CrownFit } from "../enemy-looks";
import { createCrown } from "./crown";
import { createFuse, type Fuse } from "./fuse";

const CROWN_COLORS: Readonly<Record<Phase, string>> = { 1: "#ffc933", 2: "#ff7a2b", 3: "#dff3ff" };

/** Measures of the horns and of the crystals, compared with the radius of the crown. */
const HORN = { width: 0.36, length: 1.7, bend: 0.75, lean: 0.95 } as const;
const HORN_PIECES = 8;

/** Around the head, in radians from its face, and how long each crystal is. */
const CRYSTALS = [
  { turn: 1.45, length: 1.9 },
  { turn: -1.45, length: 1.9 },
  { turn: 2.2, length: 1.3 },
  { turn: -2.2, length: 1.3 },
  { turn: Math.PI, length: 1.6 },
] as const;
const CRYSTAL_WIDTH = 0.34;
const CRYSTAL_LEAN = 0.6;

const HERE = [new Matrix4()];

/** Two horns that open to the sides and point up. */
function createHorns(radius: number): BufferGeometry {
  const length = radius * HORN.length;
  const horn = new ConeGeometry(radius * HORN.width, length, 8, HORN_PIECES);
  const corners = horn.getAttribute("position");

  horn.translate(0, length / 2, 0);

  for (let index = 0; index < corners.count; index += 1) {
    const share = corners.getY(index) / length;

    corners.setX(index, corners.getX(index) - share * share * radius * HORN.bend);
  }

  horn.computeVertexNormals();
  horn.rotateZ(-HORN.lean).translate(radius * 0.95, 0, 0);

  return mergeGeometries([horn, horn.clone().rotateY(Math.PI)]);
}

/** Pieces of ice that grew on the sides and behind, so the face stays free. */
function createCrystals(radius: number): BufferGeometry {
  return mergeGeometries(
    CRYSTALS.map(({ turn, length }) =>
      new OctahedronGeometry(1)
        .scale(radius * CRYSTAL_WIDTH, (radius * length) / 2, radius * CRYSTAL_WIDTH)
        .translate(0, (radius * length) / 3, 0)
        .rotateX(CRYSTAL_LEAN)
        .translate(0, 0, radius * 0.95)
        .rotateY(turn),
    ),
  );
}

function createSign({ radius, x, y }: CrownFit, phase: Phase): Group {
  const sign = new Group();

  if (phase === 1) {
    return sign;
  }

  const isNight = phase === 3;
  const geometry = isNight ? createCrystals(radius) : createHorns(radius);
  const material = createToonPaint({ color: isNight ? "#9fe8ff" : "#4a2a22" });

  sign.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));
  sign.position.set(x, y, 0);

  return sign;
}

export interface Headwear {
  readonly object: Group;
  readonly wear: (phase: Phase) => void;
  /** Only who has a fuse shows it. */
  readonly burn: Fuse["burn"];
}

interface HeadwearLook {
  fit: CrownFit;
  isCrowned: boolean;
  hasFuse: boolean;
}

/** Prepares once the horns and the crystals of a model, which everybody of its kind wears. */
export function createHeadwearMaker(fit: CrownFit): (look: Omit<HeadwearLook, "fit">) => Headwear {
  const signs = new Map(PHASES.map((phase) => [phase, createSign(fit, phase)]));

  return (look) => createHeadwear({ fit, ...look }, signs);
}

/** What tells the phase of an enemy, horns or crystals, and the crown of the bosses. */
function createHeadwear(
  { fit, isCrowned, hasFuse }: HeadwearLook,
  signs: ReadonlyMap<Phase, Group>,
): Headwear {
  const object = new Group();
  const fuse = hasFuse ? createFuse(fit) : null;
  const sets = PHASES.map((phase) => {
    const set = new Group();
    const sign = signs.get(phase);

    if (sign !== undefined) {
      set.add(sign.clone());
    }

    if (isCrowned) {
      set.add(createCrown(fit, CROWN_COLORS[phase]));
    }

    object.add(set);

    return { phase, set };
  });

  if (fuse !== null) {
    object.add(fuse.object);
  }

  return {
    object,
    burn(share, time) {
      fuse?.burn(share, time);
    },
    wear(now) {
      for (const { phase, set } of sets) {
        set.visible = phase === now;
      }
    },
  };
}
