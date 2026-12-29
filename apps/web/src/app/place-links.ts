import type { PlaceName } from "@nelcota/game";

/** The addresses that the links of the page use. */
const PLACE_BY_ADDRESS = new Map<string, PlaceName>([
  ["#rancho", "ranch"],
  ["#coreto", "bandstand"],
  ["#lagoa", "lagoon"],
  ["#brejo", "marsh"],
  ["#pedreira", "quarry"],
  ["#roda-de-pedra", "stoneCircle"],
]);

/** The place that the address names, if it names one. */
export function readPlaceOfAddress(): PlaceName | undefined {
  return PLACE_BY_ADDRESS.get(location.hash);
}

/** Goes to the place of the address now, and again whenever a link asks for it. */
export function followPlaceLinks(links: HTMLElement, goTo: (place: PlaceName) => void): void {
  function goToAddress(): void {
    const place = readPlaceOfAddress();

    if (place !== undefined) {
      goTo(place);
    }
  }

  window.addEventListener("hashchange", goToAddress);
  links.addEventListener("click", ({ target }) => {
    // The address does not change when the link is the one already open, after a walk.
    if (target instanceof HTMLAnchorElement && target.hash === location.hash) {
      goToAddress();
    }
  });
  goToAddress();
}
