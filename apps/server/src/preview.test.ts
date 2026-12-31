import { expect, test } from "bun:test";

import { createPreviewWriter } from "./preview";

const PAGE = `<!doctype html><title>Campina</title>
<meta property="og:url" content="/" />
<meta property="og:title" content="Campina" data-invite="Venha jogar" />
<meta property="og:image" content="../../assets/preview/card.jpg" />`;

const FILES = ["index.html", "card.js", "card-abc.jpg", "card-abc.webp"];

const write = createPreviewWriter(PAGE, FILES);

test("published invites always use the configured public site", () => {
  const published = createPreviewWriter(PAGE, FILES, "https://game.example.com");

  expect(readPreview(published(new Request("http://localhost:4181/?sala=abcdefgh")))).toMatchObject(
    {
      "og:url": "https://game.example.com/?sala=ABCDEFGH",
      "og:image": "https://game.example.com/card-abc.jpg",
    },
  );
});

/** What an app that shows links would find in the page. */
function readPreview(page: string): Record<string, string | null> {
  const found: Record<string, string | null> = {};

  new HTMLRewriter()
    .on("meta", {
      element(tag) {
        found[tag.getAttribute("property") ?? ""] = tag.getAttribute("content");
      },
    })
    .transform(page);

  return found;
}

function share(address: string, headers: Record<string, string> = {}): string {
  return write(new Request(address, { headers }));
}

test("the image and the page have their whole address, with the HTTPS of the proxy", () => {
  expect(readPreview(share("http://localhost:4181/", { "x-forwarded-proto": "https" }))).toEqual({
    "og:url": "https://localhost:4181/",
    "og:title": "Campina",
    "og:image": "https://localhost:4181/card-abc.jpg",
  });
});

test("without a proxy the address stays as it was asked for", () => {
  expect(readPreview(share("http://localhost:4181/"))).toMatchObject({
    "og:url": "http://localhost:4181/",
    "og:image": "http://localhost:4181/card-abc.jpg",
  });
});

test("an invite calls the friend, and keeps the room in its address", () => {
  const page = share("https://game.test/?utm_source=chat&sala=abcdefgh");

  expect(readPreview(page)).toMatchObject({
    "og:url": "https://game.test/?sala=ABCDEFGH",
    "og:title": "Venha jogar",
  });
  expect(page).not.toContain("data-invite");
});

test.each(["", "?sala=", "?sala=ABC", "?sala=%22%3E%3Cscript%3E", "?utm_source=chat"])(
  "what is not an invite shows the game, and nothing of the address enters the page: %s",
  (search) => {
    const page = share(`https://game.test/${search}`);

    expect(page).toBe(share("https://game.test/"));
    expect(readPreview(page)["og:title"]).toBe("Campina");
  },
);

test("a protocol that the proxy would never send is ignored", () => {
  const page = share("http://localhost:4181/", { "x-forwarded-proto": "javascript" });

  expect(readPreview(page)["og:url"]).toBe("http://localhost:4181/");
});

test("a build without the image stops the start with the reason", () => {
  expect(() => createPreviewWriter(PAGE, ["index.html", "card.js"])).toThrow("card.jpg");
});
