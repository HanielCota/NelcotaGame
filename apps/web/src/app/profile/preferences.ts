import { type PreferenceChange, type Preferences, readPreferences } from "@nelcota/protocol";

import type { ProfileLine } from "../../network/profile";

/** If the server keeps what is chosen: it does, it did not answer, or nobody is signed in. */
export type Keeping = "kept" | "lost" | "signedOut";

type Follower = (preferences: Preferences, keeping: Keeping) => void;

/** The choices of one account that the server did not keep yet. */
interface Unsaved {
  change: PreferenceChange;
  isSaving: boolean;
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
    this.unsaved = { change: {}, isSaving: false };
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

    if (unsaved === null) {
      return;
    }

    unsaved.change = { ...unsaved.change, ...change };

    if (!unsaved.isSaving) {
      this.keep(unsaved).catch(console.error);
    }
  }

  /** The page is closing, so what waits for its turn goes now. */
  async leave(): Promise<void> {
    const { unsaved } = this;

    if (unsaved === null || Object.keys(unsaved.change).length === 0) {
      return;
    }

    const { change } = unsaved;

    unsaved.change = {};

    // Only a page that did not close hears the answer.
    if (!(await this.save(change))) {
      unsaved.change = { ...change, ...unsaved.change };
    }
  }

  /** One change after the other, or an old choice could arrive last. What fails goes with the next one. */
  private async keep(unsaved: Unsaved): Promise<void> {
    const { change } = unsaved;

    unsaved.change = {};
    unsaved.isSaving = true;

    const isKept = await this.save(change);

    unsaved.isSaving = false;

    if (!isKept) {
      unsaved.change = { ...change, ...unsaved.change };
    }

    // Meanwhile somebody else may have signed in.
    if (unsaved === this.unsaved) {
      this.tell(this.now, isKept ? "kept" : "lost");
    }

    if (isKept && Object.keys(unsaved.change).length > 0) {
      await this.keep(unsaved);
    }
  }

  private tell(preferences: Preferences, keeping: Keeping): void {
    this.now = preferences;
    this.keeping = keeping;

    for (const follower of this.followers) {
      follower(preferences, keeping);
    }
  }
}
