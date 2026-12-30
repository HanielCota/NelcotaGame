import { BANDSTAND } from "@nelcota/game";
import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Vector3,
} from "three";
import { attribute, positionLocal } from "three/tsl";
import type { MeshToonNodeMaterial } from "three/webgpu";

import { createInstances } from "../drawing/instances";
import { windPush } from "../drawing/motion/wind";
import { createOutlines, OUTLINE_COLOR } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { pointsOfRope, ROPE_PIECE, ropePieces } from "./rope";
import { WOOD_PAINT } from "./wood";

const POLES = 6;
const POLE_REACH_METERS = 7.6;
const POLE_METERS = 3.4;
const ROOF_REACH_METERS = 3.05;
const ROOF_METERS = 3.75;
const FLAGS_PER_LINE = 8;
const SAG_METERS = 0.55;
const COLORS = ["#e2574c", "#f3b93c", "#4f9fc4", "#7bb04b", "#f3ead2"] as const;

interface PartyPlaces {
  poles: Matrix4[];
  ropes: Matrix4[];
  flags: Matrix4[];
}

/** The small paper flag of the June parties, with two points at the bottom. */
function createFlag(): BufferGeometry {
  const flag = new BufferGeometry();
  const [half, long, cut] = [0.16, 0.44, 0.29];

  flag.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        [-half, 0, 0, -half, -long, 0, 0, -cut, 0],
        [-half, 0, 0, 0, -cut, 0, half, 0, 0],
        [half, 0, 0, 0, -cut, 0, half, -long, 0],
      ].flat(),
      3,
    ),
  );
  flag.setAttribute("reach", new Float32BufferAttribute([0, 1, 1, 0, 1, 0, 0, 1, 1], 1));
  flag.computeVertexNormals();

  return flag;
}

/** One line goes from the roof to a pole. */
function pointsOfLine(angle: number): Vector3[] {
  const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const middle = new Vector3(BANDSTAND.x, 0, BANDSTAND.z);

  return pointsOfRope({
    from: middle.clone().setY(ROOF_METERS).addScaledVector(outward, ROOF_REACH_METERS),
    to: middle.clone().setY(POLE_METERS).addScaledVector(outward, POLE_REACH_METERS),
    sagMeters: SAG_METERS,
    pieces: FLAGS_PER_LINE,
  });
}

function findPlaces(): PartyPlaces {
  const places: PartyPlaces = { poles: [], ropes: [], flags: [] };

  for (let index = 0; index < POLES; index += 1) {
    const angle = (index / POLES) * Math.PI * 2;
    const ropes = ropePieces(pointsOfLine(angle));
    const { x, z } = BANDSTAND;

    places.poles.push(
      new Matrix4().setPosition(
        x + Math.cos(angle) * POLE_REACH_METERS,
        0,
        z + Math.sin(angle) * POLE_REACH_METERS,
      ),
    );
    places.ropes.push(...ropes);
    places.flags.push(
      ...ropes.map((rope) => new Matrix4().makeRotationY(-angle).copyPosition(rope)),
    );
  }

  return places;
}

function createPaper(): MeshToonNodeMaterial {
  const reach = attribute<"float">("reach", "float");

  return createToonPaint({
    side: DoubleSide,
    positionNode: positionLocal.add(windPush(reach.mul(0.1), positionLocal)),
  });
}

/** Lines of flags from the roof of the bandstand to the poles around it. */
export function createPartyFlags(): Group {
  const party = new Group();
  const { poles, ropes, flags } = findPlaces();
  const pole = new CylinderGeometry(0.05, 0.075, POLE_METERS, 7).translate(0, POLE_METERS / 2, 0);
  const rope = createToonPaint({ color: OUTLINE_COLOR });

  party.add(
    createOutlines(pole, poles),
    createInstances({ geometry: pole, material: WOOD_PAINT }, poles),
    createInstances({ geometry: ROPE_PIECE, material: rope }, ropes),
    createInstances({ geometry: createFlag(), material: createPaper(), tones: COLORS }, flags),
  );

  return party;
}
