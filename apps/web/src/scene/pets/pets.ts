import { floorHeightAt, type GroundPoint, metersBetween } from "@nelcota/game";
import { Group } from "three";

import { createBird } from "./bird";
import { createCat } from "./cat";
import { CAT_LOOKS } from "./cat-looks";
import { birdAt, catAt, CHASE_MIDDLE, laughAt, leapAt, LOOP_SECONDS, type PetPlace } from "./chase";
import { createLaughter } from "./laughter";

const BIRD_SCALE = 1.15;
const CAT_SCALE = 1.3;

/** From farther than this no camera shows them. */
const SEEN_METERS = 34;

/** He turns his face to the camera, so everybody sees him laughing. Less than 1, or he would never turn back. */
const TO_THE_CAMERA = 0.7;

export interface Pets {
  readonly object: Group;
  /** Says where he is when a new laugh starts near `eyes`, once in each round. */
  show: (eyes: GroundPoint, seconds: number) => GroundPoint | null;
}

function place(pet: Group, { x, z, height, heading }: PetPlace, scale: number): void {
  pet.position.set(x, floorHeightAt({ x, z }) + height, z);
  pet.rotation.order = "YXZ";
  pet.rotation.y = heading;
  pet.scale.setScalar(scale);
}

function faceCamera(heading: number): number {
  return Math.atan2(Math.sin(heading), Math.cos(heading) + TO_THE_CAMERA);
}

/** Riquinho flies around in the ranch and laughs at the two cats, who leap after him and always miss. */
export function createPets(): Pets {
  const object = new Group();
  const bird = createBird();
  const cats = (["black", "tuxedo"] as const).map((name) => ({
    name,
    cat: createCat(CAT_LOOKS[name]),
  }));
  const laughter = createLaughter();
  let time = 0;
  let laughedRound = 0;

  object.add(bird.object, ...cats.map(({ cat }) => cat.object), laughter.object);

  return {
    object,
    show(eyes, seconds) {
      time += seconds;
      object.visible = metersBetween(eyes, CHASE_MIDDLE) <= SEEN_METERS;

      if (!object.visible) {
        return null;
      }

      const laugh = laughAt(time);
      const birdPlace = birdAt(time);
      const face = faceCamera(birdPlace.heading);

      bird.move(time, laugh);
      place(bird.object, { ...birdPlace, heading: face }, BIRD_SCALE);

      cats.forEach(({ name, cat }, index) => {
        cat.move(time + index * 0.13, leapAt(time, name)); // their steps do not match
        place(cat.object, catAt(time, name), CAT_SCALE);
      });
      laughter.show(time, floorHeightAt(birdPlace));

      const round = Math.floor(time / LOOP_SECONDS) + 1;

      if (round === laughedRound || laugh < 0.5) {
        return null;
      }

      laughedRound = round;

      return birdPlace;
    },
  };
}
