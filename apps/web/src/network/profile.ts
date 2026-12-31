import {
  EXPECTED_ACCOUNT,
  type PreferenceChange,
  type Profile,
  PROFILE_PATH,
  readProfile,
  SHOP_PATH,
  type ShopOrder,
  type UpgradeOrder,
  UPGRADES_PATH,
} from "@nelcota/protocol";

const TIMEOUT_MS = 10_000;

export interface ProfileLine {
  /** The browser may have switched accounts in another tab. */
  follow: (player: string | null) => void;
  /** Null when the server did not tell it. */
  read: () => Promise<Profile | null>;
  /** False when the server did not keep it. */
  save: (change: PreferenceChange) => Promise<boolean>;
  /** How everything is after it. Null when it was refused, or when the answer did not arrive. */
  improve: (order: UpgradeOrder) => Promise<Profile | null>;
  /** The same, for the shop. */
  order: (order: ShopOrder) => Promise<Profile | null>;
}

/** What the server of this address keeps about who is signed in, which it knows by the cookie of the session. */
export function connectToProfile(server: string): ProfileLine {
  let owner: string | null = null;

  /** Null when it did not work. */
  async function ask(path: string, options: RequestInit): Promise<string | null> {
    const expected = owner;

    try {
      const answer = await fetch(new URL(path, server), {
        ...options,
        headers: expected === null ? {} : { [EXPECTED_ACCOUNT]: expected },
        credentials: "include", // while the game is developed, the server is in another port
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      const text = answer.ok ? await answer.text() : null;

      return owner === expected ? text : null;
    } catch (error) {
      console.warn("The server of the profile did not answer.", error); // as without a network

      return null;
    }
  }

  async function askProfile(path: string, options: RequestInit): Promise<Profile | null> {
    const answer = await ask(path, options);

    return answer === null ? null : readProfile(answer);
  }

  return {
    follow(player) {
      owner = player;
    },
    read: async () => await askProfile(PROFILE_PATH, {}),
    improve: async (order) =>
      await askProfile(UPGRADES_PATH, { method: "POST", body: JSON.stringify(order) }),
    order: async (order) =>
      await askProfile(SHOP_PATH, { method: "POST", body: JSON.stringify(order) }),
    // The page may close right after a choice, and the request goes on without it.
    save: async (change) =>
      (await ask(PROFILE_PATH, {
        method: "PATCH",
        body: JSON.stringify(change),
        keepalive: true,
      })) !== null,
  };
}
