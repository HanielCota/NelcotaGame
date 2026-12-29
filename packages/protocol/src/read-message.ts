import * as v from "valibot";

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // no message is undefined, so the check after this one refuses it
  }
}

/** The only door for what arrives from the network. Null when it is not what was expected. */
export function readMessage<Output>(
  schema: v.GenericSchema<unknown, Output>,
  text: string,
  longest: number,
): Output | null {
  if (text.length > longest) {
    return null;
  }

  const result = v.safeParse(schema, parseJson(text), { abortEarly: true });

  return result.success ? result.output : null;
}
