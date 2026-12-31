import { expect, test } from "bun:test";

import { HEROES, WANTS } from "@nelcota/game";

import { buttonId } from "./page";

test("the first steps tell everybody how to go faster", async () => {
  const page = await Bun.file(new URL("../app/index.html", import.meta.url)).text();
  const told: string[] = [];

  new HTMLRewriter()
    .on("#step-sprint [data-hero]", {
      element(element) {
        told.push(String(element.getAttribute("data-hero")));
      },
    })
    .transform(page);

  expect(told.join(" ").split(" ").toSorted()).toEqual(HEROES.toSorted());
});

// The wings open while somebody sprints, so their switch is not an action.
test("every action has one button on the game page", async () => {
  const page = await Bun.file(new URL("../app/index.html", import.meta.url)).text();
  const ids: (string | null)[] = [];
  new HTMLRewriter()
    .on("#moves button:not(#wings)", {
      element(element) {
        ids.push(element.getAttribute("id"));
      },
    })
    .transform(page);

  expect(ids).toHaveLength(WANTS.length);
  expect(new Set(ids)).toEqual(new Set(WANTS.map(buttonId)));
});
