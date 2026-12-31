import { type GroundPoint, metersBetween } from "../geometry/shapes";
import type { MatchEvent } from "../match-event";
import { type Phase, PHASE_LOST_SECONDS } from "../phase";
import type { Player } from "../players/player";
import { isFallen } from "../players/vitals/health";
import { stepsIn } from "../time";
import { findLying, Haulers } from "./haul";
import { type Care, hearthOf, type Hope, REBIRTH } from "./hearth";

type Players = ReadonlyMap<string, Player>;

/** Who lost health in this step. A guard that took the whole blow does not count. */
function findHurt(events: readonly MatchEvent[]): Set<string> {
  return new Set(
    events.flatMap((event) =>
      event.kind === "hurt" || event.kind === "drained" ? [event.who] : [],
    ),
  );
}

/** Who may still come back in one try of a phase, and when nobody is left to try. */
export class Rebirths {
  private left: number = REBIRTH.perPhase;
  private readonly hearth: GroundPoint;
  private readonly haulers: Haulers;
  /** Who each person has been staying with, by the name of who stays. */
  private vigils = new Map<string, Care>();
  /** For how many steps the bosses still keep their wounds. */
  private truceSteps = 0;
  /** Steps since everybody was down. Null while somebody may still help. */
  private lostSteps: number | null = null;

  constructor(
    phase: Phase,
    private readonly losses = 0,
  ) {
    this.hearth = hearthOf(phase);
    this.haulers = new Haulers(this.hearth);
  }

  read(): Hope {
    const [vigil = null] = [...this.vigils.values()].toSorted(
      (one, other) => other.steps - one.steps,
    );

    return {
      rebirthsLeft: this.left,
      haul: this.haulers.now,
      vigil,
      canBossesHeal: this.truceSteps === 0,
      isLost: this.lostSteps !== null,
      losses: this.losses,
    };
  }

  /** One step of the wait of the bosses, which only starts to end when nobody is on the ground. */
  holdBosses(players: Players): void {
    const isSomebodyDown = [...players.values()].some(isFallen);

    this.truceSteps = isSomebodyDown
      ? stepsIn(REBIRTH.truceSeconds)
      : Math.max(this.truceSteps - 1, 0);
  }

  spend(who: string): void {
    this.left -= 1;
    this.vigils = new Map([...this.vigils].filter(([, vigil]) => vigil.who !== who));
  }

  /** One step of who carries the bodies, which moves them, and of who stays with them. Gives who stands now. */
  step(players: Map<string, Player>, events: readonly MatchEvent[]): string | null {
    this.haulers.step(players);

    if (this.left === 0) {
      this.vigils.clear();

      return null;
    }

    const lying = findLying(players, this.hearth, this.haulers.now);

    if (this.canRiseAlone(players)) {
      return lying[0]?.[0] ?? null;
    }

    this.keepVigils(players, lying, findHurt(events));

    const { vigil } = this.read();

    return vigil !== null && vigil.steps >= stepsIn(REBIRTH.vigilSeconds) ? vigil.who : null;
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

  /** Without friends in the match, who fell does not wait for anybody. */
  private canRiseAlone(players: Players): boolean {
    return players.size === 1 && this.left > 0 && this.lostSteps === null;
  }

  /** Who stays beside two bodies helps the one who fell first. */
  private keepVigils(
    players: Players,
    lying: readonly (readonly [id: string, body: Player])[],
    hurt: ReadonlySet<string>,
  ): void {
    const before = this.vigils;

    this.vigils = new Map();

    for (const [id, player] of players) {
      const helped = lying.find(([, body]) => metersBetween(body, player) <= REBIRTH.reach);

      if (helped === undefined || isFallen(player) || hurt.has(id)) {
        continue;
      }

      const [who] = helped;
      const vigil = before.get(id);

      this.vigils.set(id, { who, steps: vigil?.who === who ? vigil.steps + 1 : 1 });
    }
  }
}
