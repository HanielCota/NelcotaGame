import { findInput, findPart, setText } from "../page";

interface NicknameRules {
  mostLetters: number;
  /** Null when nobody could have this name. */
  read: (text: string) => string | null;
  /** Null goes back to the name of the class. */
  onChoose: (nickname: string | null) => void;
}

const PROBLEM = "Use letras, números, espaço, ponto, hífen ou sublinhado.";

/** The window where people choose what the friends call them. Gives the way to open it. */
export function createNicknameWindow({
  mostLetters,
  read,
  onChoose,
}: NicknameRules): (now: string | null) => void {
  const dialog = findPart("nickname");
  const form = findPart("nickname-form");
  const input = findInput("nickname-input");
  const problem = findPart("nickname-problem");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The window of the nickname is not a dialog.");
  }

  function tell(text: string): void {
    setText(problem, text);
    input.ariaInvalid = String(text !== "");
  }

  input.maxLength = mostLetters;
  input.addEventListener("input", () => {
    tell("");
  });
  findPart("nickname-cancel").addEventListener("click", () => {
    dialog.close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const isEmpty = input.value.trim() === "";
    const nickname = isEmpty ? null : read(input.value);

    if (nickname === null && !isEmpty) {
      tell(PROBLEM);
      input.focus();

      return;
    }

    onChoose(nickname);
    dialog.close();
  });

  return (now) => {
    input.value = now ?? "";
    tell("");
    dialog.showModal();
    input.select();
  };
}
