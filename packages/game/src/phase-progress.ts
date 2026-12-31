import { findBoss, isLastBoss, ROSTERS } from "./enemies/bosses";
import type { BossKind, EnemyKind } from "./enemies/traits";
import {
  type Finale,
  type FinaleStage,
  isFinaleOver,
  startFinale,
  stepFinale,
} from "./finale/finale";
import type { GroundPoint } from "./geometry/shapes";
import { nextPhase, type Phase, PHASE_REST_SECONDS } from "./phase";
import { stepsIn } from "./time";

/** How far a match is from the end of its phase. */
export class PhaseProgress {
  readonly phase: Phase;
  /** Each boss counts once for everybody, even after it comes back. */
  defeatedBosses: readonly BossKind[] = [];
  /** Steps since the last boss was defeated. */
  private restedSteps = 0;
  /** Only the last phase has one. */
  finale: Finale | null;
  private hasOpened = false;

  constructor(phase: Phase, losses = 0) {
    this.phase = phase;
    this.finale = startFinale(phase, losses);
  }

  /** Nobody takes the phase away from who defeated its last boss. */
  get hasFallenLast(): boolean {
    return this.defeatedBosses.some(isLastBoss);
  }

  /** His tree has grown, and everybody already saw it. */
  get isWon(): boolean {
    return this.finale !== null && isFinaleOver(this.finale);
  }

  /** The last king of the match fell, and there is nobody left to fight. */
  get isDecided(): boolean {
    return nextPhase(this.phase) === null && this.hasFallenLast;
  }

  /** True when this one was missing, and the king has nobody else to wait for. */
  count(enemy: EnemyKind): boolean {
    const boss = findBoss(enemy);

    if (boss === null || this.defeatedBosses.includes(boss)) {
      return false;
    }

    this.defeatedBosses = [...this.defeatedBosses, boss];

    return ROSTERS[this.phase].minis.every((mini) => this.defeatedBosses.includes(mini));
  }

  /** One step of the last phase, which goes on with who is on their feet. Gives the stage that has just opened. */
  stepFinale(people: readonly GroundPoint[]): FinaleStage | null {
    const before = this.finale;

    if (before === null) {
      return null;
    }

    this.finale = stepFinale(before, { people, isBossDefeated: this.hasFallenLast });

    // Who starts at the waking has no other stage before it.
    const isNew = this.finale.stage !== before.stage || !this.hasOpened;

    this.hasOpened = true;

    return isNew ? this.finale.stage : null;
  }

  /** Lets one step pass. Gives the next phase when it is time for it, and null until then. */
  step(): Phase | null {
    if (!this.hasFallenLast) {
      return null;
    }

    const next = nextPhase(this.phase);

    this.restedSteps += 1;

    return this.restedSteps >= stepsIn(PHASE_REST_SECONDS) ? next : null;
  }
}
