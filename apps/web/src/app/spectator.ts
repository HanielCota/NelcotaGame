import { ME, type ShownFriend, type ShownMatch } from "./match/shown-match";

/** First the person sees their own fall, and the cats that come for them. */
const OWN_FALL_SECONDS = 1.6;

/** A friend who falls stays on the screen until the body stops. */
const FRIEND_FALL_SECONDS = 1.6;

/** From here on, the stick or the keys of who does not walk ask for another friend. */
const TURN = 0.5;

function isWatchable({ action, actionSeconds, isAway }: ShownFriend): boolean {
  return !isAway && (action.kind !== "fallen" || actionSeconds < FRIEND_FALL_SECONDS);
}

/** Chooses which friend is on the screen of who is on the ground. */
export class Spectator {
  private watched: string | null = null;
  /** How many places to move in the list of friends. */
  private asked = 0;
  /** Who fell while walking has to let go before the same key changes the friend. */
  private isHeld = true;

  /** One friend ahead, or one behind. */
  turn(places: 1 | -1): void {
    this.asked += places;
  }

  /** The friend to show now. Null for the own body. The walk goes from -1, the left, to 1. */
  follow(
    { player, friends, hope }: Pick<ShownMatch, "player" | "friends" | "hope">,
    walk: number,
  ): ShownFriend | null {
    const places = this.takeTurn(walk);

    if (player.action.kind !== "fallen") {
      this.watched = null;

      return null;
    }

    const isOwnFall = player.actionSeconds < OWN_FALL_SECONDS || hope.haul?.who === ME;

    if (isOwnFall && this.watched === null && places === 0) {
      return null;
    }

    return this.choose(friends.filter(isWatchable), places);
  }

  /** The same friend, or so many places ahead. Who left, or fell, gives the place to the first one. */
  private choose(watchable: readonly ShownFriend[], places: number): ShownFriend | null {
    const now = watchable.findIndex(({ id }) => id === this.watched);
    const next = now === -1 ? 0 : (now + places + watchable.length) % watchable.length;
    const friend = watchable[next] ?? null;

    this.watched = friend?.id ?? null;

    return friend;
  }

  private takeTurn(walk: number): number {
    const isPressed = Math.abs(walk) > TURN;
    const byWalk = isPressed && !this.isHeld ? Math.sign(walk) : 0;
    const places = Math.sign(this.asked + byWalk);

    this.isHeld = isPressed;
    this.asked = 0;

    return places;
  }
}
