import type { OutfitName } from "@nelcota/game";
import { type Texture, TextureLoader } from "three";

import asaBranca from "../../../assets/models/characters/outfits/asa-branca.webp";
import carcara from "../../../assets/models/characters/outfits/carcara.webp";
import luarDoSertao from "../../../assets/models/characters/outfits/luar-do-sertao.webp";
import mandacaru from "../../../assets/models/characters/outfits/mandacaru.webp";
import pitanga from "../../../assets/models/characters/outfits/pitanga.webp";
import reiDoCangaco from "../../../assets/models/characters/outfits/rei-do-cangaco.webp";
import saoJoao from "../../../assets/models/characters/outfits/sao-joao.webp";

const PICTURES: Readonly<Record<OutfitName, string>> = {
  saoJoao,
  mandacaru,
  asaBranca,
  pitanga,
  luarDoSertao,
  reiDoCangaco,
  carcara,
};

/** Everybody in the same clothes shares one picture. */
const loaded = new Map<OutfitName, Promise<Texture>>();

/** The picture goes over the same shape of the usual one, so it is read in the same way. */
async function loadLike(url: string, usual: Texture): Promise<Texture> {
  const picture = await new TextureLoader().loadAsync(url);

  picture.flipY = usual.flipY;
  picture.colorSpace = usual.colorSpace;
  picture.wrapS = usual.wrapS;
  picture.wrapT = usual.wrapT;
  picture.minFilter = usual.minFilter;
  picture.magFilter = usual.magFilter;
  picture.anisotropy = usual.anisotropy;

  return picture;
}

async function findPicture(outfit: OutfitName, usual: Texture): Promise<Texture> {
  const known = loaded.get(outfit) ?? loadLike(PICTURES[outfit], usual);

  loaded.set(outfit, known);

  try {
    return await known;
  } catch (error) {
    if (loaded.get(outfit) === known) {
      loaded.delete(outfit); // the next one tries again
    }

    throw error;
  }
}

/** What a body wears. The clothes that were bought are only loaded when somebody comes in them. */
export function createClothes(
  usual: Texture,
  paint: (picture: Texture) => void,
): (outfit: OutfitName | null) => void {
  let worn: OutfitName | null = null;

  return (outfit) => {
    if (outfit === worn) {
      return;
    }

    worn = outfit;

    if (outfit === null) {
      paint(usual);

      return;
    }

    findPicture(outfit, usual)
      .catch((error: unknown) => {
        console.error(error);

        // This figure may still be wearing the previous player's outfit.
        return usual;
      })
      .then((picture) => {
        if (worn === outfit) {
          paint(picture);
        }
      })
      .catch(console.error);
  };
}
