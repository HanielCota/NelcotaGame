import { ENEMIES, type Enemy, type EnemyKind } from "@nelcota/game";

import cashew from "../../../assets/portraits/cashew.webp";
import goldCashew from "../../../assets/portraits/gold-cashew.webp";
import greenNut from "../../../assets/portraits/green-nut.webp";
import mudCashew from "../../../assets/portraits/mud-cashew.webp";
import queenNut from "../../../assets/portraits/queen-nut.webp";
import stoneCashew from "../../../assets/portraits/stone-cashew.webp";
import { createMeter } from "../meter";
import { findPart, setText } from "../page";

const LOOKS: Record<EnemyKind, { name: string; picture: string }> = {
  cashew: { name: "Caju", picture: cashew },
  greenNut: { name: "Maturi", picture: greenNut },
  stoneCashew: { name: "Caju de Pedra", picture: stoneCashew },
  mudCashew: { name: "Caju do Brejo", picture: mudCashew },
  goldCashew: { name: "Caju Dourado", picture: goldCashew },
  queenNut: { name: "Rainha Maturi", picture: queenNut },
};

function findPicture(frame: HTMLElement): HTMLImageElement {
  const picture = frame.querySelector("img");

  if (picture === null) {
    throw new Error("The frame of who is being fought has no picture.");
  }

  return picture;
}

/** The picture, the name and the health of who is being fought. */
export function createTargetFrame(): (
  target: Pick<Enemy, "id" | "kind" | "health"> | null,
) => void {
  const frame = findPart("target");
  const picture = findPicture(frame);
  const name = findPart("target-name");
  const health = createMeter(findPart("target-health"));
  let shown: string | null = null;

  return (target) => {
    frame.hidden = target === null;

    if (target === null) {
      shown = null;

      return;
    }

    health.show(target.health, ENEMIES[target.kind].health);

    if (target.id === shown) {
      return;
    }

    shown = target.id;
    picture.src = LOOKS[target.kind].picture;
    setText(name, LOOKS[target.kind].name);
    health.settle();
  };
}
