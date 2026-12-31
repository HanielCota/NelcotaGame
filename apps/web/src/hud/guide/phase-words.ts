import { type BossKind, type LandName, landOf, type Phase, ROSTERS } from "@nelcota/game";

/** How the player reads a phase, with the article that its name asks for. */
interface PhaseWords {
  readonly article: "A" | "O";
  readonly name: string;
}

const PHASE_WORDS: Readonly<Record<Phase, PhaseWords>> = {
  1: { article: "A", name: "Campina do Orvalho" },
  2: { article: "A", name: "Campina do Poente" },
  3: { article: "A", name: "Campina do Luar" },
  4: { article: "A", name: "Praia do Cajueiro" },
  5: { article: "O", name: "Sertão em Brasa" },
  6: { article: "O", name: "Coração do Cajueiro" },
};

/** Where each one stands guard, in the names of the map. */
const GUARDED: Readonly<Record<LandName, Partial<Record<BossKind, string>>>> = {
  meadow: {
    queenNut: "perto da Lagoa",
    mudCashew: "perto do Brejo",
    goldCashew: "perto da Roda de Pedra",
    stoneCashew: "na Pedreira",
    kingCashew: "na Roda de Pedra",
  },
  beach: {
    queenNut: "perto da Vila",
    crabCashew: "na beira do mar",
    mudCashew: "no Mangue",
    goldCashew: "nas Dunas",
    coconutKing: "no Coqueiral",
  },
  backlands: {
    queenNut: "perto do Açude",
    cactusCashew: "nos Mandacarus",
    goldCashew: "perto das Cinzas",
    stoneCashew: "no Lajedo",
    fireSerpent: "no Terreiro de Fogo",
  },
  heart: { cajuBravo: "no fundo da arena" },
};

export function describePhase(phase: Phase): string {
  return `Fase ${phase}: ${PHASE_WORDS[phase].name}`;
}

/** The phase as somebody who arrives. */
export function describeArrival(phase: Phase): string {
  const { article, name } = PHASE_WORDS[phase];

  return `${article} ${name} vem aí`;
}

export function describeGuard(phase: Phase, boss: BossKind): string {
  return GUARDED[landOf(phase).name][boss] ?? "no mapa";
}

/** Where who fell comes back, in the words of each sentence that needs it. */
interface AltarWords {
  /** Somebody is there. */
  readonly at: string;
  /** Somebody goes there. */
  readonly to: string;
  readonly where: string;
}

/** The altar is where the last boss of the phase fights. In the last phase, it is a fire at the edge. */
export function describeAltar(phase: Phase): AltarWords {
  if (landOf(phase).name === "heart") {
    return { at: "na fogueira", to: "até a fogueira", where: "na beira da arena" };
  }

  return { at: "no altar", to: "até o altar", where: describeGuard(phase, ROSTERS[phase].last) };
}
