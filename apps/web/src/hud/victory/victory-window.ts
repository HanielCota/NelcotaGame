import type { HeroKind, OutfitName, Tally } from "@nelcota/game";

import { HERO_LOOKS } from "../heroes/hero-looks";
import { artOf } from "../heroes/outfit-looks";
import { describeAmount } from "../numbers";
import { findPart, setText } from "../page";

/** What one person did in the match that everybody won. */
export interface VictoryResult extends Tally {
  readonly id: string;
  readonly nickname: string;
  readonly hero: HeroKind;
  readonly outfit: OutfitName | null;
}

export interface VictoryWindow {
  isOpen: () => boolean;
  show: (results: readonly VictoryResult[], you: string, isShared: boolean) => void;
}

interface VictoryActions {
  /** Another match, with the same people. */
  onAgain: () => void;
  onLeave: () => void;
}

const NUMBERS = [
  ["damage", "Dano"],
  ["care", "Cura e escudo"],
  ["defeats", "Inimigos"],
  ["falls", "Quedas"],
] as const satisfies readonly (readonly [keyof Tally, string])[];

function createPart(tag: keyof HTMLElementTagNameMap, text: string, className = ""): HTMLElement {
  const part = document.createElement(tag);

  part.className = className;
  part.textContent = text;

  return part;
}

function createPicture({ hero, outfit }: VictoryResult): HTMLElement {
  const box = document.createElement("div");
  const picture = document.createElement("img");

  box.className = "picture";
  picture.src = artOf(hero, outfit);
  picture.alt = "";
  box.append(picture);

  return box;
}

function createNumbers(result: VictoryResult): HTMLElement {
  const numbers = document.createElement("dl");

  numbers.append(
    ...NUMBERS.flatMap(([name, title]) => [
      createPart("dt", title),
      createPart("dd", describeAmount(result[name])),
    ]),
  );

  return numbers;
}

function createPerson(result: VictoryResult, isMe: boolean): HTMLElement {
  const { nickname, hero } = result;
  const person = document.createElement("li");
  const plate = document.createElement("div");
  const { role, color } = HERO_LOOKS[hero];

  plate.className = "plate";
  plate.append(
    createPart("h3", nickname),
    createPart("p", isMe ? `Você: ${role}` : role, "role"),
    createNumbers(result),
  );
  person.dataset["wears"] = hero;
  person.style.setProperty("--hero", color);
  person.toggleAttribute("data-me", isMe);
  person.append(createPicture(result), plate);

  return person;
}

/**
 * The end of a match: everybody who won it, what each one did and what this person received. It stays
 * open while they read it, even if the others already went back to the room.
 */
export function createVictoryWindow({ onAgain, onLeave }: VictoryActions): VictoryWindow {
  const dialog = findPart("victory");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The window of the victory is not a dialog.");
  }

  const people = findPart("victory-people");
  const coins = findPart("victory-coins");
  const again = findPart("victory-again");
  const leave = findPart("victory-leave");

  again.addEventListener("click", () => {
    dialog.close();
    onAgain();
  });
  leave.addEventListener("click", () => {
    dialog.close();
    onLeave();
  });

  return {
    isOpen: () => dialog.open,
    show(results, you, isShared) {
      const mine = results.find(({ id }) => id === you);

      people.replaceChildren(...results.map((result) => createPerson(result, result.id === you)));
      setText(coins, `+${describeAmount(mine?.coins ?? 0)}`);
      setText(leave, isShared ? "Sair da sala" : "Voltar ao início");

      if (!dialog.open) {
        dialog.showModal();
      }
    },
  };
}
