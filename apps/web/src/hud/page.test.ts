import { expect, test } from "bun:test";

import { WANTS } from "@nelcota/game";

import { buttonId } from "./page";

test("every action has one button on the game page", async () => {
  const page = await Bun.file(new URL("../app/index.html", import.meta.url)).text();
  const ids: (string | null)[] = [];
  new HTMLRewriter()
    .on("#moves button", {
      element(element) {
        ids.push(element.getAttribute("id"));
      },
    })
    .transform(page);

  expect(ids).toHaveLength(WANTS.length);
  expect(new Set(ids)).toEqual(new Set(WANTS.map(buttonId)));
});
