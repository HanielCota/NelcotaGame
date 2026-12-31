import type { HeroKind, OutfitName } from "@nelcota/game";

import asaBranca from "../../../assets/heroes/outfits/asa-branca.webp";
import carcara from "../../../assets/heroes/outfits/carcara.webp";
import luarDoSertao from "../../../assets/heroes/outfits/luar-do-sertao.webp";
import mandacaru from "../../../assets/heroes/outfits/mandacaru.webp";
import pitanga from "../../../assets/heroes/outfits/pitanga.webp";
import reiDoCangaco from "../../../assets/heroes/outfits/rei-do-cangaco.webp";
import saoJoao from "../../../assets/heroes/outfits/sao-joao.webp";
import { HERO_LOOKS } from "./hero-looks";

interface OutfitLook {
  readonly name: string;
  /** The whole body in these clothes, without a background. */
  readonly art: string;
  /** How rare it is, which is the light behind it in the shop. */
  readonly color: string;
}

export const OUTFIT_LOOKS: Readonly<Record<OutfitName, OutfitLook>> = {
  saoJoao: { name: "Noite de São João", art: saoJoao, color: "var(--legendary)" },
  mandacaru: { name: "Flor de Mandacaru", art: mandacaru, color: "var(--epic)" },
  asaBranca: { name: "Asa-branca", art: asaBranca, color: "var(--legendary)" },
  pitanga: { name: "Pitanga", art: pitanga, color: "var(--epic)" },
  luarDoSertao: { name: "Luar do Sertão", art: luarDoSertao, color: "var(--legendary)" },
  reiDoCangaco: { name: "Rei do Cangaço", art: reiDoCangaco, color: "var(--legendary)" },
  carcara: { name: "Carcará", art: carcara, color: "var(--epic)" },
};

/** The whole body of a hero, in what they wear. */
export function artOf(hero: HeroKind, outfit: OutfitName | null): string {
  return outfit === null ? HERO_LOOKS[hero].art : OUTFIT_LOOKS[outfit].art;
}
