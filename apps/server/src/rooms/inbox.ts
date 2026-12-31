import { type Command, STANDING, stepsIn, type Want } from "@nelcota/game";

/** More than this waiting is only delay, so the oldest ones are done at once. */
const MAX_WAITING = 6;

/** Without news for this long, a person stops instead of running into a wall forever. */
const SILENT_STEPS = stepsIn(0.25);

/** How long a page has to be late before its next commands are taken as new ones. */
const PATIENCE_STEPS = stepsIn(0.5);

/** What a page asked, and the step of the match that it was drawing. */
interface SeenCommand {
  readonly command: Command;
  readonly seen: number;
}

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
  /** The step of the match that the page was drawing in the last command. Null before the first one. */
  seen: number | null = null;
  /** The friend that they asked to follow while they are on the ground. */
  watching: string | null = null;
  private waiting: SeenCommand[] = [];
  private held: Command = STANDING;
  private readonly wants = new Set<Want>();
  private silentSteps = SILENT_STEPS;
  private watchedSteps = 0;
  private leastEarly = 0;

  /** Nothing arrived for so long that the page is stopped, or gone. */
  get isSilent(): boolean {
    return this.silentSteps > SILENT_STEPS;
  }

  add(commands: readonly Command[], seen: number): void {
    this.silentSteps = 0;

    for (const command of commands) {
      if (this.early === 0) {
        this.waiting.push({ command, seen });
        continue;
      }

      this.early -= 1;
      this.finish({ command, seen });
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

    const wants = [...this.wants];

    this.wants.clear();

    return { ...this.held, wants };
  }

  private finishNext(): boolean {
    const next = this.waiting.shift();

    if (next === undefined) {
      return false;
    }

    this.finish(next);

    return true;
  }

  private finish({ command, seen }: SeenCommand): void {
    this.held = command;
    this.seen = seen;

    for (const want of command.wants) {
      this.wants.add(want);
    }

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
