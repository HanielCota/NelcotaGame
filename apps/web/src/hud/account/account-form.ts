import { findPart, setText } from "../page";

export type Field = "name" | "username" | "email" | "password" | "currentPassword";

/** What was typed. A field that the form does not have is empty. */
export type Values = Readonly<Record<Field, string>>;

/** What went wrong, and the field that fixes it. Null when it is none of them. */
export interface AccountTrouble {
  text: string;
  field: Field | null;
}

/** Null when it worked. */
export type Send = (values: Values) => Promise<AccountTrouble | null>;

export type FieldLimits = Readonly<Record<Field, { least: number; most: number }>>;

const LOST: AccountTrouble = {
  text: "Algo deu errado. Recarregue a página para tentar de novo.",
  field: null,
};

export function findForm(page: string): HTMLFormElement {
  const form = findPart(`${page}-form`);

  if (!(form instanceof HTMLFormElement)) {
    throw new Error(`The page "${page}" of the account has no form.`);
  }

  return form;
}

type Fields = ReadonlyMap<string, HTMLInputElement>;

/** The fields of a form, by the name of each one. */
function findFields(form: HTMLFormElement, limits: FieldLimits): Fields {
  const inputs = new Map([...form.querySelectorAll("input")].map((input) => [input.name, input]));

  for (const [name, { least, most }] of Object.entries(limits)) {
    const input = inputs.get(name);

    if (input !== undefined) {
      input.minLength = least;
      input.maxLength = most;
    }
  }

  return inputs;
}

function readValues(fields: Fields): Values {
  const read = (field: Field): string => fields.get(field)?.value ?? "";

  return {
    name: read("name"),
    username: read("username"),
    email: read("email"),
    password: read("password"),
    currentPassword: read("currentPassword"),
  };
}

/** Puts an eye over each password, which shows and hides it. Gives the way to hide them again. */
function addReveals(fields: Fields): () => void {
  const template = findPart("reveal-template");
  const hides = [...fields.values()]
    .filter(({ type }) => type === "password")
    .map((input) => {
      const reveal =
        template instanceof HTMLTemplateElement
          ? template.content.firstElementChild?.cloneNode(true)
          : null;

      if (!(reveal instanceof HTMLButtonElement)) {
        throw new Error("The page has no button that shows a password.");
      }

      const show = (isShown: boolean): void => {
        input.type = isShown ? "text" : "password";
        reveal.ariaPressed = String(isShown);
      };

      reveal.setAttribute("aria-controls", input.id);
      reveal.addEventListener("click", () => {
        show(input.type === "password");
      });
      input.after(reveal);

      return () => {
        show(false);
      };
    });

  return () => {
    for (const hide of hides) {
      hide();
    }
  };
}

function tell(problem: HTMLElement, fields: Fields, { text, field }: AccountTrouble): void {
  const input = field === null ? undefined : fields.get(field);

  setText(problem, text);

  if (input !== undefined) {
    input.ariaInvalid = "true";
    input.focus();
  }
}

/** One request at a time, and the trouble beside who can fix it. Gives the way to empty the form. */
export function connectForm(
  page: string,
  limits: FieldLimits,
  { send, onDone }: { send: Send; onDone: () => void },
): () => void {
  const form = findForm(page);
  const problem = findPart(`${page}-problem`);
  const submit = findPart(`${page}-submit`);
  const fields = findFields(form, limits);
  const hidePasswords = addReveals(fields);
  let isSending = false;
  let revision = 0;

  function clear(): void {
    setText(problem, "");

    for (const input of fields.values()) {
      input.ariaInvalid = null;
    }
  }

  async function submitOnce(): Promise<void> {
    const asked = revision;

    isSending = true;
    submit.ariaDisabled = "true"; // it is never disabled, because it would lose the focus
    clear();

    try {
      const trouble = await send(readValues(fields));

      if (revision !== asked) {
        return;
      }

      if (trouble === null) {
        onDone();

        return;
      }

      tell(problem, fields, trouble);
    } catch (error) {
      console.error(error);

      if (revision === asked) {
        tell(problem, fields, LOST);
      }
    } finally {
      isSending = false;
      submit.ariaDisabled = "false";
    }
  }

  form.addEventListener("input", () => {
    revision += 1;
    clear();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!isSending) {
      submitOnce().catch(console.error);
    }
  });

  return () => {
    revision += 1;
    form.reset();
    clear();
    hidePasswords();
  };
}
