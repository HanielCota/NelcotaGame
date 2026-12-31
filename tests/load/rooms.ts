import { Counter, Trend } from "k6/metrics";
import { WebSocket } from "k6/websockets";

const rooms = Number(__ENV["ROOMS"]);
const format = __ENV["FORMAT"];
const seconds = 10;
const heroes = ["swordswoman", "iceArcher", "vampireMaid", "bonfireMage"];
const players = rooms * heroes.length;
const joined = new Counter("players_in_match");
const completed = new Counter("players_completed");
const sizes = new Trend("state_bytes");
const gaps = new Trend("state_interval_ms", true);
const firstState = new Trend("first_state_ms", true);

export const options = {
  scenarios: {
    fights: { executor: "per-vu-iterations", vus: rooms, iterations: 1, maxDuration: "30s" },
  },
  thresholds: {
    players_in_match: [`count==${players}`],
    players_completed: [`count==${players}`],
    state_interval_ms: ["p(95)<150"],
  },
};

function walk(socket: WebSocket) {
  let frame = 0;

  return setInterval(() => {
    frame += 1;
    const command = {
      walk: { x: Math.cos(frame / 35), z: Math.sin(frame / 35) },
      isSprinting: false,
      target: null,
      lockedOn: null,
      wants: frame % 12 === 0 ? ["swing"] : [],
    };

    if (socket.readyState === 1) {
      socket.send(
        JSON.stringify({ kind: "play", seen: frame * 3, commands: [command, command, command] }),
      );
    }
  }, 50);
}

function waitingRoomReady(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "canStart" in value &&
    value.canStart === true &&
    "seats" in value &&
    Array.isArray(value.seats) &&
    value.seats.length === heroes.length &&
    value.seats.every(Boolean)
  );
}

function lobby(socket: WebSocket, index: number) {
  let starting = false;

  return (text: string) => {
    const message: unknown = JSON.parse(text);

    if (
      typeof message !== "object" ||
      message === null ||
      !("kind" in message) ||
      !("room" in message)
    ) {
      return;
    }

    if (message.kind === "welcome") {
      invite(socket, index, message.room);

      return;
    }

    if (index === 0 && !starting && message.kind === "waiting" && waitingRoomReady(message.room)) {
      starting = true;
      socket.send(JSON.stringify({ kind: "start" }));
    }
  };
}

function invite(socket: WebSocket, index: number, room: unknown): void {
  if (typeof room !== "string") {
    return;
  }

  if (index !== 0) {
    socket.send(JSON.stringify({ kind: "ready", isReady: true }));

    return;
  }

  for (const slot of [1, 2, 3]) {
    connect(slot, room);
  }
}

/** Each VU leads one room. The other three players join using its real invite. */
function connect(index: number, room: string | null): void {
  const url = `ws://127.0.0.1:${__ENV["PORT"]}/match?state=${format}`;
  const socket = new WebSocket(url, null, {
    headers: {
      Origin: "http://127.0.0.1:4180",
      Cookie: `test-player=Bot${__VU}x${index}`,
    },
  });
  const start = Date.now();
  let previous = 0;
  let received = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  const receive = lobby(socket, index);

  socket.binaryType = "arraybuffer";
  socket.onopen = () =>
    socket.send(
      JSON.stringify({
        kind: "join",
        room,
        ticket: null,
        hero: heroes[index],
        place: "ranch",
        isAlone: false,
      }),
    );
  socket.onmessage = (event) => {
    const body = event?.data;

    if (typeof body === "string" && !body.startsWith('{"kind":"state"')) {
      receive(body);

      return;
    }

    if (typeof body !== "string" && !(body instanceof ArrayBuffer)) {
      return;
    }

    if ((typeof body === "string") !== (format === "json")) {
      socket.close();

      return;
    }

    const now = Date.now();

    if (previous === 0) {
      joined.add(1);
      firstState.add(now - start);
      timer = walk(socket);
    }

    if (previous > 0) {
      gaps.add(now - previous);
    }

    previous = now;
    received += 1;
    sizes.add(typeof body === "string" ? body.length : body.byteLength);
  };

  socket.onclose = () => clearInterval(timer);
  setTimeout(() => {
    if (socket.readyState === 1 && received >= seconds * 12) {
      completed.add(1);
    }

    socket.close();
  }, seconds * 1000);
}

export default function fight(): void {
  connect(0, null);
}
