const SESSION = {
  user: { name: "Ana", username: "ana", email: "ana@example.com" },
  session: { id: "test" },
};

/** The page asks the server who is signed in. Here it always hears the same, without a server. */
const SIGNED_IN = `(() => {
  const ask = window.fetch;

  window.fetch = (asked, options) =>
    String(asked).endsWith("/api/auth/get-session")
      ? Promise.resolve(Response.json(${JSON.stringify(SESSION)}))
      : ask(asked, options);
})()`;

/** For the tests of what comes after the account: every page that this view opens is signed in. */
export async function signInView(view: Bun.WebView): Promise<void> {
  await view.cdp("Page.enable");
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: SIGNED_IN });
}
