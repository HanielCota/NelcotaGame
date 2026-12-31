import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";

/** What the third dart of the combo does around who it hits, or around the wall that stops it. */
export const DARK_NOVA = { reach: 1.2, damage: 6 } as const;

/** Who took the dart itself does not take this too. Null for everything else that flies. */
export function novaAfter(
  { kind, to, hits }: Pick<Strike, "kind" | "to" | "hits">,
  foes: readonly Foe[],
): Strike | null {
  if (kind !== "strongDart") {
    return null;
  }

  const struck = hits.map(({ foe }) => foe.id);
  const around = foes.filter(
    (foe) => !struck.includes(foe.id) && gapTo(to, foe) <= DARK_NOVA.reach,
  );

  return {
    kind: "darkNova",
    from: to,
    to,
    hits: around.map((foe) => ({ foe, damage: DARK_NOVA.damage })),
  };
}
