import type { MatchEvent } from "@nelcota/game";

import type { ShownFight } from "./shown-fight";

/** What only shows that somebody did something. Who falls, rises or is hurt is news for everybody. */
const SHOW: ReadonlySet<MatchEvent["kind"]> = new Set([
  "started",
  "landed",
  "hit",
  "deflected",
  "barkStruck",
  "healed",
  "covered",
  "absorbed",
  "fed",
  "drank",
  "blessed",
]);

/**
 * What the skills draw over the match. The rest of the fight is for everybody to see: the bonfires
 * that heal, and what is part of a body, as a thrown axe is.
 */
type TeamEffects = Pick<
  ShownFight,
  | "whirlwinds"
  | "fallingSwords"
  | "arrows"
  | "arrowRains"
  | "lunarFields"
  | "umbralRifts"
  | "lavaMeteors"
  | "leafSpheres"
  | "butterflies"
  | "cocoons"
  | "paperClones"
  | "paperBombs"
  | "paperOceans"
  | "events"
>;

/** Only what comes from this person, for who does not want the lights and the marks of the friends. */
export function onlyMine(effects: TeamEffects, me: string): TeamEffects {
  const isMine = ({ owner }: { readonly owner: string }): boolean => owner === me;

  return {
    whirlwinds: effects.whirlwinds.filter(isMine),
    fallingSwords: effects.fallingSwords.filter(isMine),
    arrows: effects.arrows.filter(isMine),
    arrowRains: effects.arrowRains.filter(isMine),
    lunarFields: effects.lunarFields.filter(isMine),
    umbralRifts: effects.umbralRifts.filter(isMine),
    lavaMeteors: effects.lavaMeteors.filter(isMine),
    leafSpheres: effects.leafSpheres.filter(isMine),
    butterflies: effects.butterflies.filter(isMine),
    cocoons: effects.cocoons.filter(isMine),
    paperClones: effects.paperClones.filter(isMine),
    paperBombs: effects.paperBombs.filter(isMine),
    paperOceans: effects.paperOceans.filter(isMine),
    events: effects.events.filter(
      (event) => !SHOW.has(event.kind) || !("who" in event) || event.who === me,
    ),
  };
}
