import { expect, test } from "bun:test";

import { openPage } from "../apps/web/src/app/test-page";

async function serveWindows() {
  const [html, build] = await Promise.all([
    Bun.file(`${import.meta.dir}/../apps/web/src/app/index.html`).text(),
    Bun.build({ entrypoints: [`${import.meta.dir}/late-answers.ts`], target: "browser" }),
  ]);
  const [script] = build.outputs;

  if (!build.success || script === undefined) {
    throw new AggregateError(build.logs, "Could not build the windows.");
  }

  const page = new HTMLRewriter()
    .on("link, img", {
      element: (el) => {
        el.remove();
      },
    })
    .on("script", {
      element: (el) => {
        el.setAttribute("src", "/windows.js");
      },
    })
    .transform(html);

  return Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    routes: {
      "/": new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } }),
      "/windows.js": new Response(script, { headers: { "content-type": "text/javascript" } }),
    },
  });
}

test("late replies stay in the room and form that asked for them", async () => {
  using server = await serveWindows();
  await using view = await openPage(server.url.href, {
    width: 480,
    height: 640,
    isReady: "document.body.id === 'finished'",
  });

  expect(await view.evaluate("JSON.parse(document.body.textContent)")).toEqual({
    starts: 1,
    copy: "Copiar convite",
    friends: { typed: "second", news: "" },
    account: { signOuts: 0, open: true },
  });
}, 30_000);
