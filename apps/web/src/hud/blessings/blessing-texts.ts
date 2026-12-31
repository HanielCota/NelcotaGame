import { type Blessing, BLESSING_NUMBERS, TOP_BLESSING } from "@nelcota/game";

interface BlessingText {
  readonly name: string;
  /** What it does at this level, from 1. */
  readonly describe: (level: number) => string;
}

const { fury, luck, embers, thunder, bark, sap, breeze, breath, haste, star } = BLESSING_NUMBERS;

const SECONDS = new Intl.NumberFormat("pt-BR");

/** The words of each blessing. The numbers come from the rules, so they never disagree. */
export const BLESSING_TEXTS: Readonly<Record<Blessing, BlessingText>> = {
  fury: {
    name: "Fúria do Mandacaru",
    describe: (level) => `+${fury.percent * level}% de dano em todos os golpes`,
  },
  luck: {
    name: "Figa da Sorte",
    describe: (level) => `${luck.percent * level}% de chance de causar o dobro do dano`,
  },
  embers: {
    name: "Brasa de São João",
    describe: (level) =>
      `Seus golpes queimam: ${(embers.damage * level) / embers.everySeconds} de dano por segundo, por ${SECONDS.format(embers.seconds)} s`,
  },
  thunder: {
    name: "Trovão do Sertão",
    describe: (level) =>
      `A cada ${thunder.everyBlows} acertos, um raio causa ${thunder.damage * level} de dano em volta`,
  },
  bark: {
    name: "Casca de Aroeira",
    describe: (level) => `Você recebe ${bark.percent * level}% menos dano`,
  },
  sap: {
    name: "Seiva de Umbuzeiro",
    describe: (level) => `+${sap.health * level} de vida a cada inimigo que você derrota`,
  },
  breeze: {
    name: "Vento da Campina",
    describe: (level) => `Você anda e corre ${breeze.percent * level}% mais rápido`,
  },
  breath: {
    name: "Fôlego de Vaqueiro",
    describe: (level) => `O fôlego volta ${breath.percent * level}% mais rápido`,
  },
  haste: {
    name: "Mãos de Rendeira",
    describe: (level) => `As habilidades voltam ${haste.percent * level}% mais cedo`,
  },
  star: {
    name: "Estrela-Guia",
    describe: (level) => `A força do golpe final enche ${star.percent * level}% mais rápido`,
  },
};

export function nameOfLevel(level: number): string {
  if (level === 1) {
    return "Nova";
  }

  return level >= TOP_BLESSING ? `Nível ${level}, o máximo` : `Nível ${level}`;
}
