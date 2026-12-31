import {
  type BossKind,
  isLastBoss,
  landOf,
  nextPhase,
  type Phase,
  RITUAL,
  ROSTERS,
} from "@nelcota/game";

import { foeLookOf } from "../foes/foe-looks";
import { describeFinaleNews, type FinaleMoment } from "./finale-text";
import { describeArrival, describeGuard, describePhase } from "./phase-words";

const DONE_TITLE = "O sertão está livre";
const DONE_TEXT = "Para jogar de novo, abra o menu e saia da partida.";

/** What the last boss does: it sleeps until the ritual ends, and takes a moment to wake up. */
export type LastSleep = "asleep" | "waking" | "awake";

/** How far everybody is in the match. */
export interface Progress {
  readonly phase: Phase;
  readonly defeatedBosses: readonly BossKind[];
  /** The mini bosses whose tree already lost its bark. */
  readonly freedTrees: readonly BossKind[];
  readonly sleep: LastSleep;
  /** How many times this phase already started again. */
  readonly losses: number;
  /** Null in every phase but the last one. */
  readonly finale: FinaleMoment | null;
}

/** What to do now. A bark is the tree of that boss, still closed. */
export type NextGoal =
  | { readonly kind: "boss" | "bark" | "waking"; readonly boss: BossKind }
  | { readonly kind: "altar" };

/** How the ritual goes, for who is on the sun and for who is not. */
export interface SunCount {
  /** From 0 to 1. */
  readonly share: number;
  readonly isOnSun: boolean;
  /** The friends who are not on it, or who are on the ground. */
  readonly missing: readonly string[];
}

/** Any order counts, but the guide starts with the weakest boss, and never leaves a tree behind. */
export function findNextGoal({
  phase,
  defeatedBosses,
  freedTrees,
  sleep,
}: Omit<Progress, "losses">): NextGoal | null {
  const { minis, last } = ROSTERS[phase];

  if (defeatedBosses.includes(last)) {
    return null;
  }

  const bound = minis.find((boss) => defeatedBosses.includes(boss) && !freedTrees.includes(boss));

  if (bound !== undefined) {
    return { kind: "bark", boss: bound };
  }

  const next = minis.find((boss) => !defeatedBosses.includes(boss));

  if (next !== undefined) {
    return { kind: "boss", boss: next };
  }

  if (minis.length > 0 && sleep === "asleep") {
    return { kind: "altar" };
  }

  return { kind: sleep === "waking" ? "waking" : "boss", boss: last };
}

function nameOf(boss: BossKind, phase: Phase): string {
  return foeLookOf(boss, phase).name;
}

/** The name of a mini boss with the word that its tree asks for. */
function ofBoss(name: string): string {
  return name.startsWith("Rainha") ? `da ${name}` : `do ${name}`;
}

/** What to do, in a few words. */
export function describeGoal(progress: Progress): string {
  const { phase } = progress;
  const goal = findNextGoal(progress);

  if (goal === null) {
    return nextPhase(phase) === null ? DONE_TITLE : `Fase ${phase} vencida`;
  }

  if (goal.kind === "altar") {
    return "Suba no sol do altar";
  }

  if (goal.kind === "bark") {
    return "Quebre a casca da árvore";
  }

  if (goal.kind === "waking") {
    return `${nameOf(goal.boss, phase)} está acordando`;
  }

  return isLastBoss(goal.boss)
    ? `Fase ${phase}: derrote o ${nameOf(goal.boss, phase)}`
    : `Fase ${phase}: derrote os chefes`;
}

function describeSun(place: string, meters: number, sun: SunCount): string {
  const { share, isOnSun, missing } = sun;

  if (!isOnSun) {
    return `${share > 0 ? "Seus amigos já estão no sol" : `Sol do altar, ${place}`}: ${meters} m`;
  }

  const isWhole = missing.length === 0;
  const seconds = Math.ceil((1 - share) * (isWhole ? RITUAL.groupSeconds : RITUAL.partSeconds));

  return isWhole
    ? `Fique no sol: ${seconds} s`
    : `Fique no sol: ${seconds} s. Com ${missing.length === 1 ? missing[0] : "todos"} é mais rápido`;
}

/** Where to go, or for how long to stay. */
export function describeWay(progress: Progress, meters: number, sun: SunCount): string {
  const { phase } = progress;
  const goal = findNextGoal(progress);
  const far = Math.round(meters);

  if (goal === null) {
    return nextPhase(phase) === null ? DONE_TEXT : describeRest(phase);
  }

  if (goal.kind === "altar") {
    return describeSun(describeGuard(phase, ROSTERS[phase].last), far, sun);
  }

  const name = nameOf(goal.boss, phase);

  if (goal.kind === "bark") {
    return `Árvore ${ofBoss(name)}: ${far} m`;
  }

  return goal.kind === "waking"
    ? "A força da árvore voltou. Prepare-se!"
    : `${name}, ${describeGuard(phase, goal.boss)}: ${far} m`;
}

function describeLastDefeat(phase: Phase, boss: string): string {
  const next = nextPhase(phase);

  return next === null
    ? `${boss} caiu! Plante a castanha dele`
    : `${boss} soltou a castanha! ${describeArrival(next)}`;
}

/** What everybody sees while they rest, between the last boss of a phase and the next one. */
export function describeRest(phase: Phase): string {
  const next = nextPhase(phase);

  if (next === null || landOf(next) === landOf(phase)) {
    return "A castanha brilha, e o dia passa.";
  }

  return nextPhase(next) === null
    ? "O Riquinho levou a castanha para um tronco. Atrás dele!"
    : "O Riquinho levou a castanha. Atrás dele!";
}

function describeFreedTree({ phase, freedTrees }: Progress): string {
  const { minis } = ROSTERS[phase];
  const missing = minis.length - freedTrees.length;

  if (missing === 0) {
    return "O sol acendeu! Suba no altar";
  }

  return `Árvore livre! ${missing === 1 ? "Falta 1" : `Faltam ${missing}`}`;
}

function findNew<Item>(before: readonly Item[], after: readonly Item[]): Item | undefined {
  return after.findLast((item) => !before.includes(item));
}

/** What to tell everybody when the goal gets closer. Null when nothing changed. */
export function describeNews(before: Progress, after: Progress): string | null {
  const { phase } = after;

  if (phase !== before.phase) {
    return describePhase(phase);
  }

  if (after.losses > before.losses) {
    return `De novo! ${describePhase(phase)}`;
  }

  const news = describeFinaleNews(after.finale);
  if (news !== null && before.finale !== after.finale) {
    return news;
  }

  const defeated = findNew(before.defeatedBosses, after.defeatedBosses);

  if (defeated !== undefined) {
    const name = nameOf(defeated, phase);

    return isLastBoss(defeated) ? describeLastDefeat(phase, name) : `${name} caiu! Quebre a casca`;
  }

  if (findNew(before.freedTrees, after.freedTrees) !== undefined) {
    return describeFreedTree(after);
  }

  return after.sleep === before.sleep ? null : describeSleep(after);
}

function describeSleep(after: Progress): string | null {
  const { phase } = after;
  const last = nameOf(ROSTERS[phase].last, phase);

  if (after.sleep === "asleep") {
    return null;
  }

  return after.sleep === "waking" ? `${last} está acordando!` : `${last} acordou!`;
}
