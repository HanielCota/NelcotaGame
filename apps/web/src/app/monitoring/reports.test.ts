import { expect, test } from "bun:test";

import { anonymousReport } from "./reports";

test("reports contain only known stages and bundle locations", () => {
  const result = anonymousReport({
    type: undefined,
    tags: { stage: "startup", other: "secret" },
    message: "secret",
    user: { email: "secret@example.com" },
    request: { url: "https://game.example/?sala=secret" },
    exception: {
      values: [
        {
          value: "secret",
          stacktrace: {
            frames: [
              {
                filename: "https://game.example/chunk-1234abcd.js?sala=secret",
                lineno: 4,
                colno: 40,
              },
              { filename: "https://game.example/secret.js" },
            ],
          },
        },
      ],
    },
  });

  expect(result?.exception?.values?.[0]?.stacktrace?.frames).toEqual([
    { filename: "chunk-1234abcd.js", lineno: 4, colno: 40 },
  ]);
  expect(JSON.stringify(result)).not.toContain("secret");
  expect(anonymousReport({ type: undefined, tags: { stage: "secret" } })).toBeNull();
});
