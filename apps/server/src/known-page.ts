import { EXPECTED_ACCOUNT } from "@nelcota/protocol";

/** Tests can serve the development page on a port chosen by the operating system. */
export type PageAccess = { origin: string } | { developmentPort: string | null };

export function findKnownPage(request: Request, access: PageAccess): string | null {
  const origin = request.headers.get("origin");

  if ("origin" in access) {
    return origin === access.origin ? origin : null;
  }

  const page = URL.parse(origin ?? "");
  const server = URL.parse(request.url);

  if (page === null || server === null || page.origin !== origin) {
    return null;
  }

  server.port = access.developmentPort ?? page.port;

  return origin === server.origin ? origin : null;
}

/** Lets the page of the other port read the answers, which the browser hides by default. */
function openToPage(response: Response, page: string): Response {
  response.headers.set("access-control-allow-origin", page);
  response.headers.set("access-control-allow-credentials", "true");
  response.headers.set("access-control-allow-headers", `content-type, ${EXPECTED_ACCOUNT}`);
  response.headers.set("access-control-allow-methods", "GET, POST, PATCH");
  response.headers.append("vary", "origin");

  return response;
}

/** Answers a page that, while the game is developed, comes from another port of the same machine. */
export async function answerPage(
  request: Request,
  access: PageAccess,
  answer: () => Promise<Response>,
): Promise<Response> {
  const page = findKnownPage(request, access);

  if (page === null && (request.method !== "GET" || request.headers.has("origin"))) {
    return new Response("Unknown page.", { status: 403 });
  }

  if (page === null || "origin" in access) {
    return await answer();
  }

  // The browser asks for permission before it sends JSON to another port.
  return openToPage(
    request.method === "OPTIONS" ? new Response(null, { status: 204 }) : await answer(),
    page,
  );
}
