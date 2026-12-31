import {
  CHESTNUT_PHASES,
  countFitted,
  type Finale,
  type FinaleStage,
  nextPhase,
  PHASES,
  ROSTERS,
} from "@nelcota/game";

import { foeLookOf } from "../foes/foe-looks";

/** The stages of the last phase, and the instant in which everybody reads who woke up. */
export type FinaleMoment = FinaleStage | "named";

/** The last phase, with the seconds since its stage started. */
export type SeenFinale = Finale & { readonly seconds: number };

export interface GoalWords {
  readonly title: string;
  readonly text: string;
}

const NAME_SECONDS = 3.4;

export const VICTORY_NEWS = "Vitória! O sertão está livre";

export function momentOf({ stage, seconds }: SeenFinale): FinaleMoment {
  return stage === "waking" && seconds >= NAME_SECONDS ? "named" : stage;
}

/** His name alone, as big as it can be. */
export function nameOfWaking(): string {
  const last = PHASES.find((phase) => nextPhase(phase) === null) ?? 1;

  return foeLookOf(ROSTERS[last].last, last).name;
}

/** Null when nothing has to be told. */
export function describeFinaleNews(moment: FinaleMoment | null): string | null {
  switch (moment) {
    case "named":
      return nameOfWaking();
    case "bloom":
      return VICTORY_NEWS;
    default:
      return null;
  }
}

/** What to do while there is nobody to fight. Null during the fight. */
export function describeFinale(finale: SeenFinale, meters: number): GoalWords | null {
  const far = `${Math.round(meters)} m`;

  switch (finale.stage) {
    case "altar":
      return {
        title: "Acenda o altar",
        text:
          finale.steps === 0
            ? `Leve as castanhas ao meio da arena: ${far}`
            : `Castanhas no altar: ${countFitted(finale)} de ${CHESTNUT_PHASES.length}`,
      };
    case "waking":
      return { title: "Alguém acordou", text: "As raízes em volta estão se mexendo." };
    case "fight":
      return null;
    case "seed":
      return { title: "Plante a castanha", text: `Vá até o altar: ${far}` };
    case "bloom":
      return { title: "O sertão está livre", text: "Os resultados já vão aparecer." };
  }
}
