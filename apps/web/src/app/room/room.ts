import { type MatchState, MAX_PLAYERS, readRoomCode, type Welcome } from "@nelcota/protocol";

import { nameOfPlayer } from "../hud/friends/friend-names";
import { createFriendsPanel, RETURNING, type RoomStatus } from "../hud/friends/friends-panel";
import { findPart, setText } from "../hud/page";
import { type Connection, connectToRoom, type Ending } from "../network/connection";
import { findServer } from "../network/server-address";
import { playLocalMatch } from "./match/local-match";
import { OnlineMatch } from "./match/online-match";
import type { PlayedMatch } from "./match/shown-match";
import { readPlaceOfAddress } from "./place-links";

/** The part of the address that invites somebody to a room. */
const ROOM_PARAMETER = "sala";

const BAD_INVITE = "Este convite não está completo. Peça o endereço de novo ou crie uma sala.";

const PROBLEMS: Record<Ending, string> = {
  noRoom: "Esta sala não existe mais. Crie outra e mande o novo convite.",
  roomFull: `Esta sala está cheia. Cabem ${MAX_PLAYERS} pessoas.`,
  serverFull: "O servidor está cheio agora. Tente de novo daqui a pouco.",
  unreachable: "O servidor do jogo não respondeu. Tente de novo daqui a pouco.",
  lost: "A sala fechou ou a conexão não voltou. Você está jogando só.",
};

function writeRoomInAddress(room: string | null): string {
  const address = new URL(location.href);

  address.searchParams.delete(ROOM_PARAMETER);

  if (room !== null) {
    address.searchParams.set(ROOM_PARAMETER, room);
  }

  history.replaceState(null, "", address);
  address.hash = ""; // the place where this person is does not matter to who is invited

  return address.href;
}

/** Everything about playing with others: the window, the address and the match of the room. */
class FriendsRoom {
  private readonly play: (match: PlayedMatch) => void;
  private readonly showPanel: (status: RoomStatus) => void;
  private readonly title = findPart("hero-name");
  private readonly status = findPart("status");
  private connection: Connection | null = null;
  private match: OnlineMatch | null = null;
  private you = "";
  private invite = "";
  private people = 0;

  constructor(play: (match: PlayedMatch) => void) {
    this.play = play;
    this.showPanel = createFriendsPanel({
      onOpen: () => {
        this.enter(null);
      },
      onLeave: () => {
        this.connection?.leave();
        this.playAlone(null);
      },
    });
  }

  /** Goes to the room of the address, if somebody was invited to one. */
  followInvite(): void {
    const invite = new URLSearchParams(location.search).get(ROOM_PARAMETER);

    if (invite === null) {
      this.showPanel({ kind: "alone", problem: null });

      return;
    }

    const room = readRoomCode(invite);

    if (room === null) {
      writeRoomInAddress(null);
      this.showPanel({ kind: "alone", problem: BAD_INVITE });

      return;
    }

    this.enter(room);
  }

  private enter(room: string | null): void {
    this.showPanel({ kind: "opening" });
    this.connection = connectToRoom(
      findServer(location),
      { room, place: readPlaceOfAddress() ?? "ranch" },
      {
        onWelcome: (welcome) => {
          this.settle(welcome);
        },
        onState: (state) => {
          this.receive(state);
        },
        onTrouble: () => {
          this.showPanel({ kind: "returning" });
          setText(this.status, RETURNING);
        },
        onEnd: (ending) => {
          this.playAlone(ending);
        },
      },
    );
  }

  private settle({ room, you }: Welcome): void {
    this.you = you;
    this.people = 0; // the next state tells who is here
    this.invite = writeRoomInAddress(room);
    this.match?.restart(you);
    setText(this.status, "");
    setText(this.title, nameOfPlayer(you));
  }

  private receive(state: MatchState): void {
    const people = state.friends.length + 1;

    if (people !== this.people) {
      this.people = people;
      this.showPanel({ kind: "together", invite: this.invite, people, most: MAX_PLAYERS });
    }

    if (this.match !== null) {
      this.match.receive(state);

      return;
    }

    this.match = new OnlineMatch(state, this.you, (message) => {
      this.connection?.send(message);
    });
    this.play(this.match);
  }

  private playAlone(ending: Ending | null): void {
    const wasTogether = this.match !== null;

    this.connection = null;
    this.match = null;
    writeRoomInAddress(null);
    setText(this.status, "");
    setText(this.title, nameOfPlayer(""));
    this.showPanel({ kind: "alone", problem: ending === null ? null : PROBLEMS[ending] });

    if (wasTogether) {
      this.play(playLocalMatch(readPlaceOfAddress() ?? "ranch"));
    }
  }
}

/** Lets people play together. `play` receives the match to draw each time that it is another one. */
export function followFriends(play: (match: PlayedMatch) => void): void {
  new FriendsRoom(play).followInvite();
}
