import { type GroundPoint, landAt, metersBetween, PLACES } from "@nelcota/game";
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from "three";

/** From who walks to the camera: high and a little to the south. */
export const TO_CAMERA = new Vector3(0, 0.79, 0.613).normalize();

/** The camera never turns, so this turn makes a flat drawing look straight at it, always. */
export const FACING_CAMERA = new Quaternion().setFromAxisAngle(
  new Vector3(1, 0, 0),
  -Math.atan2(TO_CAMERA.y, TO_CAMERA.z),
);
const VIEW_DEGREES = 33;
const EYE_HEIGHT_METERS = 0.95;
const FAR_METERS = 110;

const METERS_AWAY = 13;
const METERS_AWAY_IN_CIRCLE = 21; // the last fight needs more room
const EXTRA_METERS_UPRIGHT = 4;

/**
 * Inside the last tree the camera is farther, lower and looks to the north of who plays, because the
 * giant behind that edge is as tall as a house.
 */
const HEART = {
  metersAway: 35,
  toCamera: new Vector3(0, 0.6, 0.8),
  lead: 9.5,
  /** On a phone held upright, his face would be under the health and the map. */
  upright: { metersAway: 46, lead: 13 },
  /** In meters from the middle of the floor. The camera never looks past it. */
  farthestNorth: 11.5,
} as const;
const LEAD_PER_SECOND = 3;

/** A window this narrow, compared with its height, is a phone held upright. */
const UPRIGHT_ASPECT = 0.8;

const CLOSEST_ZOOM = 0.75;
const FARTHEST_ZOOM = 1.6;
const ZOOM_PER_STEP = 1.1;

const FOLLOW_PER_SECOND = 7;

/** Nobody walks this far between two pictures. */
const TRIP_METERS = 3;

/** A blow shakes the camera, always softly at its end. */
const SHAKE_METERS = 0.17;
const SHAKE_FADE_PER_SECOND = 2.6;
const SHAKE_SPEEDS = [47, 61] as const; // different, so it never draws a line

/** Follows somebody over the ground, always from the same side. It never turns, only moves away. */
export class GameCamera {
  readonly lens = new PerspectiveCamera(VIEW_DEGREES, 1, 1, FAR_METERS);
  /** Its size in pixels. Asking the page for it after a change in the styles is slow. */
  readonly picture = { width: 1, height: 1 };
  /** For who asks the system for less movement. */
  isStill = false;
  /** From 0 to 1, how far it goes towards its farthest zoom for a moment, to show something tall. */
  widening = 0;
  private readonly target = new Vector3(PLACES.ranch.x, EYE_HEIGHT_METERS, PLACES.ranch.z);
  private readonly shown = this.target.clone();
  /** Reused, because the mouse aims on every frame. */
  private readonly way = new Vector3();
  /** Meters to the north of who is followed, for something there that matters as much as they do. */
  private lead = 0;
  /** What the lens looks at. */
  private readonly focus = this.target.clone();
  private zoomed = 1;
  private away = METERS_AWAY;
  private trembling = 0;
  private seconds = 0;

  /** Meters from the camera to what it looks at. */
  get distance(): number {
    return this.away;
  }

  /** Draws for a box of the page with this size, which is never 0. */
  fitTo(width: number, height: number): void {
    this.picture.width = width;
    this.picture.height = height;
    this.lens.aspect = width / height;
    this.lens.updateProjectionMatrix();
  }

  /** Goes after a point little by little. */
  follow({ x, z }: GroundPoint): void {
    this.target.setX(x).setZ(z);
  }

  /** Follows somebody, and jumps with who went to another place of the map in a moment. */
  goWith(place: GroundPoint): void {
    const meters = metersBetween(this.target, place);

    if (meters > TRIP_METERS) {
      this.jumpTo(place);

      return;
    }

    this.follow(place);
  }

  /** Goes to a place at once, without crossing the map. */
  jumpTo(place: GroundPoint): void {
    this.follow(place);
    this.shown.copy(this.target);
    this.away = this.wantedDistance();
    this.lead = this.wantedLead();
  }

  /** Trembles for a moment, from 0, nothing, to 1, a mountain that falls. */
  shake(strength: number): void {
    this.trembling = Math.min(Math.max(this.trembling, strength), 1);
  }

  /** The point of the ground under a point of the window, both from -1 to 1. */
  groundAt(right: number, up: number, height: number): GroundPoint | null {
    const way = this.way.set(right, up, 0.5).unproject(this.lens).sub(this.lens.position);

    if (way.y >= 0) {
      return null; // it looks at the sky
    }

    const meters = (height - this.lens.position.y) / way.y;

    return {
      x: this.lens.position.x + way.x * meters,
      z: this.lens.position.z + way.z * meters,
    };
  }

  /** Each step moves the camera a little away, and a negative one brings it closer. */
  zoom(steps: number): void {
    this.zoomed = MathUtils.clamp(
      this.zoomed * ZOOM_PER_STEP ** steps,
      CLOSEST_ZOOM,
      FARTHEST_ZOOM,
    );
  }

  update(seconds: number): Vector3 {
    this.shown.x = MathUtils.damp(this.shown.x, this.target.x, FOLLOW_PER_SECOND, seconds);
    this.shown.z = MathUtils.damp(this.shown.z, this.target.z, FOLLOW_PER_SECOND, seconds);
    this.away = MathUtils.damp(this.away, this.wantedDistance(), FOLLOW_PER_SECOND, seconds);
    this.lead = MathUtils.damp(this.lead, this.wantedLead(), LEAD_PER_SECOND, seconds);
    this.focus.copy(this.shown).setZ(this.shown.z - this.lead);
    this.lens.position
      .copy(landAt(this.target).name === "heart" ? HEART.toCamera : TO_CAMERA)
      .multiplyScalar(this.away)
      .add(this.focus);
    this.lens.lookAt(this.focus);
    this.tremble(seconds);

    return this.focus;
  }

  private tremble(seconds: number): void {
    this.seconds += seconds;
    this.trembling = Math.max(this.trembling - SHAKE_FADE_PER_SECOND * seconds, 0);

    if (this.trembling === 0 || this.isStill) {
      return;
    }

    const meters = SHAKE_METERS * this.trembling ** 2 * (this.away / METERS_AWAY);
    const [across, along] = SHAKE_SPEEDS;

    this.lens.translateX(Math.sin(this.seconds * across) * meters);
    this.lens.translateY(Math.sin(this.seconds * along) * meters);
  }

  private get isUpright(): boolean {
    return this.lens.aspect < UPRIGHT_ASPECT;
  }

  private wantedLead(): number {
    const { name, middle } = landAt(this.target);

    if (name !== "heart") {
      return 0;
    }

    const { lead } = this.isUpright ? HEART.upright : HEART;

    return MathUtils.clamp(this.target.z - middle.z + HEART.farthestNorth, 0, lead);
  }

  private wantedDistance(): number {
    const { arena, name } = landAt(this.target);

    if (name === "heart") {
      return (this.isUpright ? HEART.upright : HEART).metersAway * this.zoomed;
    }

    const extra = this.isUpright ? EXTRA_METERS_UPRIGHT : 0;
    const fromCircle = metersBetween(arena, this.target);
    const inCircle = 1 - MathUtils.smoothstep(fromCircle, 8, 16);

    const zoom = MathUtils.lerp(this.zoomed, FARTHEST_ZOOM, this.widening);

    return (MathUtils.lerp(METERS_AWAY, METERS_AWAY_IN_CIRCLE, inCircle) + extra) * zoom;
  }
}
