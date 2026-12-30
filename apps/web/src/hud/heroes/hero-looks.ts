import type { HeroKind } from "@nelcota/game";

import hunterIcon from "../../../assets/icons/hunter.svg";
import arrowRain from "../../../assets/icons/hunter/arrow-rain.webp";
import leapShot from "../../../assets/icons/hunter/leap-shot.webp";
import quickShots from "../../../assets/icons/hunter/quick-shots.webp";
import shot from "../../../assets/icons/hunter/shot.webp";
import sunShot from "../../../assets/icons/hunter/sun-shot.webp";
import swordswomanIcon from "../../../assets/icons/swordswoman.svg";
import dash from "../../../assets/icons/swordswoman/dash.webp";
import parry from "../../../assets/icons/swordswoman/parry.webp";
import skySword from "../../../assets/icons/swordswoman/sky-sword.webp";
import swing from "../../../assets/icons/swordswoman/swing.webp";
import whirlwind from "../../../assets/icons/swordswoman/whirlwind.webp";
import swordswomanPortrait from "../../../assets/portraits/heroine.webp";
import hunterPortrait from "../../../assets/portraits/hunter.webp";

/** The buttons that do something else with each hero. Everybody rolls in the same way. */
export type HeroMove = "swing" | "whirlwind" | "dash" | "parry" | "skySword";

interface MoveLook {
  readonly name: string;
  readonly icon: string;
}

interface HeroLook {
  readonly role: string;
  /** The picture of the class. */
  readonly icon: string;
  readonly portrait: string;
  readonly moves: Readonly<Record<HeroMove, MoveLook>>;
}

export const HERO_LOOKS: Readonly<Record<HeroKind, HeroLook>> = {
  swordswoman: {
    role: "Espadachim",
    icon: swordswomanIcon,
    portrait: swordswomanPortrait,
    moves: {
      swing: { name: "Atacar", icon: swing },
      whirlwind: { name: "Furacão", icon: whirlwind },
      dash: { name: "Investida", icon: dash },
      parry: { name: "Defesa", icon: parry },
      skySword: { name: "Espada do Céu", icon: skySword },
    },
  },
  hunter: {
    role: "Caçador",
    icon: hunterIcon,
    portrait: hunterPortrait,
    moves: {
      swing: { name: "Atirar", icon: shot },
      whirlwind: { name: "Chuva de Flechas", icon: arrowRain },
      dash: { name: "Salto", icon: leapShot },
      parry: { name: "Tiros Rápidos", icon: quickShots },
      skySword: { name: "Flecha do Sol", icon: sunShot },
    },
  },
};
