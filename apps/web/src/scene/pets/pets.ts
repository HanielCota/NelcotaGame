import { floorHeightAt, type GroundPoint, landAt, metersBetween } from "@nelcota/game";
import { Group } from "three";

import { createBird } from "./bird";
import { carryingBird, carryingCat, type TakenBody } from "./carry";
import { createCat } from "./cat";
import { CAT_LOOKS } from "./cat-looks";
import {
  birdAt,
  catAt,
  type CatName,
  CHASE_SPOTS,
  laughAt,
  leapAt,
  LOOP_SECONDS,
  type PetPlace,
} from "./chase";
import { createLaughter } from "./laughter";

const BIRD_SCALE = 1.15;
const CAT_SCALE = 1.3;

/** From farther than this no camera shows them. */
const SEEN_METERS = 34;

/** How far their own time may be from the one of the match. */
const LATE_SECONDS = 0.2;

/** He turns his face to the camera, so everybody sees him laughing. Less than 1, or he would never turn back. */
const TO_THE_CAMERA = 0.7;

export interface PetScene {
  /** Where the camera looks. */
  readonly eyes: GroundPoint;
  /** Null while nobody needs them, and then they play in the village. */
  readonly taken: TakenBody | null;
}

export interface Pets {
  readonly object: Group;
  /** Says where he is when a new laugh starts near the eyes: once in each round, and once for who fell. */
  show: (scene: PetScene, seconds: number) => GroundPoint | null;
}

function place(pet: Group, { x, z, height, heading }: PetPlace, scale: number): void {
  pet.visible = scale > 0.01;
  pet.position.set(x, floorHeightAt({ x, z }) + height, z);
  pet.rotation.order = "YXZ";
  pet.rotation.y = heading;
  pet.scale.setScalar(Math.max(scale, 0.01));
}

function faceCamera(heading: number): number {
  return Math.atan2(Math.sin(heading), Math.cos(heading) + TO_THE_CAMERA);
}

/** Where they play in the land of who looks. */
function findCircle(eyes: GroundPoint): GroundPoint {
  const { name, middle } = landAt(eyes);
  const spot = CHASE_SPOTS[name];

  return { x: middle.x + spot.x, z: middle.z + spot.z };
}

/** One of them in a picture. The effort is how loud the bird laughs, or how high a cat leaps. */
interface PetPose extends PetPlace {
  readonly size: number;
  readonly effort: number;
}

interface Troupe {
  readonly objects: readonly Group[];
  show: (bird: PetPose, poseOf: (cat: CatName) => PetPose, time: number) => void;
}

/** The only bird and the only two cats of the match. */
function createTroupe(): Troupe {
  const bird = createBird();
  const cats = (["black", "tuxedo"] as const).map((name) => ({
    name,
    cat: createCat(CAT_LOOKS[name]),
  }));

  return {
    objects: [bird.object, ...cats.map(({ cat }) => cat.object)],
    show(flight, poseOf, time) {
      bird.move(time, flight.effort);
      place(
        bird.object,
        { ...flight, heading: faceCamera(flight.heading) },
        flight.size * BIRD_SCALE,
      );

      cats.forEach(({ name, cat }, index) => {
        const pose = poseOf(name);

        cat.move(time + index * 0.13, pose.effort); // their steps do not match
        place(cat.object, pose, pose.size * CAT_SCALE);
      });
    },
  };
}

/** The news come only some times per second, and the pets move in every picture. */
function smooth(body: TakenBody, before: TakenBody | null, seconds: number): TakenBody {
  const now = before?.id === body.id ? before.seconds + seconds : body.seconds;

  return { ...body, seconds: Math.abs(now - body.seconds) < LATE_SECONDS ? now : body.seconds };
}

/**
 * Riquinho flies around in the village and laughs at the two cats, who leap after him and always miss.
 * When somebody falls they stop playing and take the body to the campfire. The match has only one of
 * each, so who carries is not playing at the same time.
 */
export function createPets(): Pets {
  const object = new Group();
  const troupe = createTroupe();
  const laughter = createLaughter();
  let time = 0;
  let laughedRound = 0;
  let carried: TakenBody | null = null;

  object.add(...troupe.objects, laughter.object);

  function carry(body: TakenBody): GroundPoint | null {
    const flight = carryingBird(body);
    const isNew = carried?.id !== body.id;

    carried = body;
    laughter.object.visible = false;
    troupe.show(
      { ...flight, effort: 0 },
      (cat) => ({ ...carryingCat(body, cat), effort: 0 }),
      time,
    );

    return isNew ? flight : null;
  }

  function play(middle: GroundPoint): GroundPoint | null {
    const laugh = laughAt(time);
    const pose = (spot: PetPlace, effort: number): PetPose => ({
      ...spot,
      x: middle.x + spot.x,
      z: middle.z + spot.z,
      size: 1,
      effort,
    });
    const flight = pose(birdAt(time), laugh);

    carried = null;
    laughter.object.visible = true;
    troupe.show(flight, (cat) => pose(catAt(time, cat), leapAt(time, cat)), time);
    laughter.show(time, middle);

    const round = Math.floor(time / LOOP_SECONDS) + 1;

    if (round === laughedRound || laugh < 0.5) {
      return null;
    }

    laughedRound = round;

    return flight;
  }

  return {
    object,
    show({ eyes, taken }, seconds) {
      const circle = findCircle(eyes);

      time += seconds;
      object.visible =
        (taken !== null || landAt(eyes).name !== "heart") &&
        metersBetween(eyes, taken ?? circle) <= SEEN_METERS;

      if (!object.visible) {
        carried = taken;

        return null;
      }

      return taken === null ? play(circle) : carry(smooth(taken, carried, seconds));
    },
  };
}
