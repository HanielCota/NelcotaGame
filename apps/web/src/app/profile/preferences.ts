import { type PreferenceChange, type Preferences, readPreferences } from "@nelcota/protocol";

import type { ProfileLine } from "../../network/profile";

/** If the server keeps what is chosen: it does, it did not answer, or nobody is signed in. */
export type Keeping = "kept" | "lost" | "signedOut";

type Follower = (preferences: Preferences, keeping: Keeping) => void;

/** The choices of one account that the server did not keep yet. */
interface Unsaved {
  change: PreferenceChange;
  readonly saving: Set<PreferenceChange>;
  queued: boolean;
}

/** What the person of this page chose. It lives in the server, and here only while the page is open. */
export class PreferenceDesk {
  /** Null for each thing that they never chose. */
  now: Preferences = readPreferences();
  private readonly save: ProfileLine["save"];
  private readonly followers: Follower[] = [];
  private keeping: Keeping = "signedOut";
  /** Null while nobody is signed in. Another account has another one. */
  private unsaved: Unsaved | null = null;

  constructor({ save }: Pick<ProfileLine, "save">) {
    this.save = save;
  }

  /** Hears how everything is now, and again after each change. */
  follow(follower: Follower): void {
    this.followers.push(follower);
    follower(this.now, this.keeping);
  }

  /** Who has just signed in finds what they chose, wherever it was. */
  signIn(preferences: Preferences): void {
    this.unsaved = { change: {}, saving: new Set(), queued: false };
    this.tell(preferences, "kept");
  }

  /** The next person of this page does not find the choices of the last one. */
  signOut(): void {
    this.unsaved = null;
    this.tell(readPreferences(), "signedOut");
  }

  /** It counts at once, and the server hears it right after. */
  change(change: PreferenceChange): void {
    const { unsaved } = this;

    this.tell({ ...this.now, ...change }, this.keeping);

    if (unsaved === null || unsaved !== this.unsaved) {
      return;
    }

    unsaved.change = { ...unsaved.change, ...change };
    unsaved.queued = true;

    if (unsaved.saving.size === 0) {
      this.keep(unsaved).catch(console.error);
    }
  }

  /** A hidden page may close. Flush independent fields immediately, preserving order per field. */
  async leave(): Promise<void> {
    const { unsaved } = this;

    if (unsaved === null || Object.keys(unsaved.change).length === 0) {
      return;
    }

    const busy = new Set([...unsaved.saving].flatMap((change) => Object.keys(change)));
    const fields = Object.entries(unsaved.change);
    const free = fields.filter(([field]) => !busy.has(field));

    if (free.length > 0) {
      const waiting = fields.filter(([field]) => busy.has(field));

      unsaved.change = Object.fromEntries(free);
      await this.keep(unsaved, Object.fromEntries(waiting));
    }
  }

  /** One change after the other, or an old choice could arrive last. What fails goes with the next one. */
  private async keep(unsaved: Unsaved, waiting: PreferenceChange = {}): Promise<void> {
    const { change } = unsaved;

    unsaved.change = waiting;
    unsaved.queued = Object.keys(waiting).length > 0;
    unsaved.saving.add(change);

    let isKept = false;

    try {
      isKept = await this.save(change);
    } catch (error) {
      console.error(error);
    } finally {
      unsaved.saving.delete(change);
    }

    if (unsaved !== this.unsaved) {
      return;
    }

    if (!isKept) {
      unsaved.change = { ...change, ...unsaved.change };
    }

    if (unsaved.saving.size > 0) {
      return;
    }

    if (unsaved.queued) {
      await this.keep(unsaved);

      return;
    }

    this.tell(this.now, Object.keys(unsaved.change).length === 0 ? "kept" : "lost");
  }

  private tell(preferences: Preferences, keeping: Keeping): void {
    this.now = preferences;
    this.keeping = keeping;

    for (const follower of this.followers) {
      follower(preferences, keeping);
    }
  }
}
