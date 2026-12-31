import { findPart, setText } from "../page";

export interface WatchedFriend {
  readonly nickname: string;
  /** There is somebody else to see. */
  readonly hasOthers: boolean;
}

/** Which friend is on the screen of who fell, between two arrows that change them. */
export function createWatchLine(
  onTurn: (places: 1 | -1) => void,
): (friend: WatchedFriend | null) => void {
  const line = findPart("watch");
  const name = findPart("watch-name");
  const arrows = [
    { button: findPart("watch-before"), places: -1 },
    { button: findPart("watch-next"), places: 1 },
  ] as const;

  for (const { button, places } of arrows) {
    button.addEventListener("click", () => {
      onTurn(places);
    });
    // The mouse does not take the focus from the game, or the next Space would press this again.
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
  }

  return (friend) => {
    line.hidden = friend === null;

    if (friend === null) {
      return;
    }

    setText(name, friend.nickname);

    for (const { button } of arrows) {
      button.hidden = !friend.hasOthers;
    }
  };
}
