import type { HeroKind, OutfitName } from "@nelcota/game";

import type { Named } from "../friends/friend-names";
import { RETURNING } from "../friends/friends-panel";

/** Somebody who waits for the match in the room. */
export interface Waiter extends Named {
  readonly hero: HeroKind;
  readonly outfit: OutfitName | null;
  readonly isHost: boolean;
  readonly isReady: boolean;
  readonly isAway: boolean;
}

/** What the screen shows before a match. */
export type LobbyStatus =
  /** Only who has an account plays. The page may still be looking for it. */
  | { kind: "signedOut" | "checking" | "unreachable"; isInvited: boolean }
  /** Without a room, sometimes because one closed or did not open. */
  | { kind: "alone"; problem: string | null; nickname: string }
  | { kind: "opening" }
  /** A match alone is about to begin. */
  | { kind: "starting" }
  /** The connection fell. */
  | { kind: "returning" }
  | {
      kind: "waiting";
      invite: string;
      you: string;
      /** One for each place. An empty one is null. */
      seats: readonly (Waiter | null)[];
      canStart: boolean;
    };

function isPresent(seat: Waiter | null): seat is Waiter {
  return seat !== null;
}

/** Who has to do something before the match starts. */
function describeMissing(seats: readonly (Waiter | null)[]): string {
  const missing = seats
    .filter(isPresent)
    .filter(({ isHost, isReady, isAway }) => !isHost && !isReady && !isAway);
  const [first] = missing;

  // The plates already tell who they are, and three names do not fit in a phone.
  return missing.length === 1 && first !== undefined
    ? `Esperando ${first.nickname}.`
    : `Esperando ${missing.length} amigos.`;
}

/** What is always said in the same way. */
const TEXTS = {
  checking: "Procurando a sua conta…",
  unreachable: "O servidor do jogo não respondeu, e sem ele não dá para entrar na conta.",
  opening: "Entrando na sala…",
  starting: "Começando a partida…",
  returning: RETURNING,
} as const;

/** The line under the title: what happens now, and what everybody waits for. */
export function describeLobby(status: LobbyStatus, hasCopied: boolean): string {
  switch (status.kind) {
    case "signedOut":
      return status.isInvited
        ? "Um amigo chamou você. Crie uma conta ou entre para jogar."
        : "Crie uma conta ou entre para jogar.";
    case "alone":
      return status.problem ?? "Convide até 3 amigos, ou jogue só.";
    case "waiting":
      return describeWaiting(status, hasCopied);
    default:
      return TEXTS[status.kind];
  }
}

function describeWaiting(
  { seats, you, canStart }: Extract<LobbyStatus, { kind: "waiting" }>,
  hasCopied: boolean,
): string {
  const people = seats.filter(isPresent);
  const me = people.find(({ id }) => id === you);

  if (people.length === 1) {
    return hasCopied
      ? "Convite copiado. Mande para os amigos."
      : "A sala está aberta. Mande o convite para os amigos.";
  }

  if (me !== undefined && !me.isHost && !me.isReady) {
    return "Aperte quando estiver pronto.";
  }

  if (!canStart) {
    return describeMissing(seats);
  }

  if (me?.isHost === true) {
    return "Todos prontos. É só jogar.";
  }

  return "Esperando o líder começar.";
}

/** What the plate over somebody says about them. */
export function describeWaiter(waiter: Waiter, isMe: boolean): string {
  const role = roleOf(waiter);

  return isMe ? `Você, ${role.toLowerCase()}` : role;
}

function roleOf({ isHost, isReady, isAway }: Waiter): string {
  if (isAway) {
    return "Voltando…";
  }

  if (isHost) {
    return "Líder";
  }

  return isReady ? "Pronto" : "Não pronto";
}
