import { type GroundPoint, metersBetween } from "../geometry/shapes";
import type { MatchEvent } from "../match-event";
import { type Phase, PHASE_LOST_SECONDS } from "../phase";
import type { Player } from "../players/player";
import { canRise, isFallen } from "../players/vitals/health";
import { stepsIn } from "../time";
import { ALTAR, altarOf, type Hope } from "./altar";

type Players = ReadonlyMap<string, Player>;

/** Who lost health in this step. A guard that took the whole blow does not count. */
function findHurt(events: readonly MatchEvent[]): Set<string> {
  return new Set(
    events.flatMap((event) =>
      event.kind === "hurt" || event.kind === "drained" ? [event.who] : [],
    ),
  );
}

/** Who has been on the ground for the longest comes back first. */
function findFirstFallen(players: Players): string | null {
  const [first] = [...players]
    .flatMap(([id, player]) =>
      player.action.kind === "fallen" && canRise(player)
        ? [{ id, steps: player.action.steps }]
        : [],
    )
    .toSorted((one, other) => other.steps - one.steps);

  return first?.id ?? null;
}

/** Who may still come back in one try of a phase, and when nobody is left to try. */
export class Rebirths {
  private left: number = ALTAR.rebirthsPerPhase;
  private readonly altar: GroundPoint;
  private readonly losses: number;
  /** For how many steps each person has been on the altar. */
  private vigils = new Map<string, number>();
  /** For how many steps the bosses still keep their wounds. */
  private truceSteps = 0;
  /** Steps since everybody was down. Null while somebody may still help. */
  private lostSteps: number | null = null;

  constructor(phase: Phase, losses = 0) {
    this.altar = altarOf(phase);
    this.losses = losses;
  }

  read(): Hope {
    return {
      rebirthsLeft: this.left,
      vigilSteps: Math.max(0, ...this.vigils.values()),
      canBossesHeal: this.truceSteps === 0,
      isLost: this.lostSteps !== null,
      losses: this.losses,
    };
  }

  /** One step of the wait of the bosses, which only starts to end when nobody is on the ground. */
  holdBosses(players: Players): void {
    const isSomebodyDown = [...players.values()].some(isFallen);

    this.truceSteps = isSomebodyDown
      ? stepsIn(ALTAR.truceSeconds)
      : Math.max(this.truceSteps - 1, 0);
  }

  /** Without friends in the match, who fell does not wait for anybody. */
  canRiseAlone(players: Players): boolean {
    return players.size === 1 && this.left > 0 && this.lostSteps === null;
  }

  spend(): void {
    this.left -= 1;
    this.vigils.clear();
  }

  /** One step of who stands on the altar. Gives who is born again now, or null. */
  keepVigil(players: Players, events: readonly MatchEvent[]): string | null {
    const fallen = this.left > 0 ? findFirstFallen(players) : null;

    if (fallen === null) {
      this.vigils.clear();

      return null;
    }

    const hurt = findHurt(events);

    this.vigils = new Map(
      [...players]
        .filter(([id, player]) => !isFallen(player) && !hurt.has(id) && this.isOnAltar(player))
        .map(([id]) => [id, (this.vigils.get(id) ?? 0) + 1]),
    );

    return this.read().vigilSteps >= stepsIn(ALTAR.vigilSeconds) ? fallen : null;
  }

  /** One step of the watch over everybody. True when it is time for the phase to start again. */
  isOver(players: Players): boolean {
    const isEverybodyDown = players.size > 0 && [...players.values()].every(isFallen);

    if (this.lostSteps === null && (!isEverybodyDown || this.canRiseAlone(players))) {
      return false;
    }

    this.lostSteps = (this.lostSteps ?? 0) + 1;

    return this.lostSteps >= stepsIn(PHASE_LOST_SECONDS);
  }

  private isOnAltar(player: GroundPoint): boolean {
    return metersBetween(this.altar, player) <= ALTAR.radius;
  }
}
