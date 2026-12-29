import { SWORDSWOMAN } from "./hero-looks";

/** What tells who somebody of the room is. */
export interface Named {
  readonly id: string;
  /** Null when they did not choose one. */
  readonly nickname: string | null;
}

/** What people call somebody of the room. The number at the end of the id is their place in it. */
export function nameOfPlayer({ id, nickname }: Named): string {
  if (nickname !== null) {
    return nickname;
  }

  const place = Number(id.split("-").at(-1));

  return Number.isInteger(place) && place > 0 ? `${SWORDSWOMAN.role} ${place}` : SWORDSWOMAN.role;
}

/** The same during a match, where the connection of a friend may fall. */
export function nameOfFriend(friend: Named & { readonly isAway: boolean }): string {
  return friend.isAway ? `${nameOfPlayer(friend)} (voltando…)` : nameOfPlayer(friend);
}
