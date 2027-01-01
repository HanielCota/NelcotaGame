import {
  type AttackKind,
  ATTACKS,
  type BossPart,
  ENEMIES,
  type EnemyKind,
  type GroundPoint,
  type MatchEvent,
  middleOf,
  pointAhead,
  type Shape,
} from "@nelcota/game";

import { BURSTS } from "../../effects/burst-kinds";
import type { Burst, Splash } from "../../effects/bursts";
import { isBoss, type ModelName, modelOf, sizeOf } from "../enemy-looks";
import type { ShownEnemy } from "../stance";

type EventOf<Kind extends MatchEvent["kind"]> = Extract<MatchEvent, { kind: Kind }>;

/** Pieces that fly from one place because of an enemy. */
export type PlacedSplash = Splash & GroundPoint;

/** What leaves the body with a blow. */
const JUICES: Record<ModelName, Burst> = {
  cashew: BURSTS.juice,
  greenNut: BURSTS.greenJuice,
  stoneCashew: BURSTS.chips,
  mudCashew: BURSTS.mud,
  goldCashew: BURSTS.juice,
  queenNut: BURSTS.greenJuice,
  crabCashew: BURSTS.juice,
  cactusCashew: BURSTS.greenJuice,
  kingCashew: BURSTS.juice,
  coconutKing: BURSTS.shell,
  fireSerpent: BURSTS.embers,
  cajuBravo: BURSTS.juice,
};

/** What jumps out of the ground where an attack of each one lands. */
const PIECES: Record<EnemyKind, Splash[]> = {
  cashew: [
    { burst: BURSTS.spinDust, height: 0.15 },
    { burst: BURSTS.startLeaves, height: 0.2 },
  ],
  greenNut: [
    { burst: BURSTS.shell, height: 0.2 },
    { burst: BURSTS.startDust, height: 0.12 },
  ],
  bombCashew: [],
  shieldCashew: [{ burst: BURSTS.startDust, height: 0.15 }],
  rollerCashew: [{ burst: BURSTS.spinDust, height: 0.15 }],
  thornNut: [{ burst: BURSTS.thorns, height: 0.2 }],
  healerNut: [
    { burst: BURSTS.shell, height: 0.2 },
    { burst: BURSTS.startDust, height: 0.12 },
  ],
  stoneCashew: [
    { burst: BURSTS.rocks, height: 0.2 },
    { burst: BURSTS.fewDust, height: 0.15 },
  ],
  mudCashew: [{ burst: BURSTS.mud, height: 0.2 }],
  goldCashew: [{ burst: BURSTS.coins, height: 0.3 }],
  queenNut: [{ burst: BURSTS.thorns, height: 0.25 }],
  crabCashew: [{ burst: BURSTS.bubbles, height: 0.25 }],
  cactusCashew: [{ burst: BURSTS.thorns, height: 0.25 }],
  kingCashew: [
    { burst: BURSTS.redLeaves, height: 0.25 },
    { burst: BURSTS.fewDust, height: 0.15 },
  ],
  coconutKing: [
    { burst: BURSTS.sand, height: 0.2 },
    { burst: BURSTS.shell, height: 0.3 },
  ],
  fireSerpent: [
    { burst: BURSTS.flames, height: 0.3 },
    { burst: BURSTS.embers, height: 0.4 },
  ],
  cajuBravo: [{ burst: BURSTS.redLeaves, height: 0.25 }],
};

/** He learned each part of his fight from one of the kings. */
const TEACHERS: Readonly<Record<BossPart, EnemyKind>> = {
  1: "kingCashew",
  2: "coconutKing",
  3: "fireSerpent",
};

/** What is added when a whole boss falls or roars. */
const QUAKE: Splash[] = [
  { burst: BURSTS.skyDust, height: 0.25 },
  { burst: BURSTS.manyLeaves, height: 0.3 },
];

const FALLS: ReadonlySet<AttackKind> = new Set([
  "quake",
  "rockCall",
  "shockwave",
  "bellyHops",
  "mudFrenzy",
  "meteor",
  "royalQuake",
  "royalLeap",
  "sandQuake",
  "coconutCrush",
  "fireDive",
  "wildFists",
  "wildCoils",
]);

/** When the mud bursts, each place throws one column, and not pieces along its border. */
const GEYSER: Splash[] = [
  { burst: BURSTS.geyser, height: 0.2 },
  { burst: BURSTS.mud, height: 0.3 },
];

const EXPLOSION: Splash[] = [
  { burst: BURSTS.flames, height: 0.7 },
  { burst: BURSTS.embers, height: 0.6 },
  { burst: BURSTS.skyDust, height: 0.2 },
  { burst: BURSTS.shell, height: 0.8 },
];

const MINE_BLAST: Splash[] = [
  { burst: BURSTS.flames, height: 0.4 },
  { burst: BURSTS.shell, height: 0.4 },
];

/** What always flies in the same way when this happens. */
const PLAIN_PIECES = {
  enemyLanded: [{ burst: BURSTS.startDust, height: 0.15 }],
  enraged: QUAKE,
  rockBroken: [
    { burst: BURSTS.rocks, height: 0.9 },
    { burst: BURSTS.chips, height: 0.6 },
    { burst: BURSTS.fewDust, height: 0.3 },
  ],
} as const satisfies Partial<Record<MatchEvent["kind"], readonly Splash[]>>;

const BODY_HEIGHT = 0.8;

/** From one splash to the next inside a big shape, in meters, and the most that one shape has. */
const SPREAD_METERS = 2.2;
const MOST_PLACES = 7;

/** Some places that cover a shape, so what flies tells how big the blow was. */
export function placesIn(shape: Shape): GroundPoint[] {
  if (shape.kind === "lane") {
    const count = Math.min(Math.ceil(shape.meters / SPREAD_METERS), MOST_PLACES);

    return Array.from({ length: count }, (_, index) =>
      pointAhead(shape, shape.heading, ((index + 0.5) / count) * shape.meters),
    );
  }

  const middle = (shape.inner + shape.radius) / 2;

  if (shape.inner === 0 && shape.radius < SPREAD_METERS) {
    return [{ x: shape.x, z: shape.z }];
  }

  const around = middle * shape.halfAngle * 2;
  const count = Math.min(Math.max(Math.ceil(around / SPREAD_METERS), 1), MOST_PLACES);

  return Array.from({ length: count }, (_, index) =>
    pointAhead(
      shape,
      shape.heading + ((index + 0.5) / count) * shape.halfAngle * 2 - shape.halfAngle,
      middle,
    ),
  );
}

function put(splashes: readonly Splash[], { x, z }: GroundPoint): PlacedSplash[] {
  return splashes.map((splash) => ({ ...splash, x, z }));
}

function splashesOfBlast(
  { attack, shape, x, z }: EventOf<"blast">,
  { kind, part }: Pick<ShownEnemy, "kind" | "part">,
) {
  const { explodes, isRooted } = ENEMIES[kind];

  if (attack === null) {
    return put(MINE_BLAST, { x, z });
  }

  if (explodes) {
    return put(EXPLOSION, { x, z });
  }

  if (isGeyser(attack)) {
    return put(GEYSER, middleOf(shape));
  }

  return [
    ...placesIn(shape).flatMap((place) => put(PIECES[isRooted ? TEACHERS[part] : kind], place)),
    ...(FALLS.has(attack) ? put(QUAKE, { x, z }) : []),
  ];
}

/** If this attack is the mud that bursts. */
function isGeyser(attack: AttackKind): boolean {
  return "needsMud" in ATTACKS[attack];
}

/** If the ground shakes under everybody around. */
export function isGroundShaking(event: MatchEvent): boolean {
  return (
    event.kind === "enraged" ||
    (event.kind === "blast" &&
      event.attack !== null &&
      (FALLS.has(event.attack) || isGeyser(event.attack)))
  );
}

function isPlain(event: MatchEvent): event is EventOf<keyof typeof PLAIN_PIECES> {
  return Object.hasOwn(PLAIN_PIECES, event.kind);
}

/** What flies when something happens to an enemy, or because of it. */
export function splashesOf(event: MatchEvent, enemy: ShownEnemy): PlacedSplash[] {
  const middle = enemy.height + BODY_HEIGHT * sizeOf(enemy.kind);
  const juice = JUICES[modelOf(enemy.kind)];

  if (isPlain(event)) {
    return put(PLAIN_PIECES[event.kind], event);
  }

  switch (event.kind) {
    case "branchShaken":
      return put([{ burst: BURSTS.manyLeaves, height: event.height }], event);
    case "blast":
      return splashesOfBlast(event, enemy);
    case "hit":
      return put([{ burst: juice, height: middle }], event);
    case "blocked":
      return put([{ burst: BURSTS.guardSparks, height: middle }], event);
    case "mended":
      return put([{ burst: BURSTS.mend, height: middle }], event);
    case "defeated":
      return put(
        [
          { burst: juice, height: middle },
          { burst: BURSTS.shell, height: middle },
          { burst: BURSTS.manyLeaves, height: middle },
          ...(isBoss(enemy.kind) ? QUAKE : []),
        ],
        event,
      );
    default:
      return [];
  }
}
