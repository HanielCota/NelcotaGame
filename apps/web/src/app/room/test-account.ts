const SESSION = {
  user: { name: "Ana", username: "ana", email: "ana@example.com" },
  session: { id: "test" },
};

/** For the tests of what comes after the account: the page always hears that Ana is signed in. */
export const SIGNED_IN = `(() => {
  const ask = window.fetch;

  window.fetch = (asked, options) =>
    String(asked).endsWith("/api/auth/get-session")
      ? Promise.resolve(Response.json(${JSON.stringify(SESSION)}))
      : ask(asked, options);
})()`;
