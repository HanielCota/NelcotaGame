import { findPart } from "../page";

const GROUPS = ["graphics", "sound", "screen"] as const;

type Group = (typeof GROUPS)[number];

/** Where a key of the list of tabs leads. The arrows go around, as in the tabs of the system. */
function findNext(key: string, now: Group): Group | undefined {
  const place = GROUPS.indexOf(now);

  switch (key) {
    case "ArrowLeft":
      return GROUPS.at(place - 1);
    case "ArrowRight":
      return GROUPS[(place + 1) % GROUPS.length];
    case "Home":
      return GROUPS[0];
    case "End":
      return GROUPS.at(-1);
    default:
      return undefined;
  }
}

/** The groups of the settings, of which one is seen at a time. The last one stays while the page is open. */
export function connectSettingsTabs(): void {
  const pages = findPart("menu-pages");

  function show(asked: Group): void {
    for (const group of GROUPS) {
      const tab = findPart(`tab-${group}`);

      tab.ariaSelected = String(group === asked);
      tab.tabIndex = group === asked ? 0 : -1; // Tab goes from the list to the settings
      findPart(`settings-${group}`).hidden = group !== asked;
    }

    pages.scrollTop = 0;
  }

  for (const group of GROUPS) {
    const tab = findPart(`tab-${group}`);

    tab.addEventListener("click", () => {
      show(group);
    });
    tab.addEventListener("keydown", (event) => {
      const next = findNext(event.key, group);

      if (next === undefined) {
        return;
      }

      event.preventDefault(); // or it would also scroll the page
      show(next);
      findPart(`tab-${next}`).focus();
    });
  }
}
