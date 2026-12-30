import { type Command, STANDING, stepsIn, type Want } from "@nelcota/game";

/** More than this waiting is only delay, so the oldest ones are done at once. */
const MAX_WAITING = 6;

/** Without news for this long, a person stops instead of running into a wall forever. */
const SILENT_STEPS = stepsIn(0.25);

/** How long a page has to be late before its next commands are taken as new ones. */
const PATIENCE_STEPS = stepsIn(0.5);

/**
 * The commands of one person, one for each step. The network brings them unevenly: when one is late
 * the match does not wait, and guesses that it repeats the walk of the last one. When it arrives, its
 * walk is already in the past, but what it asked for still counts.
 */
export class Inbox {
  /** How many commands are over. The page forgets them. */
  done = 0;
  /** How many commands were guessed and did not arrive yet. */
  early = 0;
  private waiting: Command[] = [];
  private held: Command = STANDING;
  private wants: Want[] = [];
  private silentSteps = SILENT_STEPS;
  private watchedSteps = 0;
  private leastEarly = 0;

  /** Nothing arrived for so long that the page is stopped, or gone. */
  get isSilent(): boolean {
    return this.silentSteps > SILENT_STEPS;
  }

  add(commands: readonly Command[]): void {
    this.silentSteps = 0;

    for (const command of commands) {
      if (this.early === 0) {
        this.waiting.push(command);
        continue;
      }

      this.early -= 1;
      this.finish(command);
    }

    while (this.waiting.length > MAX_WAITING) {
      this.finishNext();
    }
  }

  /** What the person does in this step. */
  take(): Command {
    if (!this.finishNext()) {
      this.guess();
    }

    this.forgive();

    const { held, wants } = this;

    this.wants = [];

    return { ...held, wants };
  }

  private finishNext(): boolean {
    const command = this.waiting.shift();

    if (command === undefined) {
      return false;
    }

    this.finish(command);

    return true;
  }

  private finish(command: Command): void {
    this.held = command;
    this.wants.push(...command.wants);
    this.done += 1;
  }

  private guess(): void {
    this.silentSteps += 1;

    if (this.silentSteps > SILENT_STEPS) {
      this.held = STANDING;
      this.early = 0;

      return;
    }

    this.early += 1;
  }

  /**
   * After a pause of the page, its commands would be late forever. What was missing during the whole
   * watch never comes, so it is forgotten.
   */
  private forgive(): void {
    this.leastEarly = Math.min(this.leastEarly, this.early);
    this.watchedSteps += 1;

    if (this.watchedSteps >= PATIENCE_STEPS) {
      this.early -= this.leastEarly;
      this.leastEarly = this.early;
      this.watchedSteps = 0;
    }
  }
}
