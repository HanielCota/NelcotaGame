import { type JoinMessage, readPageMessage } from "@nelcota/protocol";

import type { Players } from "../accounts/account-players";
import type { Wallets } from "../profiles/wallets";
import type { CloseReason, Goodbye, SocketLink, Visitor } from "../sockets";
import type { Room, Seat } from "./room";
import type { Rooms } from "./rooms";

const JOIN_MILLISECONDS = 10_000;

interface Joined {
  readonly room: Room;
  readonly seat: Seat;
}

interface Parts {
  rooms: Rooms;
  players: Players;
  wallets: Wallets;
}

/** One page that plays in a room, or is about to enter one. */
export class RoomVisitor implements Visitor {
  private readonly rooms: Rooms;
  private readonly players: Players;
  private readonly wallets: Wallets;
  /** The id of the account. */
  private readonly player: string;
  private joinTimer: Timer | undefined;
  private link: SocketLink | null = null;
  private joined: Joined | null = null;

  constructor({ rooms, players, wallets }: Parts, player: string) {
    this.rooms = rooms;
    this.players = players;
    this.wallets = wallets;
    this.player = player;
  }

  open(link: SocketLink): void {
    this.link = link;
    this.joinTimer = setTimeout(() => {
      link.close("notAllowed");
    }, JOIN_MILLISECONDS);
  }

  /** Does what the page asked, or tells that it is not the moment for it. */
  hear(text: string): CloseReason | null {
    const message = readPageMessage(text);
    const { link, joined } = this;

    if (message === null || link === null) {
      return "notAllowed";
    }

    if (message.kind === "join") {
      return this.enter(message, link);
    }

    if (joined === null) {
      return "notAllowed";
    }

    // The page says only that the name changed. What it is now comes from the account.
    if (message.kind === "rename") {
      joined.seat.nickname = this.players.readName(this.player) ?? joined.seat.nickname;

      return null;
    }

    // Who came back by another connection already left this one.
    if (joined.seat.link === link) {
      joined.room.receive(joined.seat, message);
    }

    return null;
  }

  leave(goodbye: Goodbye): void {
    clearTimeout(this.joinTimer);

    if (this.joined === null || this.joined.seat.link !== this.link) {
      return;
    }

    const { room, seat } = this.joined;

    seat.link = null;

    switch (goodbye) {
      case "done":
        room.leave(seat);
        break;
      case "leaving":
        room.closePage(seat);
        break;
      case "lost": // an accident, and the place waits for them
        break;
    }
  }

  private enter(message: JoinMessage, link: SocketLink): CloseReason | null {
    const nickname = this.players.readName(this.player);

    if (this.joined !== null || nickname === null) {
      return "notAllowed";
    }

    clearTimeout(this.joinTimer);
    this.joined = this.findPlace(message, nickname, link);

    if (this.joined === null) {
      return "done"; // there was no room, and the page already knows
    }

    link.send({ kind: "coins", coins: this.wallets.read(this.player) });

    return null;
  }

  /** Finds the room and the place that somebody asked for, or tells why there is none. */
  private findPlace(
    { room: code, ticket, place, hero, isAlone }: JoinMessage,
    nickname: string,
    link: SocketLink,
  ): Joined | null {
    const { rooms, player } = this;
    const room = code === null ? rooms.open(isAlone) : rooms.find(code);

    if (room === null || room === undefined) {
      link.send({ kind: "refused", reason: code === null ? "serverFull" : "noRoom" });

      return null;
    }

    const seat =
      (ticket === null ? null : room.comeBack({ ticket, player }, link)) ??
      room.enter({ player, place, hero, nickname }, link);

    if (seat === null) {
      link.send({ kind: "refused", reason: "roomFull" });

      return null;
    }

    seat.nickname = nickname; // who comes back may have changed it while the connection was down

    return { room, seat };
  }
}
