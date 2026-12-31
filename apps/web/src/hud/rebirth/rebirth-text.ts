import {
  ALTAR,
  FULL_HEALTHS,
  type HeroKind,
  type Hope,
  mostHealthOf,
  type Phase,
  stepsIn,
} from "@nelcota/game";

import { describeAltar } from "../guide/phase-words";

/** The one of this page, on the ground. */
export interface Fall {
  readonly phase: Phase;
  readonly hope: Hope;
  readonly hero: HeroKind;
  /** How many times they already came back in this phase. */
  readonly rebirths: number;
}

/** Somebody else on the ground, seen by who stands. */
export interface Rescue {
  readonly phase: Phase;
  /** Of everybody who fell. */
  readonly names: readonly string[];
  /** To the altar. */
  readonly meters: number;
  readonly vigilSteps: number;
}

export interface Words {
  readonly title: string;
  readonly text: string;
}

function describeLeft(left: number): string {
  if (left === 0) {
    return "não sobra nenhum renascimento";
  }

  return left === 1 ? "sobra 1 renascimento" : `sobram ${left} renascimentos`;
}

/** Who plays alone goes to the altar with one press. */
export function describeRise({ hope, hero, rebirths }: Fall): string {
  const health = mostHealthOf({ hero, rebirths: rebirths + 1 });
  const lost = FULL_HEALTHS[hero] - health;

  return `Você renasce no altar com ${health} de vida: ${lost} ficam perdidos até o fim da fase. Depois disso, ${describeLeft(hope.rebirthsLeft - 1)} nesta fase.`;
}

/** Who has friends waits for them, and who has nobody waits for the phase to start again. */
export function describeWait({ hope, phase }: Fall): Words {
  if (hope.isLost) {
    return {
      title: "Fase perdida",
      text: "Ela recomeça do zero, sem as moedas e as bênçãos ganhas nela.",
    };
  }

  if (hope.rebirthsLeft === 0) {
    return {
      title: "Você caiu",
      text: "Os renascimentos acabaram. Se os amigos vencerem a fase, você volta na próxima.",
    };
  }

  if (hope.vigilSteps > 0) {
    return { title: "Aguente firme", text: "Um amigo já está no altar." };
  }

  return {
    title: "Você caiu",
    text: `Para você voltar, um amigo precisa ficar ${ALTAR.vigilSeconds} segundos no altar, ${describeAltar(phase)}.`,
  };
}

/** What tells everybody that somebody needs help. */
export function describeRescue({ names }: Pick<Rescue, "names">): string {
  const [name, ...others] = names;

  return name === undefined || others.length > 0 ? "Seus amigos caíram" : `${name} caiu`;
}

/** Where to go for a friend, and for how long to stay there. */
export function describeHelp({ phase, meters, vigilSteps }: Rescue): string {
  if (meters > ALTAR.radius) {
    return `Vá até o altar, ${describeAltar(phase)}: ${Math.round(meters)} m`;
  }

  const seconds = Math.ceil((stepsIn(ALTAR.vigilSeconds) - vigilSteps) / stepsIn(1));

  return `Fique no altar, sem levar dano: ${seconds} s`;
}

/** The suns beside the goal, for who does not see them. */
export function describeHope(left: number): string {
  if (left === 0) {
    return "Nenhum renascimento sobrando nesta fase";
  }

  return left === 1 ? "Sobra 1 renascimento nesta fase" : `Sobram ${left} renascimentos nesta fase`;
}
