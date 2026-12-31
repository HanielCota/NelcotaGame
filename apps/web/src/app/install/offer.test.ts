import { expect, mock, test } from "bun:test";

import { connectInstall } from "./offer";

function menu() {
  const browser = new EventTarget();
  const entry = { hidden: true };
  const button = Object.assign(new EventTarget(), { hidden: true });
  const steps = { hidden: false };
  const status = { textContent: "" };

  connectInstall(browser, { entry, button, steps, status });

  return { browser, entry, button, steps, status };
}

test("the browser's offer waits for a click and can only be used once", () => {
  const { browser, entry, button, steps, status } = menu();
  const prompt = mock(() => Promise.resolve());
  const offer = new Event("beforeinstallprompt", { cancelable: true });

  expect(entry.hidden).toBe(false);
  expect(button.hidden).toBe(true);
  expect(steps.hidden).toBe(false);
  browser.dispatchEvent(Object.assign(offer, { prompt }));
  expect(offer.defaultPrevented).toBe(true);
  expect(button.hidden).toBe(false);
  expect(steps.hidden).toBe(true);
  expect(prompt).not.toHaveBeenCalled();
  button.dispatchEvent(new Event("click"));
  button.dispatchEvent(new Event("click"));
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(button.hidden).toBe(true);
  expect(steps.hidden).toBe(false);
  browser.dispatchEvent(new Event("appinstalled"));
  expect(entry.hidden).toBe(true);
  expect(steps.hidden).toBe(true);
  expect(status.textContent).toContain("instalado");
});

test("an old prompt failure cannot replace a confirmed installation", async () => {
  const { browser, button, status } = menu();
  const pending = Promise.withResolvers<void>();

  browser.dispatchEvent(
    Object.assign(new Event("beforeinstallprompt"), { prompt: () => pending.promise }),
  );
  button.dispatchEvent(new Event("click"));
  browser.dispatchEvent(new Event("appinstalled"));
  pending.reject(new Error("Expired"));
  await pending.promise.catch(() => undefined);
  expect(status.textContent).toContain("instalado");
});
