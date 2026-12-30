/** Somebody in the window of the friends. */
export interface ShownContact {
  readonly id: string;
  readonly name: string;
  readonly username: string;
  readonly state: "asking" | "asked" | "offline" | "online" | "gathering" | "playing";
  /** Waits for the person of this page in a room. */
  readonly isCalling: boolean;
}

const STATES: Readonly<Record<ShownContact["state"], string>> = {
  asking: "quer ser seu amigo",
  asked: "ainda não respondeu",
  offline: "fora do jogo",
  online: "online",
  gathering: "em uma sala",
  playing: "jogando",
};

/** Who waits for an answer comes first, and then who can play now. */
const ORDER: readonly ShownContact["state"][] = [
  "asking",
  "gathering",
  "playing",
  "online",
  "asked",
  "offline",
];

const PRESENT: ReadonlySet<ShownContact["state"]> = new Set(["online", "gathering", "playing"]);

export function describeContact({ state, isCalling }: ShownContact): string {
  return isCalling ? "chamou você para jogar" : STATES[state];
}

function placeOf({ state, isCalling }: ShownContact): number {
  return isCalling ? -1 : ORDER.indexOf(state);
}

export function sortContacts(contacts: readonly ShownContact[]): ShownContact[] {
  return contacts.toSorted((one, other) => {
    const distance = placeOf(one) - placeOf(other);

    return distance === 0 ? one.name.localeCompare(other.name, "pt-BR") : distance;
  });
}

/** How many friends have the game open now. */
export function countPresent(contacts: readonly ShownContact[]): number {
  return contacts.filter(({ state }) => PRESENT.has(state)).length;
}

/** How many people wait for an answer. Empty when nobody does. */
export function describeAsking(count: number): string {
  if (count === 0) {
    return "";
  }

  return count === 1 ? "1 pedido de amizade" : `${count} pedidos de amizade`;
}
