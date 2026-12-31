import { findPart } from "../../hud/page";

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}

interface InstallPage {
  entry: Pick<HTMLElement, "hidden">;
  button: EventTarget & Pick<HTMLElement, "hidden">;
  steps: Pick<HTMLElement, "hidden">;
  status: Pick<HTMLElement, "textContent">;
}

function canPrompt(event: Event): event is InstallPrompt {
  return "prompt" in event && typeof event.prompt === "function";
}

/** The browser may offer installation before the scene finishes loading. Each offer works once. */
export function offerInstall(): void {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("/worker.js", { updateViaCache: "none" })
      .catch((error: unknown) => {
        console.warn("Could not register the game worker.", error);
      });
  }

  if (
    matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true)
  ) {
    return;
  }

  connectInstall(window, {
    entry: findPart("open-install"),
    button: findPart("install-game"),
    steps: findPart("install-steps"),
    status: findPart("install-status"),
  });
}

export function connectInstall(
  browser: EventTarget,
  { entry, button, steps, status }: InstallPage,
): void {
  let offer: InstallPrompt | null = null;

  entry.hidden = false;
  browser.addEventListener("beforeinstallprompt", (event) => {
    if (entry.hidden !== false || !canPrompt(event)) {
      return;
    }

    event.preventDefault();
    offer = event;
    status.textContent = "";
    button.hidden = false;
    steps.hidden = true;
  });
  button.addEventListener("click", () => {
    const current = offer;

    if (current === null) {
      return;
    }

    offer = null;
    button.hidden = true;
    steps.hidden = false;
    current.prompt().catch(() => {
      if (steps.hidden === false) {
        status.textContent = "Use o menu do navegador para instalar o jogo.";
      }
    });
  });
  browser.addEventListener("appinstalled", () => {
    offer = null;
    entry.hidden = true;
    button.hidden = true;
    steps.hidden = true;
    status.textContent = "Caju Bravo foi instalado.";
  });
}
