import type { BrowserOptions } from "@sentry/browser";

type Report = Parameters<NonNullable<BrowserOptions["beforeSend"]>>[0];

const STAGES = new Set(["startup", "renderer", "script", "promise"]);

function locations(event: Report) {
  const frames = event.exception?.values?.at(-1)?.stacktrace?.frames ?? [];

  return frames.flatMap(({ filename, lineno, colno }) => {
    const file = URL.parse(filename ?? "")
      ?.pathname.split("/")
      .at(-1);

    if (file === undefined || !/^(?:chunk|index)-[a-z0-9]{8}\.js$/.test(file)) {
      return [];
    }

    return [{ filename: file, lineno: lineno ?? 0, colno: colno ?? 0 }];
  });
}

/** Report only the failure stage and bundled source locations. Never forward error messages or URLs. */
export function anonymousReport(event: Report): Report | null {
  const stage = event.tags?.["stage"];

  if (typeof stage !== "string" || !STAGES.has(stage)) {
    return null;
  }

  const frames = locations(event);

  return {
    ...(event.event_id === undefined ? {} : { event_id: event.event_id }),
    ...(event.timestamp === undefined ? {} : { timestamp: event.timestamp }),
    type: undefined,
    platform: "javascript",
    level: "error",
    tags: { stage },
    exception: { values: [{ type: "GameError", value: stage, stacktrace: { frames } }] },
  };
}
