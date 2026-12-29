import { ACCOUNTS_PATH } from "@nelcota/protocol";

import { findKnownPage } from "../known-page";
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
function findVisitorAddress(request: Request, listener: Listener): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";

  return forwarded === "" ? (listener.requestIP(request)?.address ?? "") : forwarded;
}

/** Lets the page of the other port read the answers, which the browser hides by default. */
function openToPage(response: Response, page: string): Response {
  response.headers.set("access-control-allow-origin", page);
  response.headers.set("access-control-allow-credentials", "true");
  response.headers.set("access-control-allow-headers", "content-type");
  response.headers.append("vary", "origin");

  return response;
}

export function createAccountRoutes(accounts: Accounts, isPageElsewhere: boolean): AccountRoutes {
  async function answer(path: string, request: Request, listener: Listener): Promise<Response> {
    const headers = new Headers(request.headers);

    headers.set(ADDRESS_HEADER, findVisitorAddress(request, listener));

    const response = await accounts.handler(new Request(request, { headers }));

    // Every page asks for its session when it opens, and that says nothing.
    if (path !== "/get-session") {
      log("account asked", { path, status: response.status });
    }

    return response;
  }

  return Object.fromEntries(
    OPEN_PATHS.map((path) => [
      `${ACCOUNTS_PATH}${path}`,
      async (request, listener) => {
        const page = isPageElsewhere ? findKnownPage(request) : null;

        if (page === null) {
          return await answer(path, request, listener);
        }

        // The browser asks for permission before it sends JSON to another port.
        return openToPage(
          request.method === "OPTIONS"
            ? new Response(null, { status: 204 })
            : await answer(path, request, listener),
          page,
        );
      },
    ]),
  );
}
