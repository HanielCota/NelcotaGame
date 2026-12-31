import { floorHeightAt, type Player, STEP_SECONDS, type StormMark } from "@nelcota/game";
import { Group, MathUtils, Matrix4, Mesh, PlaneGeometry } from "three";
import { mix, smoothstep, uv } from "three/tsl";

import { createShiningPaint, type DaggerModel } from "../../characters/weapons/dagger";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { createInstances } from "../../drawing/instances";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { createOutlines, THIN_OUTLINE } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { NamedPool } from "../../drawing/pool";
import { STORM } from "../storm-paint";
import { createStormSign } from "../storm-sign";

/** A dagger of somebody, or the sign that it left on an enemy. */
export interface ShownMark extends StormMark {
  /** Everybody has marks with the same numbers. */
  readonly name: string;
  /** The next jump goes to it. */
  readonly isPointed: boolean;
  /** Over the ground, in meters: the top of who carries it. */
  readonly top: number;
}

/** Bigger than in the hand, so it is seen from the sky. */
const DAGGER_SIZE = 1.7;
const FLYING_HEIGHT = 1.15;
const TRAIL = { long: 3.4, wide: 0.26 } as const;

/** In the ground, with the handle back to who threw it. */
const STUCK_LEAN = 0.6;
const STUCK_HEIGHT = 0.46;
const SIGN_OVER_DAGGER = 1.25;
const SIGN_OVER_HEAD = 0.55;
const BOB_METERS = 0.07;
const BLINKS_FROM_SECONDS = 4;

const CHANGE_PER_SECOND = 16;
const HERE = [new Matrix4()];

/** The names that the pool uses, with the marks of everybody together. */
export function marksOf(
  people: readonly { readonly id: string; readonly storm?: Player["storm"] }[],
  { me, pointed, topOf }: { me: string; pointed: number | null; topOf: (foe: string) => number },
): ShownMark[] {
  return people.flatMap(({ id: owner, storm }) =>
    (storm?.marks ?? []).map((mark) => ({
      ...mark,
      name: `${owner} ${mark.id}`,
      isPointed: owner === me && mark.id === pointed,
      top: mark.foe === null ? 0 : topOf(mark.foe),
    })),
  );
}

/** The light behind a dagger in the air. */
function createTrail(): Mesh {
  const place = uv();
  const inside = place.y.sub(place.x.sub(0.5).abs().mul(2));
  const trail = new Mesh(
    new PlaneGeometry(TRAIL.wide, TRAIL.long).translate(0, -TRAIL.long / 2, 0),
    createGlowPaint({
      colorNode: mix(paint(STORM.gold), paint(STORM.white), past(inside, 0.45)),
      opacityNode: past(inside, 0)
        .mul(smoothstep(0, 0.6, place.y))
        .mul(0.9),
    }),
  );

  trail.renderOrder = DRAW_ORDER.effect;
  trail.frustumCulled = false;

  return trail;
}

class MarkDrawing {
  readonly object = new Group();
  private readonly dagger = new Group();
  private readonly trail = createTrail();
  private readonly sign = createStormSign();
  private age = 0;
  private name = "";
  private size = 0;

  constructor({ geometry, map }: DaggerModel) {
    this.dagger.add(
      createOutlines(geometry, HERE, THIN_OUTLINE),
      createInstances({ geometry, material: createShiningPaint(map) }, HERE),
      this.trail,
    );
    this.dagger.scale.setScalar(DAGGER_SIZE);
    this.object.add(this.dagger, this.sign.object);
  }

  show(mark: ShownMark, seconds: number): void {
    if (mark.name !== this.name) {
      this.name = mark.name;
      this.size = 0;
    }

    const isFlying = mark.foe === null && mark.metersLeft > 0;

    this.age += seconds;
    this.dagger.visible = mark.foe === null;
    this.trail.visible = isFlying;
    this.placeDagger(mark, isFlying);
    this.showSign(mark, isFlying, seconds);
  }

  private placeDagger({ x, z, heading }: ShownMark, isFlying: boolean): void {
    const ground = floorHeightAt({ x, z });

    this.dagger.position.set(x, ground + (isFlying ? FLYING_HEIGHT : STUCK_HEIGHT), z);
    // The blade is up in the drawing: a quarter of a turn puts it ahead, and more puts it down.
    this.dagger.rotation.set(Math.PI / 2 + (isFlying ? 0 : Math.PI / 2 - STUCK_LEAN), heading, 0);
    this.dagger.rotation.order = "YXZ";
  }

  private showSign(mark: ShownMark, isFlying: boolean, seconds: number): void {
    const { x, z, foe, top, steps, isPointed } = mark;
    const secondsLeft = steps * STEP_SECONDS;
    const isBlinking = secondsLeft < BLINKS_FROM_SECONDS && (secondsLeft * 3) % 1 < 0.35;
    const damp = (from: number, to: number): number =>
      MathUtils.damp(from, to, CHANGE_PER_SECOND, seconds);

    this.size = damp(this.size, isFlying || isBlinking ? 0.45 : 1);
    this.sign.chosen.value = damp(this.sign.chosen.value, isPointed ? 1 : 0);
    this.sign.resize(this.size);

    const height = foe === null ? SIGN_OVER_DAGGER : top + SIGN_OVER_HEAD;
    const bob = Math.sin(this.age * 3 + mark.id) * BOB_METERS;

    this.sign.object.position.set(x, floorHeightAt({ x, z }) + height + bob, z);
  }
}

/** Five of him, and ten in the supreme form. */
const READY_MARKS = 10;

/** Every dagger in the air and in the ground, and the golden sign over who carries one. */
export function createStormMarks(
  parent: Group,
  dagger: DaggerModel,
): (marks: readonly ShownMark[], seconds: number) => void {
  const pool = new NamedPool(parent, () => new MarkDrawing(dagger), READY_MARKS);

  return (marks, seconds) => {
    pool.show(
      marks.map((mark) => ({ id: mark.name, mark })),
      (drawing, { mark }) => {
        drawing.show(mark, seconds);
      },
    );
  };
}
