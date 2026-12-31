import { isIP } from "node:net";

import { ACCOUNTS_PATH, EXPECTED_ACCOUNT, readUsername } from "@nelcota/protocol";

import { answerPage, type PageAccess } from "../known-page";
import { log } from "../log";
import { type Accounts, ADDRESS_HEADER } from "./accounts";

/** Better Auth offers many more. What the page does not use stays closed. */
const OPEN_PATHS = [
  "/get-session",
  "/sign-in/username",
  "/sign-up/email",
  "/sign-out",
  "/update-user",
  "/change-email",
  "/change-password",
  "/revoke-other-sessions",
  "/delete-user",
] as const;

type Listener = Pick<Bun.Server<unknown>, "requestIP">;

export type AccountRoutes = Record<
  string,
  (request: Request, listener: Listener) => Promise<Response>
>;

/** The proxy writes the last address of the list, and whoever asked may have written the others. */
function findVisitorAddress(request: Request, listener: Listener, behindProxy: boolean): string {
  const forwarded = behindProxy
    ? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    : undefined;

  return forwarded !== undefined && isIP(forwarded) !== 0
    ? forwarded
    : (listener.requestIP(request)?.address ?? "127.0.0.1");
}

/** Better Auth returns tokens for non-browser clients too. The game only uses the cookie. */
async function forBrowser(path: string, response: Response): Promise<Response> {
  const headers = new Headers(response.headers);

  headers.set("cache-control", "no-store");
  headers.set("x-content-type-options", "nosniff");

  if (!response.ok) {
    return new Response(response.body, { status: response.status, headers });
  }

  headers.delete("content-length");

  if (path !== "/get-session") {
    return Response.json({ success: true }, { headers });
  }

  const result: unknown = await response.json();
  const user =
    typeof result === "object" && result !== null && "user" in result ? result.user : null;

  return Response.json(user === null ? null : { user }, { headers });
}

/** Use the same turn for signing in and changing credentials. Better Auth checks them inside it. */
async function findOwner(
  accounts: Accounts,
  path: string,
  request: Request,
): Promise<string | null> {
  if (path === "/get-session" || path === "/sign-up/email") {
    return null;
  }

  if (path === "/sign-in/username") {
    const body: unknown = await request
      .clone()
      .json()
      .catch(() => null);

    const name =
      typeof body === "object" && body !== null && "username" in body
        ? readUsername(body.username)
        : null;

    return name === null ? null : accounts.findId(name);
  }

  const session = await accounts.api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });

  return session?.user.id ?? null;
}

const MOST_PENDING = 10;

/** The SQLite adapter cannot hold a synchronous transaction across password hashing. */
function createTurns(accounts: Accounts): (path: string, request: Request) => Promise<Response> {
  const pending = new Map<string, { last: Promise<void>; count: number }>();

  return async (path, request) => {
    const owner = await findOwner(accounts, path, request);
    const expected = request.headers.get(EXPECTED_ACCOUNT);

    if (expected !== null && expected !== owner) {
      return Response.json({ code: "SIGNED_OUT" }, { status: 401 });
    }

    if (owner === null) {
      return await accounts.handler(request);
    }

    const queue = pending.get(owner) ?? { last: Promise.resolve(), count: 0 };

    if (queue.count >= MOST_PENDING) {
      return Response.json({ code: "TOO_MANY" }, { status: 429 });
    }

    const previous = queue.last;
    const turn = Promise.withResolvers<void>();

    queue.last = turn.promise;
    queue.count += 1;
    pending.set(owner, queue);

    try {
      await previous;

      return await accounts.handler(request);
    } finally {
      turn.resolve();
      queue.count -= 1;

      if (queue.count === 0) {
        pending.delete(owner);
      }
    }
  };
}

export function createAccountRoutes(
  accounts: Accounts,
  access: PageAccess,
  behindProxy: boolean,
): AccountRoutes {
  const takeTurn = createTurns(accounts);

  async function answer(path: string, request: Request, listener: Listener): Promise<Response> {
    const method = path === "/get-session" ? "GET" : "POST";

    if (request.method !== method) {
      return new Response(null, { status: 405, headers: { allow: method } });
    }

    if (
      method === "POST" &&
      request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
        "application/json"
    ) {
      return new Response(null, { status: 415 });
    }

    const headers = new Headers(request.headers);

    headers.set(ADDRESS_HEADER, findVisitorAddress(request, listener, behindProxy));

    const response = await takeTurn(path, new Request(request, { headers }));

    // Every page asks for its session when it opens, and that says nothing.
    if (path !== "/get-session") {
      log("account asked", { path, status: response.status });
    }

    return await forBrowser(path, response);
  }

  return Object.fromEntries(
    OPEN_PATHS.map((path) => [
      `${ACCOUNTS_PATH}${path}`,
      async (request, listener) =>
        await answerPage(request, access, async () => await answer(path, request, listener)),
    ]),
  );
}
