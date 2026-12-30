import type { Command } from "../../players/command";
import type { Foe } from "../foe";

/** The only foe that the moves go to, or undefined when the aim is free. */
export function lockedFoe({ lockedOn }: Command, foes: readonly Foe[]): Foe | undefined {
  return lockedOn === null ? undefined : foes.find(({ id }) => id === lockedOn);
}

/** Points at who the aim is locked on, wherever they are now. Who died or left locks nobody. */
export function followLock(command: Command, foes: readonly Foe[]): Command {
  if (command.lockedOn === null) {
    return command;
  }

  const foe = lockedFoe(command, foes);

  return foe === undefined
    ? { ...command, lockedOn: null }
    : { ...command, target: { x: foe.x, z: foe.z } };
}
