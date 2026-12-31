import type { HeroKind } from "./hero";

/** The clothes that somebody may buy. They change only how a hero looks. */
export const OUTFITS = [
  "saoJoao",
  "mandacaru",
  "asaBranca",
  "pitanga",
  "luarDoSertao",
  "reiDoCangaco",
  "carcara",
] as const;

export type OutfitName = (typeof OUTFITS)[number];

interface OutfitGood {
  /** Who it was made for. Nobody else fits in it. */
  readonly hero: HeroKind;
  readonly price: number;
}

export const OUTFIT_GOODS: Readonly<Record<OutfitName, OutfitGood>> = {
  saoJoao: { hero: "swordswoman", price: 900 },
  mandacaru: { hero: "swordswoman", price: 600 },
  asaBranca: { hero: "iceArcher", price: 900 },
  pitanga: { hero: "iceArcher", price: 600 },
  luarDoSertao: { hero: "gravityMage", price: 900 },
  reiDoCangaco: { hero: "gravityMage", price: 900 },
  carcara: { hero: "gravityMage", price: 600 },
};
