/* For the tests that use the page as a person does. */

export function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

export function textOf(id: string): string {
  return `document.getElementById("${id}").textContent`;
}

/** Writes as a person does, so the browser checks the size of what was typed. */
export async function type(view: Bun.WebView, id: string, text: string): Promise<void> {
  await view.evaluate(`document.getElementById("${id}").select()`);
  await view.evaluate(`document.getElementById("${id}").focus()`);
  await view.cdp("Input.insertText", { text });
}

export async function press(
  view: Bun.WebView,
  key: string,
  code: number,
  text?: string,
): Promise<void> {
  const event = { key, code: key, windowsVirtualKeyCode: code };

  await view.cdp("Input.dispatchKeyEvent", {
    type: "keyDown",
    ...event,
    ...(text === undefined ? {} : { text }),
  });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...event });
}

export async function pressEnter(view: Bun.WebView): Promise<void> {
  await press(view, "Enter", 13, "\r");
}
