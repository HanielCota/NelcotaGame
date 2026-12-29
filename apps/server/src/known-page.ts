function hostnameOf(address: string | null): string | null {
  return address === null ? null : (URL.parse(address)?.hostname ?? null);
}

/** The origin of the page that asks, when it is of this same address. The port may be another one. */
export function findKnownPage(request: Request): string | null {
  const origin = request.headers.get("origin");
  const page = hostnameOf(origin);

  return page !== null && page === hostnameOf(request.url) ? origin : null;
}
