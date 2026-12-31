import { captureException, init } from "@sentry/browser";

import { anonymousReport } from "./reports";

const dsn = document.querySelector("script[data-dsn]")?.getAttribute("data-dsn");

if (dsn != null && dsn !== "") {
  init({
    dsn,
    defaultIntegrations: false,
    sendClientReports: false,
    maxBreadcrumbs: 0,
    beforeSend: anonymousReport,
  });

  window.addEventListener("error", (event) => {
    captureException(event.error ?? new Error("Script"), { tags: { stage: "script" } });
  });
  window.addEventListener("unhandledrejection", (event) => {
    captureException(event.reason, { tags: { stage: "promise" } });
  });
  window.addEventListener("game-open-failed", (event) => {
    if (event instanceof CustomEvent) {
      captureException(event.detail, { tags: { stage: "startup" } });
    }
  });
  window.addEventListener("game-render-failed", () => {
    captureException(new Error("Renderer"), { tags: { stage: "renderer" } });
  });
}
