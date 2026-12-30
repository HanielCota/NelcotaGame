import type { HeroKind } from "@nelcota/game";
import { type AnimationClip, Group, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import bowUrl from "../../../assets/models/characters/bow.glb";
import heroineUrl from "../../../assets/models/characters/heroine.glb";
import hunterUrl from "../../../assets/models/characters/hunter.glb";
import iceArcherUrl from "../../../assets/models/characters/ice-archer.glb";
import iceBowUrl from "../../../assets/models/characters/ice-bow.glb";
import { type Character, createCharacter, type Weapons } from "./character";
import { type HoldBow, loadBow } from "./weapons/bow";
import { type Hand, type HeldSword, loadSword } from "./weapons/sword";

/** Marks inside the model, in the palms, where the swords go. */
const GRIPS: Record<Hand, string> = { left: "leftGrip", right: "rightGrip" };

/** Makes the body of one hero. The ones of the same hero share everything but the bones. */
export type CreateCharacter = (hero: HeroKind) => Character;

interface BodyModel {
  scene: Object3D;
  animations: AnimationClip[];
}

async function loadBody(url: string): Promise<BodyModel> {
  const { scene, animations } = await new GLTFLoader().loadAsync(url);

  return { scene, animations };
}

function putSword(body: Object3D, { object, hand }: HeldSword): void {
  const grip = body.getObjectByName(GRIPS[hand]);

  if (grip === undefined) {
    throw new Error(`The model ${heroineUrl} has no "${GRIPS[hand]}" mark.`);
  }

  grip.add(object);
}

function holdSwords(body: Object3D, createSword: (hand: Hand) => HeldSword): Weapons {
  const swords = [createSword("left"), createSword("right")];

  for (const sword of swords) {
    putSword(body, sword);
  }

  return { swords };
}

function holdOnlyBow(body: Object3D, holdBow: HoldBow): Weapons {
  const { show } = holdBow(body);

  return { swords: [], show };
}

/** Loads everybody that people may play with. */
export async function loadCast(): Promise<CreateCharacter> {
  const [heroine, hunter, iceArcher, createSword, holdBow, holdIceBow] = await Promise.all([
    loadBody(heroineUrl),
    loadBody(hunterUrl),
    loadBody(iceArcherUrl),
    loadSword(),
    loadBow(bowUrl, "wood"),
    loadBow(iceBowUrl, "ice"),
  ]);
  const models: Record<HeroKind, BodyModel> = { swordswoman: heroine, hunter, iceArcher };
  const arms: Record<HeroKind, (body: Object3D) => Weapons> = {
    swordswoman: (body) => holdSwords(body, createSword),
    hunter: (body) => holdOnlyBow(body, holdBow),
    iceArcher: (body) => holdOnlyBow(body, holdIceBow),
  };

  return (hero) => {
    const { scene, animations } = models[hero];
    const object = new Group().add(clone(scene));

    return createCharacter({ hero, object, animations, weapons: arms[hero](object) });
  };
}
