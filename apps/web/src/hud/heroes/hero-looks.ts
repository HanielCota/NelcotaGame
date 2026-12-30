import type { HeroKind } from "@nelcota/game";

import iceArcherIcon from "../../../assets/icons/ice-archer.svg";
import frostLeap from "../../../assets/icons/ice-archer/frost-leap.webp";
import iceRain from "../../../assets/icons/ice-archer/ice-rain.webp";
import iceShot from "../../../assets/icons/ice-archer/shot.webp";
import volley from "../../../assets/icons/ice-archer/volley.webp";
import winterArrow from "../../../assets/icons/ice-archer/winter-arrow.webp";
import swordswomanIcon from "../../../assets/icons/swordswoman.svg";
import dash from "../../../assets/icons/swordswoman/dash.webp";
import parry from "../../../assets/icons/swordswoman/parry.webp";
import skySword from "../../../assets/icons/swordswoman/sky-sword.webp";
import swing from "../../../assets/icons/swordswoman/swing.webp";
import whirlwind from "../../../assets/icons/swordswoman/whirlwind.webp";
import swordswomanPortrait from "../../../assets/portraits/heroine.webp";
import iceArcherPortrait from "../../../assets/portraits/ice-archer.webp";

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
  iceArcher: {
    role: "Arqueira",
    icon: iceArcherIcon,
    portrait: iceArcherPortrait,
    moves: {
      swing: { name: "Atirar", icon: iceShot },
      whirlwind: { name: "Nevasca", icon: iceRain },
      dash: { name: "Rajada", icon: volley },
      parry: { name: "Salto Glacial", icon: frostLeap },
      skySword: { name: "Flecha Polar", icon: winterArrow },
    },
  },
};
