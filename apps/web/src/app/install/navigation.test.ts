import { expect, test } from "bun:test";

import { openGame } from "./navigation";

/** Only the browser can create a request with this mode. */
function visit(url: URL, method = "GET"): Request {
  const request = new Request(url, { method });

  Object.defineProperty(request, "mode", { value: "navigate" });

  return request;
}

test("a visit goes to the server with its invite, and can retry offline without saving it", async () => {
  using server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: (request) => new Response(new URL(request.url).search),
  });
  const address = new URL("/?sala=ABCDEFGH", server.url);
  const online = await openGame(visit(address), address.origin);

  expect(await online?.text()).toBe(address.search);
  await server.stop(true);

  const offline = await openGame(visit(address), address.origin);
  const page = await offline?.text();

  expect(offline?.status).toBe(503);
  expect(offline?.headers.get("cache-control")).toBe("no-store");
  expect(page).toContain('<a href="">Tentar de novo</a>');
  expect(page).not.toContain("ABCDEFGH");
});

test("the worker leaves other requests alone", () => {
  const site = new URL("https://game.example");

  expect(openGame(new Request(site), site.origin)).toBeNull();
  expect(openGame(visit(site, "POST"), site.origin)).toBeNull();
  expect(openGame(visit(new URL("/profile", site)), site.origin)).toBeNull();
  expect(openGame(visit(site), "https://other.example")).toBeNull();
});
