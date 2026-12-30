import type { HeroKind } from "@nelcota/game";

import iceArcherArt from "../../../assets/heroes/ice-archer.webp";
import swordswomanArt from "../../../assets/heroes/swordswoman.webp";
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
  readonly about: string;
  readonly icon: string;
  /** What its damage is about. */
  readonly blow: string;
}

interface HeroLook {
  readonly role: string;
  /** The picture of the class. */
  readonly icon: string;
  readonly portrait: string;
  /** The whole body, without a background. */
  readonly art: string;
  /** Behind the hero, dark enough for light words. */
  readonly color: string;
  /** How it is to play with this one. */
  readonly about: string;
  readonly moves: Readonly<Record<HeroMove, MoveLook>>;
}

export const HERO_LOOKS: Readonly<Record<HeroKind, HeroLook>> = {
  swordswoman: {
    role: "Espadachim",
    icon: swordswomanIcon,
    portrait: swordswomanPortrait,
    art: swordswomanArt,
    color: "#c5406b",
    about:
      "Luta de perto, com duas espadas. Atravessa a fila, gira no meio dela e devolve o golpe de quem chega.",
    moves: {
      swing: {
        name: "Atacar",
        about: "Três cortes seguidos. Segure para não parar.",
        icon: swing,
        blow: "Dano do último corte",
      },
      whirlwind: {
        name: "Furacão",
        about: "Gira com as duas espadas e corta quem está em volta.",
        icon: whirlwind,
        blow: "Dano por giro",
      },
      dash: {
        name: "Investida",
        about: "Avança em linha reta e corta tudo no caminho.",
        icon: dash,
        blow: "Dano",
      },
      parry: {
        name: "Defesa",
        about: "Na hora certa, para o golpe do inimigo e responde com outro.",
        icon: parry,
        blow: "Dano da resposta",
      },
      skySword: {
        name: "Espada do Céu",
        about: "Uma espada enorme cai do céu. Cada golpe que acerta enche o botão.",
        icon: skySword,
        blow: "Dano no centro",
      },
    },
  },
  iceArcher: {
    role: "Arqueira",
    icon: iceArcherIcon,
    portrait: iceArcherPortrait,
    art: iceArcherArt,
    color: "#5b46ab",
    about: "Luta de longe. O gelo dela deixa os inimigos lentos e prende todo mundo no lugar.",
    moves: {
      swing: {
        name: "Atirar",
        about: "Três flechas de gelo, que deixam lento quem elas acertam.",
        icon: iceShot,
        blow: "Dano da última flecha",
      },
      whirlwind: {
        name: "Nevasca",
        about: "As flechas caem juntas e congelam todos naquele lugar.",
        icon: iceRain,
        blow: "Dano",
      },
      dash: {
        name: "Rajada",
        about: "Vinte flechas em um segundo, que seguem a mira.",
        icon: volley,
        blow: "Dano por flecha",
      },
      parry: {
        name: "Salto Glacial",
        about: "Salta para trás e deixa gelo, que congela quem está perto.",
        icon: frostLeap,
        blow: "Dano",
      },
      skySword: {
        name: "Flecha Polar",
        about: "Uma flecha larga, que dói mais em quem está congelado.",
        icon: winterArrow,
        blow: "Dano",
      },
    },
  },
};
