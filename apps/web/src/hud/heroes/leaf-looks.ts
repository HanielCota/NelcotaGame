import type { LeafStage } from "@nelcota/game";

import caetanoArt from "../../../assets/heroes/caetano.webp";
import caetanoIcon from "../../../assets/icons/heroes/caetano.svg";
import conjuredSword from "../../../assets/icons/leaf-swordsman/arena/conjured-sword.webp";
import crucifixion from "../../../assets/icons/leaf-swordsman/arena/crucifixion.webp";
import floatingBlades from "../../../assets/icons/leaf-swordsman/arena/floating-blades.webp";
import oneSentence from "../../../assets/icons/leaf-swordsman/arena/one-sentence.webp";
import spiritDance from "../../../assets/icons/leaf-swordsman/arena/spirit-dance.webp";
import emperorSword from "../../../assets/icons/leaf-swordsman/garden/emperor-sword.webp";
import extermination from "../../../assets/icons/leaf-swordsman/garden/extermination-sphere.webp";
import imperialStorm from "../../../assets/icons/leaf-swordsman/garden/imperial-storm.webp";
import execution from "../../../assets/icons/leaf-swordsman/garden/lightning-execution.webp";
import seaOfBlades from "../../../assets/icons/leaf-swordsman/garden/sea-of-blades.webp";
import swordArena from "../../../assets/icons/leaf-swordsman/garden/sword-arena.webp";
import flashStep from "../../../assets/icons/leaf-swordsman/katana/flash-step.webp";
import leafRelease from "../../../assets/icons/leaf-swordsman/katana/leaf-release.webp";
import lightPrison from "../../../assets/icons/leaf-swordsman/katana/light-prison.webp";
import nobleCut from "../../../assets/icons/leaf-swordsman/katana/noble-cut.webp";
import supremeRelease from "../../../assets/icons/leaf-swordsman/katana/supreme-release.webp";
import whiteRay from "../../../assets/icons/leaf-swordsman/katana/white-ray.webp";
import absoluteControl from "../../../assets/icons/leaf-swordsman/leaves/absolute-control.webp";
import bladeCurrent from "../../../assets/icons/leaf-swordsman/leaves/blade-current.webp";
import celestialBlast from "../../../assets/icons/leaf-swordsman/leaves/celestial-blast.webp";
import rebuild from "../../../assets/icons/leaf-swordsman/leaves/rebuild.webp";
import caetanoPortrait from "../../../assets/portraits/heroes/caetano.webp";
import type { HeroLook, HeroMove, MoveLook } from "./hero-look";

/** The swordsman whose blade becomes leaves. The moves are the ones of his first stage. */
export const LEAF_SWORDSMAN_LOOK: HeroLook = {
  role: "Caetano",
  article: "o",
  icon: caetanoIcon,
  portrait: caetanoPortrait,
  art: caetanoArt,
  color: "#80520c",
  about:
    "Uma katana que vira mil folhas de ouro. Troque de estágio na luta e, com a energia cheia, abra o Jardim do Imperador.",
  moves: {
    swing: {
      name: "Corte Nobre",
      about: "Quatro cortes seguidos, cada um mais forte. O último atinge em volta.",
      icon: nobleCut,
      blow: "Dano do último corte",
    },
    whirlwind: {
      name: "Raio Branco",
      about: "Um raio que atravessa todos em linha reta, até 15 metros.",
      icon: whiteRay,
      blow: "Dano",
    },
    dash: {
      name: "Prisão de Luz",
      about: "Seis barras de luz seguram os inimigos por 3 segundos. Os chefes só ficam lentos.",
      icon: lightPrison,
      blow: "Dano",
    },
    parry: {
      name: "Passo Relâmpago",
      about: "Aparece até 8 metros à frente, sem levar dano. São três passos guardados.",
      icon: flashStep,
      blow: "Dano",
    },
    skySword: {
      name: "Liberação Suprema",
      about:
        "Abre o Jardim do Imperador por 25 segundos: mais dano, mais velocidade e golpes novos. Dele sai a Espada do Imperador.",
      icon: supremeRelease,
      blow: "Dano do corte final",
    },
  },
};

/** What a button does in one stage. */
export type StageMove = Pick<MoveLook, "name" | "icon">;

interface StageLook {
  readonly name: string;
  /** What the roll leaves behind, when it is ready. */
  readonly guard: string | null;
  readonly moves: Readonly<Record<HeroMove | "form", StageMove>>;
}

const { moves: KATANA_MOVES } = LEAF_SWORDSMAN_LOOK;
const FINAL_CUT: StageMove = { name: "Corte Final", icon: emperorSword };

export const STAGE_LOOKS: Readonly<Record<LeafStage, StageLook>> = {
  katana: {
    name: "Katana",
    guard: "Imagem Residual",
    moves: { ...KATANA_MOVES, form: { name: "Liberação das Folhas", icon: leafRelease } },
  },
  leaves: {
    name: "Dança das Mil Folhas",
    guard: "Muralha Espiritual",
    moves: {
      swing: { name: "Corrente de Lâminas", icon: bladeCurrent },
      whirlwind: { name: "Controle Absoluto", icon: absoluteControl },
      dash: { name: "Explosão Celestial", icon: celestialBlast },
      parry: KATANA_MOVES.parry,
      skySword: KATANA_MOVES.skySword,
      form: { name: "Reconstrução", icon: rebuild },
    },
  },
  garden: {
    name: "Jardim do Imperador",
    guard: "Proteção Imperial",
    moves: {
      swing: { name: "Mar de Lâminas", icon: seaOfBlades },
      whirlwind: { name: "Tempestade Imperial", icon: imperialStorm },
      dash: { name: "Esfera do Extermínio", icon: extermination },
      parry: { name: "Execução Relâmpago", icon: execution },
      skySword: { name: "Espada do Imperador", icon: emperorSword },
      form: { name: "Arena das Mil Espadas", icon: swordArena },
    },
  },
  arena: {
    name: "Arena das Mil Espadas",
    guard: "Proteção Imperial",
    moves: {
      swing: { name: "Lâminas Flutuantes", icon: floatingBlades },
      whirlwind: { name: "Espada Conjurada", icon: conjuredSword },
      dash: { name: "Crucificação", icon: crucifixion },
      parry: { name: "Dança Espiritual", icon: spiritDance },
      skySword: { name: "Espada do Imperador", icon: emperorSword },
      form: { name: "Mil Espadas, Uma Sentença", icon: oneSentence },
    },
  },
  // Only one thing is left to do, and the attack does it too.
  emperor: {
    name: "Espada do Imperador",
    guard: null,
    moves: {
      ...KATANA_MOVES,
      swing: FINAL_CUT,
      skySword: FINAL_CUT,
      form: { name: "Liberação das Folhas", icon: leafRelease },
    },
  },
};
