import {
  HERO_STATS,
  type HeroKind,
  type Hope,
  mostHealthOf,
  REBIRTH,
  stepsIn,
} from "@nelcota/game";

/** Closer than this, who came to help only has to wait for the cats. */
const NEAR_FIRE_METERS = 6;

/** In line for the cats, on the way with them, beside the campfire, or with a friend beside them. */
export type FallStage = "waiting" | "taken" | "lying" | "helped";

/** The one of this page, on the ground. */
export interface Fall {
  readonly inFinale?: boolean;
  readonly stage: FallStage;
  readonly hope: Hope;
  readonly hero: HeroKind;
  /** How many times they already came back in this phase. */
  readonly rebirths: number;
  /** How many times the mud of a boss took some of their most health. */
  readonly sapped: number;
  readonly isAlone: boolean;
}

/** Somebody else on the ground, seen by who stands. */
export interface Rescue {
  readonly inFinale?: boolean;
  /** Of everybody who fell. */
  readonly names: readonly string[];
  /** The one to stay with now. Null while the cats still bring them. */
  readonly lying: string | null;
  /** To them, or to the campfire. */
  readonly meters: number;
  readonly vigilSteps: number;
}

export interface Words {
  readonly title: string;
  readonly text: string;
}

export function fireName(inFinale = false): string {
  return inFinale ? "fogueira, na beira da arena" : "fogueira da vila";
}

const STAGES: Readonly<Record<FallStage, string>> = {
  waiting: "Os gatos e o Riquinho já voltam para buscar você.",
  taken: "Os gatos e o Riquinho estão levando você para a fogueira da vila.",
  lying: `Para você levantar, um amigo precisa ficar ${REBIRTH.vigilSeconds} segundos ao seu lado, na fogueira da vila.`,
  helped: "Um amigo está ao seu lado.",
};

function describeLeft(left: number): string {
  if (left === 0) {
    return "não sobra nenhum renascimento";
  }

  return left === 1 ? "sobra 1 renascimento" : `sobram ${left} renascimentos`;
}

/** Who plays alone stands as soon as the cats arrive. */
function describeLonelyFall({ inFinale, hope, hero, rebirths, sapped }: Fall): string {
  const health = mostHealthOf({ hero, rebirths: rebirths + 1, sapped });
  // What the mud took comes back when its boss falls.
  const lost = HERO_STATS[hero].health - mostHealthOf({ hero, rebirths: rebirths + 1, sapped: 0 });

  return `Os gatos levam você para a ${fireName(inFinale)}. Você levanta com ${health} de vida: ${lost} ficam perdidos até o fim da fase, e ${describeLeft(hope.rebirthsLeft - 1)}.`;
}

/** What happens now with who is on the ground, and what they wait for. */
export function describeFall(fall: Fall): Words {
  const { hope, stage, isAlone } = fall;

  if (hope.isLost) {
    return {
      title: "Fase perdida",
      text:
        fall.inFinale === true
          ? "A luta recomeça, e as castanhas continuam no altar."
          : "Ela recomeça do zero, sem as moedas e as bênçãos ganhas nela.",
    };
  }

  if (hope.rebirthsLeft === 0) {
    return {
      title: "Você caiu",
      text: "Os renascimentos acabaram. Se os amigos vencerem a fase, você volta na próxima.",
    };
  }

  if (isAlone) {
    return { title: "Você caiu", text: describeLonelyFall(fall) };
  }

  return {
    title: stage === "helped" ? "Aguente firme" : "Você caiu",
    text: STAGES[stage].replace("fogueira da vila", fireName(fall.inFinale)),
  };
}

/** What tells everybody that somebody needs help. */
export function describeRescue({ names }: Pick<Rescue, "names">): string {
  const [name, ...others] = names;

  return name === undefined || others.length > 0 ? "Seus amigos caíram" : `${name} caiu`;
}

/** Where to go for a friend, and for how long to stay there. */
export function describeHelp({ inFinale, lying, meters, vigilSteps }: Rescue): string {
  if (meters > (lying === null ? NEAR_FIRE_METERS : REBIRTH.reach)) {
    return `Vá até a ${fireName(inFinale)}: ${Math.round(meters)} m`;
  }

  if (lying === null) {
    return "Espere na fogueira: os gatos estão trazendo quem caiu.";
  }

  const seconds = Math.ceil((stepsIn(REBIRTH.vigilSeconds) - vigilSteps) / stepsIn(1));

  return `Fique ao lado de ${lying}, sem levar dano: ${seconds} s`;
}

/** The suns beside the goal, for who does not see them. */
export function describeHope(left: number): string {
  if (left === 0) {
    return "Nenhum renascimento sobrando nesta fase";
  }

  return left === 1 ? "Sobra 1 renascimento nesta fase" : `Sobram ${left} renascimentos nesta fase`;
}
