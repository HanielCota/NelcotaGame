import { type AilmentKind, AILMENTS } from "@nelcota/game";

import { setShare, setText } from "../page";

export const AILMENT_NAMES: Readonly<Record<AilmentKind, string>> = {
  rooted: "Enraizada",
  frozen: "Congelada",
  gilded: "Virou ouro",
  dazed: "Atordoada",
  poisoned: "Envenenada",
  bleeding: "Sangrando",
};

interface Sufferer {
  readonly ailment: { readonly kind: AilmentKind } | null;
  readonly ailmentSeconds: number;
}

/** What the last blow left on who plays, with how much of it is still to come. */
export function createAilmentPlate(plate: HTMLElement): (player: Sufferer) => void {
  const name = plate.querySelector(".name");

  if (!(name instanceof HTMLElement)) {
    throw new Error("The plate of the ailment has no place for its name.");
  }

  let shown: AilmentKind | null = null;

  return ({ ailment, ailmentSeconds }) => {
    const kind = ailment?.kind ?? null;

    if (kind !== shown) {
      shown = kind;
      setText(name, kind === null ? "" : AILMENT_NAMES[kind]);
      plate.dataset["ailment"] = kind ?? "none";
    }

    if (kind !== null) {
      setShare(plate, Math.max(1 - ailmentSeconds / AILMENTS[kind].seconds, 0));
    }
  };
}
