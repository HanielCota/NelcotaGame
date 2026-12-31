import raizenArt from "../../../assets/heroes/raizen.webp";
import raizenIcon from "../../../assets/icons/heroes/raizen.svg";
import absoluteLightning from "../../../assets/icons/storm-runner/ascended/absolute-lightning.webp";
import massacre from "../../../assets/icons/storm-runner/ascended/celestial-massacre.webp";
import dimensionalRain from "../../../assets/icons/storm-runner/ascended/dimensional-rain.webp";
import greatTop from "../../../assets/icons/storm-runner/ascended/great-top.webp";
import thousandCuts from "../../../assets/icons/storm-runner/ascended/thousand-cuts.webp";
import judgement from "../../../assets/icons/storm-runner/ascended/thunder-judgement.webp";
import ascension from "../../../assets/icons/storm-runner/storm/ascension.webp";
import dimensionalDagger from "../../../assets/icons/storm-runner/storm/dimensional-dagger.webp";
import dimensionalJump from "../../../assets/icons/storm-runner/storm/dimensional-jump.webp";
import lightningCuts from "../../../assets/icons/storm-runner/storm/lightning-cuts.webp";
import execution from "../../../assets/icons/storm-runner/storm/lightning-execution.webp";
import thunderTop from "../../../assets/icons/storm-runner/storm/thunder-top.webp";
import raizenPortrait from "../../../assets/portraits/heroes/raizen.webp";
import type { HeroLook, HeroMove, MoveLook } from "./hero-look";

/** Who throws daggers and appears where they are. The moves are the ones before his supreme form. */
export const STORM_RUNNER_LOOK: HeroLook = {
  role: "Raizen",
  article: "o",
  icon: raizenIcon,
  portrait: raizenPortrait,
  art: raizenArt,
  color: "#1c4596",
  about:
    "O Relâmpago Celestial marca tudo com adagas e aparece onde elas estão. O mais rápido de todos, e o mais difícil: tem pouca vida.",
  moves: {
    swing: {
      name: "Cortes Relâmpago",
      about: "Quatro golpes de adaga. O último marca o inimigo.",
      icon: lightningCuts,
      blow: "Dano do último corte",
    },
    whirlwind: {
      name: "Adaga Dimensional",
      about: "Lança uma adaga até 25 metros. Ela marca um inimigo ou o lugar em que parar.",
      icon: dimensionalDagger,
      blow: "Dano",
    },
    dash: {
      name: "Pião de Trovão",
      about: "Segure para carregar e solte para avançar. Com 2 segundos, ele explode.",
      icon: thunderTop,
      blow: "Dano com a carga toda",
    },
    parry: {
      name: "Salto Dimensional",
      about: "Aparece na marca perto da mira, atrás do inimigo. Role logo depois para voltar.",
      icon: dimensionalJump,
      blow: "Dano",
    },
    skySword: {
      name: "Ascensão do Deus do Trovão",
      about:
        "Por 20 segundos, saltos sem espera e golpes novos. Aperte de novo para o golpe final.",
      icon: ascension,
      blow: "Dano do Julgamento",
    },
  },
};

/** Before his supreme form, and in it. */
export type StormStage = "storm" | "thunderGod";

type StageMoves = Readonly<Record<HeroMove | "form", Pick<MoveLook, "name" | "icon">>>;

export const STORM_STAGE_MOVES: Readonly<Record<StormStage, StageMoves>> = {
  storm: {
    ...STORM_RUNNER_LOOK.moves,
    form: { name: "Execução Relâmpago", icon: execution },
  },
  thunderGod: {
    swing: { name: "Mil Cortes", icon: thousandCuts },
    whirlwind: { name: "Chuva Dimensional", icon: dimensionalRain },
    dash: { name: "Pião Colossal", icon: greatTop },
    parry: { name: "Relâmpago Absoluto", icon: absoluteLightning },
    skySword: { name: "Julgamento do Trovão", icon: judgement },
    form: { name: "Massacre Celestial", icon: massacre },
  },
};
