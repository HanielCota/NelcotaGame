import { type Profile, PROFILE_PATH, readPreferenceChange } from "@nelcota/protocol";

import type { Players } from "../accounts/account-players";
import { answerPage, findKnownPage } from "../known-page";
import { createAttemptLimit } from "../pace";
import type { PreferenceBook } from "./preferences";
import type { Wallets } from "./wallets";

/** Far more than somebody changes by hand. */
const CHANGES = { most: 150, milliseconds: 5 * 60 * 1000 };

interface Parts {
  players: Players;
  preferences: PreferenceBook;
  wallets: Wallets;
  readClock?: () => number;
}

export type ProfileRoutes = Record<string, (request: Request) => Promise<Response>>;

function refuse(status: number, code: string, message: string): Response {
  return Response.json({ code, message }, { status });
}

const SIGNED_OUT = { status: 401, code: "SIGNED_OUT", message: "Only for who is signed in." };

/** What the server keeps about who is signed in: they read all of it, and change only what they choose. */
export function createProfileRoutes(
  { players, preferences, wallets, readClock = () => performance.now() }: Parts,
  isPageElsewhere: boolean,
): ProfileRoutes {
  const mayChange = createAttemptLimit(CHANGES, readClock);

  async function read(request: Request): Promise<Response> {
    const player = await players.find(request);

    if (player === null) {
      return refuse(SIGNED_OUT.status, SIGNED_OUT.code, SIGNED_OUT.message);
    }

    const profile: Profile = {
      coins: wallets.read(player),
      preferences: preferences.read(player),
    };

    return Response.json(profile, { headers: { "cache-control": "no-store" } });
  }

  async function change(request: Request): Promise<Response> {
    // The cookie goes with a request of any site, so the page has to be the one of the game.
    if (findKnownPage(request) === null) {
      return refuse(403, "UNKNOWN_PAGE", "This page may not change the profile.");
    }

    const text = await request.text();
    const player = await players.find(request);

    if (player === null) {
      return refuse(SIGNED_OUT.status, SIGNED_OUT.code, SIGNED_OUT.message);
    }

    if (!mayChange(player)) {
      return refuse(429, "TOO_MANY", "Too many changes. Wait some minutes.");
    }

    const wanted = readPreferenceChange(text);

    if (wanted === null) {
      return refuse(400, "INVALID_CHANGE", "This is not a change of the preferences.");
    }

    preferences.change(player, wanted);

    return new Response(null, { status: 204 });
  }

  async function answer(request: Request): Promise<Response> {
    switch (request.method) {
      case "GET":
        return await read(request);
      case "PATCH":
        return await change(request);
      default:
        return new Response(null, { status: 405, headers: { allow: "GET, PATCH" } });
    }
  }

  return {
    [PROFILE_PATH]: async (request) =>
      await answerPage(request, isPageElsewhere, async () => await answer(request)),
  };
}
