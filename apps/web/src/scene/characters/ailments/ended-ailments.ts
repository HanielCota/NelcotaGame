import type { AilmentKind, GroundPoint } from "@nelcota/game";

import type { ShownPerson } from "../people";

type Sufferer = Pick<ShownPerson, "id" | "x" | "z" | "ailment">;

/** Something that somebody has just got rid of. */
export interface EndedAilment extends GroundPoint {
  readonly kind: AilmentKind;
}

/** Tells, once, what each person had in the last picture and does not have anymore. */
export function createAilmentWatch(): (people: readonly Sufferer[]) => EndedAilment[] {
  let before = new Map<string, AilmentKind>();

  return (people) => {
    const ended = people.flatMap(({ id, x, z, ailment }) => {
      const kind = before.get(id);

      return kind === undefined || ailment?.kind === kind ? [] : [{ kind, x, z }];
    });

    before = new Map(
      people.flatMap(({ id, ailment }) => (ailment === null ? [] : [[id, ailment.kind]])),
    );

    return ended;
  };
}
