import type { HeroKind } from "@nelcota/game";
import { type AnimationClip, Group, type Object3D } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import bonfireMageUrl from "../../../assets/models/characters/bonfire-mage.glb";
import eclipseMageUrl from "../../../assets/models/characters/eclipse-mage.glb";
import gravityMageUrl from "../../../assets/models/characters/gravity-mage.glb";
import heroineUrl from "../../../assets/models/characters/heroine.glb";
import iceArcherUrl from "../../../assets/models/characters/ice-archer.glb";
import leafSwordsmanUrl from "../../../assets/models/characters/leaf-swordsman.glb";
import stormRunnerUrl from "../../../assets/models/characters/storm-runner.glb";
import vampireMaidUrl from "../../../assets/models/characters/vampire-maid.glb";
import iceBowUrl from "../../../assets/models/characters/weapons/ice-bow.glb";
import { createModelLoader } from "../drawing/model";
import { BatWings } from "./bat-wings";
import { type Character, createCharacter, type Weapons } from "./character";
import { holdBatAxe, loadBatAxe } from "./weapons/bat-axe";
import { holdBonfireStaff, loadBonfireStaff } from "./weapons/bonfire-staff";
import { type HoldBow, loadBow } from "./weapons/bow";
import { holdDagger, loadDagger } from "./weapons/dagger";
import { holdKatana, loadKatana } from "./weapons/katana";
import { holdScepter, loadScepter } from "./weapons/scepter";
import { type Hand, type HeldBlade, loadSword } from "./weapons/sword";
import { holdWand, loadWand } from "./weapons/wand";

/** Marks inside the model, in the palms, where the swords go. */
const GRIPS: Record<Hand, string> = { left: "leftGrip", right: "rightGrip" };

/** Makes the body of one hero. The ones of the same hero share everything but the bones. */
export type CreateCharacter = (hero: HeroKind) => Character;

interface BodyModel {
  scene: Object3D;
  animations: AnimationClip[];
}

async function loadBody(url: string): Promise<BodyModel> {
  const { scene, animations } = await createModelLoader().loadAsync(url);

  return { scene, animations };
}

function putSword(body: Object3D, { object, hand }: HeldBlade): void {
  const grip = body.getObjectByName(GRIPS[hand]);

  if (grip === undefined) {
    throw new Error(`The model ${heroineUrl} has no "${GRIPS[hand]}" mark.`);
  }

  grip.add(object);
}

function holdSwords(body: Object3D, createSword: (hand: Hand) => HeldBlade): Weapons {
  const blades = [createSword("left"), createSword("right")];

  for (const sword of blades) {
    putSword(body, sword);
  }

  return { blades };
}

function holdOnlyBow(body: Object3D, holdBow: HoldBow): Weapons {
  const { show } = holdBow(body);

  return { blades: [], show };
}

/** The axe goes in the hand, and the wings are already in the body. */
function armMaid(body: Object3D, axe: Group): Weapons {
  const { blades, show } = holdBatAxe(body, axe);
  const wings = new BatWings(body);

  return {
    blades,
    show(pose, seconds) {
      show?.(pose, seconds);
      wings.update(pose, seconds);
    },
  };
}

type Arm = (body: Object3D, animations: readonly AnimationClip[]) => Weapons;

async function loadBodies(): Promise<Record<HeroKind, BodyModel>> {
  const [
    swordswoman,
    iceArcher,
    vampireMaid,
    eclipseMage,
    bonfireMage,
    gravityMage,
    leafSwordsman,
    stormRunner,
  ] = await Promise.all([
    loadBody(heroineUrl),
    loadBody(iceArcherUrl),
    loadBody(vampireMaidUrl),
    loadBody(eclipseMageUrl),
    loadBody(bonfireMageUrl),
    loadBody(gravityMageUrl),
    loadBody(leafSwordsmanUrl),
    loadBody(stormRunnerUrl),
  ]);

  return {
    swordswoman,
    iceArcher,
    vampireMaid,
    eclipseMage,
    bonfireMage,
    gravityMage,
    leafSwordsman,
    stormRunner,
  };
}

/** How each hero holds what they fight with. */
async function loadArms(): Promise<Record<HeroKind, Arm>> {
  const [
    createSword,
    holdBow,
    createAxe,
    createScepter,
    createStaff,
    createWand,
    createKatana,
    dagger,
  ] = await Promise.all([
    loadSword(),
    loadBow(iceBowUrl),
    loadBatAxe(),
    loadScepter(),
    loadBonfireStaff(),
    loadWand(),
    loadKatana(),
    loadDagger(),
  ]);

  return {
    swordswoman: (body) => holdSwords(body, createSword),
    iceArcher: (body) => holdOnlyBow(body, holdBow),
    vampireMaid: (body) => armMaid(body, createAxe()),
    eclipseMage: (body) => holdScepter(body, createScepter()),
    bonfireMage: (body) => holdBonfireStaff(body, createStaff()),
    gravityMage: (body) => holdWand(body, createWand()),
    leafSwordsman: (body) => holdKatana(body, createKatana()),
    stormRunner: (body, animations) => holdDagger(body, dagger, animations),
  };
}

/** Loads everybody that people may play with. */
export async function loadCast(): Promise<CreateCharacter> {
  const [models, arms] = await Promise.all([loadBodies(), loadArms()]);

  return (hero) => {
    const { scene, animations } = models[hero];
    const object = new Group().add(clone(scene));

    return createCharacter({ hero, object, animations, weapons: arms[hero](object, animations) });
  };
}
