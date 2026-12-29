import { type LandmarkKind, LANDMARKS, type Placement } from "@nelcota/game";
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
import { createProp, type ModelPaint } from "./prop";

interface FurnitureModel {
  url: string;
  places: Placement[];
  createPaint?: ModelPaint;
}

const MODELS: Record<LandmarkKind, FurnitureModel> = {
  house: { url: houseUrl, places: LANDMARKS.house.places },
  bandstand: { url: bandstandUrl, places: LANDMARKS.bandstand.places },
  mill: { url: millUrl, places: LANDMARKS.mill.places },
  bridge: { url: bridgeUrl, places: LANDMARKS.bridge.places },
  arch: { url: archUrl, places: LANDMARKS.arch.places },
  log: { url: logUrl, places: LANDMARKS.log.places },
  menhir: { url: menhirUrl, places: LANDMARKS.menhir.places, createPaint: createRunePaint },
  menhirBroken: {
    url: menhirBrokenUrl,
    places: LANDMARKS.menhirBroken.places,
    createPaint: createRunePaint,
  },
  ledge: { url: ledgeUrl, places: LANDMARKS.ledge.places },
  blocks: { url: blocksUrl, places: LANDMARKS.blocks.places },
  pickaxe: { url: pickaxeUrl, places: LANDMARKS.pickaxe.places },
  hoist: { url: hoistUrl, places: LANDMARKS.hoist.places },
  signpost: { url: signpostUrl, places: LANDMARKS.signpost.places },
  campfire: { url: campfireUrl, places: LANDMARKS.campfire.places },
  stall: { url: stallUrl, places: LANDMARKS.stall.places },
  cart: { url: cartUrl, places: LANDMARKS.cart.places },
  canoe: { url: canoeUrl, places: LANDMARKS.canoe.places },
  bench: { url: benchUrl, places: LANDMARKS.bench.places },
  lantern: { url: lanternUrl, places: LANDMARKS.lantern.places },
  basket: { url: basketUrl, places: LANDMARKS.basket.places },
  stump: { url: stumpUrl, places: LANDMARKS.stump.places },
  rocks: { url: rocksUrl, places: LANDMARKS.rocks.places },
};

/** The buildings, the stones, and what people left around them. */
export async function createFurniture(): Promise<Group> {
  const furniture = new Group();
  const props = Object.values(MODELS).map(({ url, places, createPaint }) =>
    createProp(url, places, createPaint),
  );

  furniture.add(...(await Promise.all(props)));

  return furniture;
}
