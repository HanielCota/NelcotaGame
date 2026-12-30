import { type PreferenceChange, type Profile, readProfile } from "@nelcota/protocol";

const TIMEOUT_MS = 10_000;

export interface ProfileLine {
  /** Null when the server did not tell it. */
  read: () => Promise<Profile | null>;
  /** False when the server did not keep it. */
  save: (change: PreferenceChange) => Promise<boolean>;
}

/** What the server keeps about who is signed in, which it knows by the cookie of the session. */
export function connectToProfile(address: string): ProfileLine {
  /** Null when it did not work. */
  async function ask(options: RequestInit): Promise<string | null> {
    try {
      const answer = await fetch(address, {
        ...options,
        credentials: "include", // while the game is developed, the server is in another port
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      return answer.ok ? await answer.text() : null;
    } catch (error) {
      console.warn("The server of the profile did not answer.", error); // as without a network

      return null;
    }
  }

  return {
    async read() {
      const answer = await ask({});

      return answer === null ? null : readProfile(answer);
    },
    // The page may close right after a choice, and the request goes on without it.
    save: async (change) =>
      (await ask({ method: "PATCH", body: JSON.stringify(change), keepalive: true })) !== null,
  };
}
