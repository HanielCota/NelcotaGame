import type { HeroKind, OutfitName } from "@nelcota/game";

import asaBranca from "../../../assets/heroes/asa-branca.webp";
import mandacaru from "../../../assets/heroes/mandacaru.webp";
import pitanga from "../../../assets/heroes/pitanga.webp";
import saoJoao from "../../../assets/heroes/sao-joao.webp";
import { HERO_LOOKS } from "./hero-looks";

interface OutfitLook {
  readonly name: string;
  /** The whole body in these clothes, without a background. */
  readonly art: string;
  /** Behind it in the shop, far from the colors of the clothes. */
  readonly color: string;
}

export const OUTFIT_LOOKS: Readonly<Record<OutfitName, OutfitLook>> = {
  saoJoao: { name: "Noite de São João", art: saoJoao, color: "#e0a11b" },
  mandacaru: { name: "Flor de Mandacaru", art: mandacaru, color: "#b8477f" },
  asaBranca: { name: "Asa-branca", art: asaBranca, color: "#2f6fae" },
  pitanga: { name: "Pitanga", art: pitanga, color: "#4d7a35" },
};

/** The whole body of a hero, in what they wear. */
export function artOf(hero: HeroKind, outfit: OutfitName | null): string {
  return outfit === null ? HERO_LOOKS[hero].art : OUTFIT_LOOKS[outfit].art;
}
