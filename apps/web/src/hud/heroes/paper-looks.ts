import niriArt from "../../../assets/heroes/niri.webp";
import niriIcon from "../../../assets/icons/heroes/niri.svg";
import detonation from "../../../assets/icons/niri/detonation.webp";
import bomb from "../../../assets/icons/niri/paper-bomb.webp";
import butterflies from "../../../assets/icons/niri/paper-butterflies.webp";
import clones from "../../../assets/icons/niri/paper-clones.webp";
import ocean from "../../../assets/icons/niri/paper-ocean.webp";
import stars from "../../../assets/icons/niri/paper-stars.webp";
import sheetDance from "../../../assets/icons/niri/sheet-dance.webp";
import whiteBurial from "../../../assets/icons/niri/white-burial.webp";
import niriPortrait from "../../../assets/portraits/heroes/niri.webp";
import type { HeroLook } from "./hero-look";

/** The one whose own body is the weapon, and comes apart into sheets. */
export const PAPER_ANGEL_LOOK: HeroLook = {
  role: "Niri",
  article: "o",
  icon: niriIcon,
  portrait: niriPortrait,
  art: niriArt,
  color: "#0f6f72",
  about:
    "Anjo de papel, feito de explosões e armadilhas. Voa enquanto luta e, quando cairia, vira um enxame de folhas e volta.",
  moves: {
    swing: {
      name: "Shurikens de Papel",
      about: "Três, cinco e sete estrelas em sequência, também andando ou voando.",
      icon: stars,
      blow: "Dano por estrela",
    },
    whirlwind: {
      name: "Borboletas da Morte",
      about:
        "Doze borboletas perseguem os inimigos, pousam no corpo e explodem depois de 2 segundos.",
      icon: butterflies,
      blow: "Dano por borboleta",
    },
    dash: {
      name: "Sepultamento Branco",
      about:
        "Folhas fecham um casulo no inimigo por 3 segundos e explodem. Um chefe só fica mais lento.",
      icon: whiteBurial,
      blow: "Dano da explosão",
    },
    parry: {
      name: "Dança das Folhas",
      about: "Por 2,5 segundos ele é só papel: nada o acerta, e ele atravessa e corta os inimigos.",
      icon: sheetDance,
      blow: "Dano por corte",
    },
    skySword: {
      name: "Oceano de Selos",
      about:
        "O chão vira folhas que afundam os inimigos e explodem por 10 segundos. O voo não gasta fôlego nele.",
      icon: ocean,
      blow: "Dano da explosão final",
    },
  },
  more: {
    clones: { name: "Clone Explosivo", icon: clones },
    bomb: { name: "Papel Bombardeiro", icon: bomb },
    form: { name: "Detonar", icon: detonation },
  },
  words: { drinkKey: "G", drinkButton: "Voltar", chatKey: "Y", sprint: "Voar" },
};
