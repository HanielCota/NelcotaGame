function hostnameOf(address: string | null): string | null {
  return address === null ? null : (URL.parse(address)?.hostname ?? null);
}

/** The origin of the page that asks, when it is of this same address. The port may be another one. */
export function findKnownPage(request: Request): string | null {
  const origin = request.headers.get("origin");
  const page = hostnameOf(origin);

  return page !== null && page === hostnameOf(request.url) ? origin : null;
}

/** Lets the page of the other port read the answers, which the browser hides by default. */
function openToPage(response: Response, page: string): Response {
  response.headers.set("access-control-allow-origin", page);
  response.headers.set("access-control-allow-credentials", "true");
  response.headers.set("access-control-allow-headers", "content-type");
  response.headers.set("access-control-allow-methods", "GET, POST, PATCH");
  response.headers.append("vary", "origin");

  return response;
}

/** Answers a page that, while the game is developed, comes from another port of the same machine. */
export async function answerPage(
  request: Request,
  isPageElsewhere: boolean,
  answer: () => Promise<Response>,
): Promise<Response> {
  const page = isPageElsewhere ? findKnownPage(request) : null;

  if (page === null) {
    return await answer();
  }

  // The browser asks for permission before it sends JSON to another port.
  return openToPage(
    request.method === "OPTIONS" ? new Response(null, { status: 204 }) : await answer(),
    page,
  );
}
