import { type Land, type LandmarkKind, landmarksOf } from "@nelcota/game";
import { Group } from "three";

import archUrl from "../../../assets/models/buildings/arch.glb";
import bandstandUrl from "../../../assets/models/buildings/bandstand.glb";
import bridgeUrl from "../../../assets/models/buildings/bridge.glb";
import houseUrl from "../../../assets/models/buildings/house.glb";
import millUrl from "../../../assets/models/buildings/mill.glb";
import stallUrl from "../../../assets/models/buildings/stall.glb";
import basketUrl from "../../../assets/models/props/basket.glb";
import benchUrl from "../../../assets/models/props/bench.glb";
import campfireUrl from "../../../assets/models/props/campfire.glb";
import canoeUrl from "../../../assets/models/props/canoe.glb";
import cartUrl from "../../../assets/models/props/cart.glb";
import lanternUrl from "../../../assets/models/props/lantern.glb";
import signpostUrl from "../../../assets/models/props/signpost.glb";
import blocksUrl from "../../../assets/models/stones/blocks.glb";
import hoistUrl from "../../../assets/models/stones/hoist.glb";
import ledgeUrl from "../../../assets/models/stones/ledge.glb";
import menhirBrokenUrl from "../../../assets/models/stones/menhir-broken.glb";
import menhirUrl from "../../../assets/models/stones/menhir.glb";
import pickaxeUrl from "../../../assets/models/stones/pickaxe.glb";
import rocksUrl from "../../../assets/models/stones/rocks.glb";
import logUrl from "../../../assets/models/trees/log.glb";
import stumpUrl from "../../../assets/models/trees/stump.glb";
import { createRunePaint } from "../stones/rune-paint";
import { createMill } from "./mill";
import { createProp, type ModelPaint } from "./prop";

interface FurnitureModel {
  readonly url: string;
  readonly createPaint?: ModelPaint;
  /** For a model that is more than one still shape. */
  readonly create?: typeof createProp;
}

const MODELS: Record<LandmarkKind, FurnitureModel> = {
  house: { url: houseUrl },
  bandstand: { url: bandstandUrl },
  mill: { url: millUrl, create: createMill },
  bridge: { url: bridgeUrl },
  arch: { url: archUrl },
  log: { url: logUrl },
  menhir: { url: menhirUrl, createPaint: createRunePaint },
  menhirBroken: {
    url: menhirBrokenUrl,
    createPaint: createRunePaint,
  },
  ledge: { url: ledgeUrl },
  blocks: { url: blocksUrl },
  pickaxe: { url: pickaxeUrl },
  hoist: { url: hoistUrl },
  signpost: { url: signpostUrl },
  campfire: { url: campfireUrl },
  stall: { url: stallUrl },
  cart: { url: cartUrl },
  canoe: { url: canoeUrl },
  bench: { url: benchUrl },
  lantern: { url: lanternUrl },
  basket: { url: basketUrl },
  stump: { url: stumpUrl },
  rocks: { url: rocksUrl },
};

const KINDS = Object.keys(MODELS).filter((kind): kind is LandmarkKind => kind in MODELS);

/** The buildings and the stones of a land, and what people left around them. */
export async function createFurniture(land: Land): Promise<Group> {
  const furniture = new Group();
  const props = KINDS.flatMap((kind) => {
    const places = [...landmarksOf(land, kind)];
    const { url, createPaint, create = createProp } = MODELS[kind];

    // Nobody downloads what this land does not have.
    return places.length === 0 ? [] : [create(url, places, createPaint)];
  });

  furniture.add(...(await Promise.all(props)));

  return furniture;
}
