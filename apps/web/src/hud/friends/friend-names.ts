const NAME = "Espadachim";

/** What people call somebody of the room. The number at the end of the id is their place in it. */
export function nameOfPlayer(id: string): string {
  const place = Number(id.split("-").at(-1));

  return Number.isInteger(place) && place > 0 ? `${NAME} ${place}` : NAME;
}
