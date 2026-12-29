import * as v from "valibot";

/** The only door for what arrives from the network. Gives null when it is not what was expected. */
export function createReader<Output>(
  schema: v.GenericSchema<unknown, Output>,
  longest: number,
): (text: string) => Output | null {
  // A text that is too long stops before it is parsed.
  const message = v.pipe(v.string(), v.maxLength(longest), v.parseJson(), schema);

  return (text) => {
    const result = v.safeParse(message, text, { abortEarly: true });

    return result.success ? result.output : null;
  };
}
