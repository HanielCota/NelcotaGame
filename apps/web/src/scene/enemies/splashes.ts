import { ENEMIES, type MatchEvent } from "@nelcota/game";

import { BURSTS } from "../effects/burst-kinds";
import type { Burst, Splash } from "../effects/bursts";
import { isBoss, type ModelName, modelOf, sizeOf } from "./enemy-looks";
import type { ShownEnemy } from "./stance";

const JUICES: Record<ModelName, Burst> = { cashew: BURSTS.juice, greenNut: BURSTS.greenJuice };

/** The leaper raises the dust. The nut that was thrown breaks. */
const BLASTS: Record<ModelName, Splash[]> = {
  cashew: [
    { burst: BURSTS.spinDust, height: 0.15 },
    { burst: BURSTS.startLeaves, height: 0.2 },
  ],
  greenNut: [
    { burst: BURSTS.shell, height: 0.2 },
    { burst: BURSTS.startDust, height: 0.12 },
  ],
};

/** What is added when a mini boss is the one that falls or roars. */
const QUAKE: Splash[] = [
  { burst: BURSTS.skyDust, height: 0.25 },
  { burst: BURSTS.manyLeaves, height: 0.3 },
];

/** The whole body of a bomb goes away in fire. */
const EXPLOSION: Splash[] = [
  { burst: BURSTS.flames, height: 0.7 },
  { burst: BURSTS.embers, height: 0.6 },
  { burst: BURSTS.skyDust, height: 0.2 },
  { burst: BURSTS.shell, height: 0.8 },
];

const BODY_HEIGHT = 0.8;

function splashesOfBlast({ kind }: ShownEnemy): Splash[] {
  if (ENEMIES[kind].explodes) {
    return EXPLOSION;
  }

  const model = modelOf(kind);

  // Many nuts of the queen fall at once, and so much dust would hide the next marks.
  return isBoss(kind) && model === "cashew" ? [...BLASTS[model], ...QUAKE] : BLASTS[model];
}

/** What flies when something happens to an enemy, or because of it. */
export function splashesOf(event: MatchEvent, enemy: ShownEnemy): Splash[] {
  const middle = enemy.height + BODY_HEIGHT * sizeOf(enemy.kind);
  const juice = JUICES[modelOf(enemy.kind)];

  switch (event.kind) {
    case "branchShaken":
      return [{ burst: BURSTS.manyLeaves, height: event.height }];
    case "enemyLanded":
      return [{ burst: BURSTS.startDust, height: 0.15 }];
    case "blast":
      return splashesOfBlast(enemy);
    case "enraged":
      return QUAKE;
    case "hit":
      return [{ burst: juice, height: middle }];
    case "defeated":
      return [
        { burst: juice, height: middle },
        { burst: BURSTS.shell, height: middle },
        { burst: BURSTS.manyLeaves, height: middle },
        ...(isBoss(enemy.kind) ? QUAKE : []),
      ];
    default:
      return [];
  }
}
