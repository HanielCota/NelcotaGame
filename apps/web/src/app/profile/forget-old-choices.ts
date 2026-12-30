/** What the first versions of the game kept in the browser. Now everything stays in the account. */
const OLD_KEYS = ["nelcota-hero", "nelcota-settings", "nelcota-first-steps"];

/** Takes away what an older version left. It can go when nobody has those versions anymore. */
export function forgetOldChoices(): void {
  try {
    for (const key of OLD_KEYS) {
      // eslint-disable-next-line no-restricted-globals -- it only takes away what is there
      localStorage.removeItem(key);
    }
  } catch (error) {
    console.warn("The browser does not let the page clean what it kept.", error);
  }
}
