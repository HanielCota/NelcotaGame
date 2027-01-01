import { type Blessing, BLESSING_NUMBERS, jerkinWait, TOP_BLESSING } from "@nelcota/game";

interface BlessingText {
  readonly name: string;
  /** What it does at this level, from 1. */
  readonly describe: (level: number) => string;
  /** One or two words for the list over the health, where a whole sentence has no room. */
  readonly label: string;
  /** What comes after them. */
  readonly measure: (level: number) => string;
}

const { fury, embers, thunder, bark, sap, breeze, breath, haste, tumble, coffee, harvest } =
  BLESSING_NUMBERS;

function burnPerSecond(level: number): number {
  return (embers.damage * level) / embers.everySeconds;
}

/** The words of each blessing. The numbers come from the rules, so they never disagree. */
export const BLESSING_TEXTS: Readonly<Record<Blessing, BlessingText>> = {
  thunder: {
    name: "Trovão do Sertão",
    describe: (level) =>
      `A cada ${thunder.everyBlows} acertos, um raio causa ${thunder.damage * level} de dano em volta`,
    label: "Raio",
    measure: (level) => String(thunder.damage * level),
  },
  embers: {
    name: "Brasa de São João",
    describe: (level) =>
      `Seus golpes queimam: ${burnPerSecond(level)} de dano por segundo, por ${embers.seconds} s`,
    label: "Fogo",
    measure: (level) => `${burnPerSecond(level)}/s`,
  },
  fury: {
    name: "Fúria do Mandacaru",
    describe: (level) => `+${fury.percent * level}% de dano em todos os golpes`,
    label: "Dano",
    measure: (level) => `+${fury.percent * level}%`,
  },
  bark: {
    name: "Casca de Aroeira",
    describe: (level) => `Você recebe ${bark.percent * level}% menos dano`,
    label: "Dano sofrido",
    measure: (level) => `−${bark.percent * level}%`,
  },
  breeze: {
    name: "Vento da Campina",
    describe: (level) => `Você anda e corre ${breeze.percent * level}% mais rápido`,
    label: "Velocidade",
    measure: (level) => `+${breeze.percent * level}%`,
  },
  breath: {
    name: "Fôlego de Vaqueiro",
    describe: (level) => `O fôlego volta ${breath.percent * level}% mais rápido`,
    label: "Fôlego",
    measure: (level) => `+${breath.percent * level}%`,
  },
  haste: {
    name: "Mãos de Rendeira",
    describe: (level) => `As habilidades voltam ${haste.percent * level}% mais cedo`,
    label: "Habilidades",
    measure: (level) => `−${haste.percent * level}%`,
  },
  sap: {
    name: "Seiva de Umbuzeiro",
    describe: (level) => `+${sap.health * level} de vida a cada inimigo que você derrota`,
    label: "Vida",
    measure: (level) => `+${sap.health * level}`,
  },
  tumble: {
    name: "Passo Leve",
    describe: (level) => `Seu rolamento vai ${tumble.percent * level}% mais longe`,
    label: "Rolamento",
    measure: (level) => `+${tumble.percent * level}%`,
  },
  jerkin: {
    name: "Gibão de Couro",
    describe: (level) => `Segura um golpe inteiro a cada ${jerkinWait(level)} s`,
    label: "Defesa",
    measure: (level) => `${jerkinWait(level)} s`,
  },
  coffee: {
    name: "Café Coado",
    describe: (level) => `Cada coração cura +${coffee.health * level} de vida em você`,
    label: "Coração",
    measure: (level) => `+${coffee.health * level}`,
  },
  harvest: {
    name: "Colheita Farta",
    describe: (level) =>
      `+${harvest.percent * level}% de chance de cair um coração de quem você derrota`,
    label: "Corações",
    measure: (level) => `+${harvest.percent * level}%`,
  },
};

export function nameOfLevel(level: number): string {
  if (level === 1) {
    return "Nova";
  }

  return level >= TOP_BLESSING ? `Nível ${level}, o máximo` : `Nível ${level}`;
}
