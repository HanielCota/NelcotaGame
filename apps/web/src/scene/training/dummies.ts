import {
  circle,
  DUMMY_STRIKE,
  type DummyKind,
  floorHeightAt,
  type GroundPoint,
  headingTo,
  PARRY,
  smoothstep,
} from "@nelcota/game";
import { type BufferGeometry, Group, MathUtils, Matrix4, type Object3D } from "three";

import { createInstances } from "../drawing/instances";
import { createHalo } from "../drawing/paint/halo";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { createDangerMark, type DangerMark } from "./danger-mark";
import { createBody, createLongArms, createPost, createShortArms } from "./dummy-shape";

/** A dummy of the match, at the moment of the picture. */
export interface ShownDummy extends GroundPoint {
  id: string;
  kind: DummyKind;
  /** Seconds since it noticed somebody. 0 while it waits. */
  strikeSeconds: number;
}

export interface Dummies {
  object: Group;
  show: (dummies: readonly ShownDummy[], seconds: number) => void;
  /** Swings away from where the blow comes. False when this is not the name of a dummy. */
  hit: (id: string, from: GroundPoint, damage: number) => boolean;
  /** Draws a light line around one dummy, or around nobody. */
  aimAt: (id: string | null) => void;
}

/** The post bends back and forth, and stops. */
const PULL = 170;
const BRAKE = 8;
const LONGEST_STEP = 1 / 120;
const PUSH_PER_DAMAGE = 0.13;
const STRONGEST_PUSH = 5.5;
const FARTHEST_BEND = 0.5;

/** The arms go back slowly, which warns, and then run twice around. */
const WIND_BACK = 0.95;
const TURN_SECONDS = 0.3;
const TURNS = Math.PI * 4;

const wood = createToonPaint({ vertexColors: true });

/** The size of a drawing never changes here, so all its parts can share one place. */
const HERE = [new Matrix4()];

function createPart(geometry: BufferGeometry): Group {
  const part = new Group();
  part.add(createOutlines(geometry, HERE), createInstances({ geometry, material: wood }, HERE));

  return part;
}

/** How far the arms went around at this moment of the strike, in radians. */
function armTurnAt(seconds: number): number {
  const { landsAt } = DUMMY_STRIKE;
  const back = smoothstep(seconds, 0, landsAt - TURN_SECONDS / 2) * WIND_BACK;
  const around = smoothstep(seconds, landsAt - TURN_SECONDS / 2, landsAt + TURN_SECONDS);

  return around * (TURNS + WIND_BACK) - back;
}

/** One dummy, which bends with the blows. */
class DummyDrawing {
  readonly object = new Group();
  readonly showHalo: (isShown: boolean) => void;
  private readonly body = new Group();
  private readonly arms: Group;
  private readonly mark: DangerMark | null;
  private readonly bend = { x: 0, z: 0 };
  private readonly speed = { x: 0, z: 0 };

  constructor({ kind, x, z }: ShownDummy) {
    const isStriker = kind === "striker";

    this.arms = createPart(isStriker ? createLongArms(DUMMY_STRIKE.reach) : createShortArms());
    this.mark = isStriker ? createDangerMark() : null;
    this.body.add(createPart(createBody(kind)), this.arms);
    this.object.add(createPart(createPost()), this.body);
    this.showHalo = createHalo(this.object);
    this.object.position.set(x, floorHeightAt({ x, z }), z);
  }

  hit(heading: number, damage: number): void {
    const push = Math.min(damage * PUSH_PER_DAMAGE + 1, STRONGEST_PUSH);

    this.speed.x += Math.sin(heading) * push;
    this.speed.z += Math.cos(heading) * push;
  }

  /** What lies on the ground around it, and does not bend. */
  get around(): Object3D[] {
    return this.mark === null ? [] : [this.mark.object];
  }

  show({ x, z, strikeSeconds }: ShownDummy, seconds: number): void {
    const { landsAt } = DUMMY_STRIKE;

    this.swing(seconds);
    this.body.rotation.set(this.bend.z, 0, -this.bend.x);
    this.arms.rotation.y = armTurnAt(strikeSeconds);

    if (this.mark !== null) {
      this.mark.object.visible = strikeSeconds > 0 && strikeSeconds < landsAt;
      this.mark.show(circle({ x, z }, DUMMY_STRIKE.reach), {
        fill: strikeSeconds / landsAt,
        isCalling: landsAt - strikeSeconds < PARRY.windowSeconds,
        flash: 0,
      });
    }
  }

  private swing(seconds: number): void {
    const steps = Math.ceil(seconds / LONGEST_STEP);

    for (let step = 0; step < steps; step += 1) {
      for (const side of ["x", "z"] as const) {
        this.speed[side] -= (this.bend[side] * PULL + this.speed[side] * BRAKE) * (seconds / steps);
        this.bend[side] += this.speed[side] * (seconds / steps);
        this.bend[side] = MathUtils.clamp(this.bend[side], -FARTHEST_BEND, FARTHEST_BEND);
      }
    }
  }
}

/** The straw people of the ranch, where everybody learns to fight. */
export function createDummies(): Dummies {
  const object = new Group();
  const drawings = new Map<string, DummyDrawing>();

  function drawingOf(dummy: ShownDummy): DummyDrawing {
    const known = drawings.get(dummy.id);

    if (known !== undefined) {
      return known;
    }

    const drawing = new DummyDrawing(dummy);

    drawings.set(dummy.id, drawing);
    object.add(drawing.object, ...drawing.around);

    return drawing;
  }

  return {
    object,
    show(dummies, seconds) {
      for (const dummy of dummies) {
        drawingOf(dummy).show(dummy, seconds);
      }
    },
    hit(id, from, damage) {
      const drawing = drawings.get(id);

      if (drawing === undefined) {
        return false;
      }

      drawing.hit(headingTo(from, drawing.object.position), damage);

      return true;
    },
    aimAt(aimed) {
      for (const [id, drawing] of drawings) {
        drawing.showHalo(id === aimed);
      }
    },
  };
}
