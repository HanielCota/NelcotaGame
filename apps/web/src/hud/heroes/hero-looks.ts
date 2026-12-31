import type { HeroKind } from "@nelcota/game";

import bonfireMageArt from "../../../assets/heroes/bonfire-mage.webp";
import eclipseMageArt from "../../../assets/heroes/eclipse-mage.webp";
import iceArcherArt from "../../../assets/heroes/ice-archer.webp";
import niriArt from "../../../assets/heroes/niri.webp";
import swordswomanArt from "../../../assets/heroes/swordswoman.webp";
import vampireMaidArt from "../../../assets/heroes/vampire-maid.webp";
import emberCloak from "../../../assets/icons/bonfire-mage/ember-cloak.webp";
import flameLane from "../../../assets/icons/bonfire-mage/flame-lane.webp";
import hearth from "../../../assets/icons/bonfire-mage/hearth.webp";
import lavaMeteor from "../../../assets/icons/bonfire-mage/lava-meteor.webp";
import spark from "../../../assets/icons/bonfire-mage/spark.webp";
import astralDart from "../../../assets/icons/eclipse-mage/astral-dart.webp";
import constellation from "../../../assets/icons/eclipse-mage/constellation.webp";
import lunarSeal from "../../../assets/icons/eclipse-mage/lunar-seal.webp";
import totalEclipse from "../../../assets/icons/eclipse-mage/total-eclipse.webp";
import umbralStep from "../../../assets/icons/eclipse-mage/umbral-step.webp";
import bonfireMageIcon from "../../../assets/icons/heroes/bonfire-mage.svg";
import eclipseMageIcon from "../../../assets/icons/heroes/eclipse-mage.svg";
import iceArcherIcon from "../../../assets/icons/heroes/ice-archer.svg";
import niriIcon from "../../../assets/icons/heroes/niri.svg";
import swordswomanIcon from "../../../assets/icons/heroes/swordswoman.svg";
import vampireMaidIcon from "../../../assets/icons/heroes/vampire-maid.svg";
import frostLeap from "../../../assets/icons/ice-archer/frost-leap.webp";
import iceRain from "../../../assets/icons/ice-archer/ice-rain.webp";
import iceShot from "../../../assets/icons/ice-archer/shot.webp";
import volley from "../../../assets/icons/ice-archer/volley.webp";
import winterArrow from "../../../assets/icons/ice-archer/winter-arrow.webp";
import gougeCut from "../../../assets/icons/niri/gouge-cut.webp";
import jaguar from "../../../assets/icons/niri/jaguar.webp";
import ox from "../../../assets/icons/niri/ox.webp";
import pageFold from "../../../assets/icons/niri/page-fold.webp";
import peacock from "../../../assets/icons/niri/peacock.webp";
import dash from "../../../assets/icons/swordswoman/dash.webp";
import parry from "../../../assets/icons/swordswoman/parry.webp";
import skySword from "../../../assets/icons/swordswoman/sky-sword.webp";
import swing from "../../../assets/icons/swordswoman/swing.webp";
import whirlwind from "../../../assets/icons/swordswoman/whirlwind.webp";
import axeThrow from "../../../assets/icons/vampire-maid/axe-throw.webp";
import batCall from "../../../assets/icons/vampire-maid/bat-call.webp";
import batPounce from "../../../assets/icons/vampire-maid/bat-pounce.webp";
import cleave from "../../../assets/icons/vampire-maid/cleave.webp";
import nightfall from "../../../assets/icons/vampire-maid/nightfall.webp";
import bonfireMagePortrait from "../../../assets/portraits/heroes/bonfire-mage.webp";
import eclipseMagePortrait from "../../../assets/portraits/heroes/eclipse-mage.webp";
import swordswomanPortrait from "../../../assets/portraits/heroes/heroine.webp";
import iceArcherPortrait from "../../../assets/portraits/heroes/ice-archer.webp";
import niriPortrait from "../../../assets/portraits/heroes/niri.webp";
import vampireMaidPortrait from "../../../assets/portraits/heroes/vampire-maid.webp";
import type { HeroLook } from "./hero-look";
import { LEAF_SWORDSMAN_LOOK } from "./leaf-looks";
import { STORM_RUNNER_LOOK } from "./storm-looks";

export const HERO_LOOKS: Readonly<Record<HeroKind, HeroLook>> = {
  swordswoman: {
    role: "Espadachim",
    article: "a",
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
    article: "a",
    icon: iceArcherIcon,
    portrait: iceArcherPortrait,
    art: iceArcherArt,
    color: "#5b46ab",
    about: "Luta de longe. O gelo dela deixa todos lentos e prende no lugar quem não é chefe.",
    moves: {
      swing: {
        name: "Atirar",
        about: "Três flechas de gelo, que deixam lento quem elas acertam.",
        icon: iceShot,
        blow: "Dano da última flecha",
      },
      whirlwind: {
        name: "Nevasca",
        about: "As flechas caem juntas e congelam todos naquele lugar. Chefes só ficam lentos.",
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
        about: "Salta para trás e deixa gelo, que congela quem está perto. Chefes só ficam lentos.",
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
  vampireMaid: {
    role: "Margot",
    article: "a",
    icon: vampireMaidIcon,
    portrait: vampireMaidPortrait,
    art: vampireMaidArt,
    color: "#8a2140",
    about:
      "Uma vampira com um machado enorme. Faz os inimigos sangrarem e bebe a vida deles na Noite da Morcega.",
    moves: {
      swing: {
        name: "Atacar",
        about: "Três golpes de machado, que deixam quem é atingido sangrando.",
        icon: cleave,
        blow: "Dano do último golpe",
      },
      whirlwind: {
        name: "Arremesso",
        about: "O machado vai e volta, corta duas vezes e faz sangrar.",
        icon: axeThrow,
        blow: "Dano na ida e na volta",
      },
      dash: {
        name: "Bote",
        about: "Salta e deixa todos tontos, menos os chefes. Dói mais em quem está sangrando.",
        icon: batPounce,
        blow: "Dano",
      },
      parry: {
        name: "Revoada",
        about: "Dois morcegos mordem quem chega perto e fazem sangrar.",
        icon: batCall,
        blow: "Dano das mordidas",
      },
      skySword: {
        name: "Noite da Morcega",
        about:
          "Fere em volta e devolve vida. Por 8 segundos, o dano dela cura, e os morcegos e o sangramento doem o dobro.",
        icon: nightfall,
        blow: "Dano em volta",
      },
    },
  },
  eclipseMage: {
    role: "Maga do Eclipse",
    article: "a",
    icon: eclipseMageIcon,
    portrait: eclipseMagePortrait,
    art: eclipseMageArt,
    color: "#45207a",
    about: "Luta de longe e bate forte, mas tem menos vida. Os golpes procuram quem ela marca.",
    moves: {
      swing: {
        name: "Dardo Astral",
        about:
          "Dispara dardos na direção da mira, também andando. O terceiro fere quem está em volta.",
        icon: astralDart,
        blow: "Dano do terceiro dardo",
      },
      whirlwind: {
        name: "Selo Lunar",
        about: "Um círculo marca e deixa lento quem entra. Acerte os fragmentos para quebrá-los.",
        icon: lunarSeal,
        blow: "Dano do fragmento",
      },
      dash: {
        name: "Constelação Abissal",
        about: "Cinco chamas perseguem e queimam quem está marcado. Sem marcas, elas vão reto.",
        icon: constellation,
        blow: "Dano por chama",
      },
      parry: {
        name: "Ruptura Umbral",
        about: "Desliza para longe e deixa um vórtice, que puxa os inimigos e implode.",
        icon: umbralStep,
        blow: "Dano da implosão",
      },
      skySword: {
        name: "Eclipse Total",
        about: "Um feixe de luz atravessa todos e faz as marcas explodirem no final.",
        icon: totalEclipse,
        blow: "Dano por marca",
      },
    },
  },
  bonfireMage: {
    role: "Maga da Fogueira",
    article: "a",
    icon: bonfireMageIcon,
    portrait: bonfireMagePortrait,
    art: bonfireMageArt,
    color: "#175c48",
    about:
      "Cuida do grupo de longe: cura, protege e bota fogo nos inimigos. Bate menos que as outras.",
    moves: {
      swing: {
        name: "Fagulha",
        about: "Dispara fagulhas na direção da mira, também andando. A terceira bota fogo no alvo.",
        icon: spark,
        blow: "Dano da terceira fagulha",
      },
      whirlwind: {
        name: "Fogueira",
        about: "Acende uma fogueira, que cura quem fica perto e queima os inimigos.",
        icon: hearth,
        blow: "Dano a cada meio segundo",
        care: "Cura no total",
      },
      dash: {
        name: "Labareda",
        about: "Uma língua de fogo corre pelo chão. Dói mais em quem já está em chamas.",
        icon: flameLane,
        blow: "Dano em quem está em chamas",
      },
      parry: {
        name: "Manto de Brasas",
        about: "Protege você e os amigos por perto. Quem bater em alguém protegido pega fogo.",
        icon: emberCloak,
        blow: "Dano",
        care: "Golpes que segura",
      },
      skySword: {
        name: "Meteoro de Lava",
        about: "Uma pedra de lava cai do céu e deixa o chão queimando. Cuidar também a prepara.",
        icon: lavaMeteor,
        blow: "Dano no centro",
      },
    },
  },
  engraver: {
    role: "Niri",
    article: "o",
    icon: niriIcon,
    portrait: niriPortrait,
    art: niriArt,
    color: "#0f6f72",
    about:
      "Gravador de cordel. As feras que ele entalha saltam do papel, e o desenho fica no chão para atacar de novo.",
    moves: {
      swing: {
        name: "Talho",
        about:
          "Dois cortes de tinta, também andando. O terceiro vira um carcará que atravessa todos.",
        icon: gougeCut,
        blow: "Dano do carcará",
      },
      whirlwind: {
        name: "Onça",
        about:
          "Salta em quem você aponta e prende por 2 segundos. Em um chefe, ela fica agarrada e morde cinco vezes.",
        icon: jaguar,
        blow: "Dano do salto",
      },
      dash: {
        name: "Boi Bravo",
        about:
          "Monte no boi e guie com a mira, atropelando todos. Interrompe até o golpe de um chefe. Outro toque salta.",
        icon: ox,
        blow: "Dano do atropelo",
      },
      parry: {
        name: "Virar Papel",
        about:
          "Vira um desenho no chão, que nada acerta, desliza por 1,5 segundo e sai com um corte em volta.",
        icon: pageFold,
        blow: "Dano do corte",
      },
      skySword: {
        name: "Pavão Encantado",
        about:
          "O chão vira uma página por 6 segundos, onde os desenhos não se gastam. No fim, ela se fecha em todos.",
        icon: peacock,
        blow: "Dano da página",
      },
    },
  },
  leafSwordsman: LEAF_SWORDSMAN_LOOK,
  stormRunner: STORM_RUNNER_LOOK,
};
