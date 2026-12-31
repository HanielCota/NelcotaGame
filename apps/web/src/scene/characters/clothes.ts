import type { OutfitName } from "@nelcota/game";
import { type Remote, wrap } from "comlink";
import pMemoize from "p-memoize";
import {
  CompressedTexture,
  RGBA_BPTC_Format,
  RGBA_ETC2_EAC_Format,
  RGBA_S3TC_DXT5_Format,
  type Texture,
  TextureLoader,
} from "three";
import { type WebGPURenderer } from "three/webgpu";

import asaBranca from "../../../assets/models/characters/outfits/asa-branca.webp";
import carcara from "../../../assets/models/characters/outfits/carcara.webp";
import asaBrancaGpu from "../../../assets/models/characters/outfits/gpu/asa-branca.ktx2";
import carcaraGpu from "../../../assets/models/characters/outfits/gpu/carcara.ktx2";
import luarDoSertaoGpu from "../../../assets/models/characters/outfits/gpu/luar-do-sertao.ktx2";
import mandacaruGpu from "../../../assets/models/characters/outfits/gpu/mandacaru.ktx2";
import pitangaGpu from "../../../assets/models/characters/outfits/gpu/pitanga.ktx2";
import reiDoCangacoGpu from "../../../assets/models/characters/outfits/gpu/rei-do-cangaco.ktx2";
import saoJoaoGpu from "../../../assets/models/characters/outfits/gpu/sao-joao.ktx2";
import luarDoSertao from "../../../assets/models/characters/outfits/luar-do-sertao.webp";
import mandacaru from "../../../assets/models/characters/outfits/mandacaru.webp";
import pitanga from "../../../assets/models/characters/outfits/pitanga.webp";
import reiDoCangaco from "../../../assets/models/characters/outfits/rei-do-cangaco.webp";
import saoJoao from "../../../assets/models/characters/outfits/sao-joao.webp";
import { loadExtra } from "../files";
import type { Transcode } from "./transcode";

function compression(renderer: WebGPURenderer) {
  if (renderer.hasFeature("texture-compression-bc")) {
    return { target: "bc", format: RGBA_BPTC_Format } as const;
  }

  if (renderer.hasFeature("texture-compression-s3tc")) {
    return { target: "s3tc", format: RGBA_S3TC_DXT5_Format } as const;
  }

  if (renderer.hasFeature("texture-compression-etc2")) {
    return { target: "etc", format: RGBA_ETC2_EAC_Format } as const;
  }

  return null;
}

let encoding: ReturnType<typeof compression> = null;
let convert: Remote<Transcode> | undefined;
let worker: Worker | undefined;

export function prepareClothes(renderer: WebGPURenderer): void {
  if (process.env.NODE_ENV === "production") {
    encoding = compression(renderer);
  }
}

export function releaseClothes(): void {
  worker?.terminate();
  worker = undefined;
  convert = undefined;
  encoding = null;
  findPicture = pMemoize(loadLike);
}

async function readTexture(outfit: OutfitName, { target, format }: NonNullable<typeof encoding>) {
  worker ??= new Worker("/transcode.js", { type: "module" });
  convert ??= wrap<Transcode>(worker);
  const levels = await convert(new URL(COMPRESSED[outfit], location.href).href, target);
  const base = levels[0];
  if (base === undefined) {
    throw new Error("Missing outfit image");
  }

  const texture = new CompressedTexture(levels, base.width, base.height, format);
  texture.needsUpdate = true;

  return texture;
}

const COMPRESSED: Readonly<Record<OutfitName, string>> = {
  saoJoao: saoJoaoGpu,
  mandacaru: mandacaruGpu,
  asaBranca: asaBrancaGpu,
  pitanga: pitangaGpu,
  luarDoSertao: luarDoSertaoGpu,
  reiDoCangaco: reiDoCangacoGpu,
  carcara: carcaraGpu,
};

const PICTURES: Readonly<Record<OutfitName, string>> = {
  saoJoao,
  mandacaru,
  asaBranca,
  pitanga,
  luarDoSertao,
  reiDoCangaco,
  carcara,
};

async function loadPicture(outfit: OutfitName): Promise<Texture> {
  if (encoding !== null) {
    const selected = encoding;
    try {
      return await loadExtra(() => readTexture(outfit, selected), AbortSignal.timeout(15000));
    } catch (error) {
      console.warn("The compressed outfit is unavailable", error);
    }
  }

  return await new TextureLoader().loadAsync(PICTURES[outfit]);
}

/** The picture goes over the same shape of the usual one, so it is read in the same way. */
async function loadLike(outfit: OutfitName, usual: Texture): Promise<Texture> {
  const picture = await loadPicture(outfit);

  picture.flipY = usual.flipY;
  picture.colorSpace = usual.colorSpace;
  picture.wrapS = usual.wrapS;
  picture.wrapT = usual.wrapT;
  picture.minFilter = usual.minFilter;
  picture.magFilter = usual.magFilter;
  picture.anisotropy = usual.anisotropy;

  return picture;
}

/** Each outfit belongs to one hero, so the outfit alone identifies the texture. */
let findPicture = pMemoize(loadLike);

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
