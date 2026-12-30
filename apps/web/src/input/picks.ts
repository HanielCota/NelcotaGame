/** The card that somebody picks with a key or with the cross of a gamepad. */
export class Picks {
  /** If there is something to pick now. */
  private hasCards = false;
  private picked: number | null = null;
  /** A cross that picked a card only walks again after somebody lets it go. */
  private heldCross: readonly number[] = [];
  private isCrossBusy = false;

  /** What was picked since the last time. The cross picks from now on only when there are cards. */
  take(hasCards: boolean): number | null {
    const { picked } = this;

    this.picked = null;
    this.hasCards = hasCards;

    return picked;
  }

  pick(place: number): void {
    this.picked = place;
  }

  /** Reads which arms of the cross are down. True while it picks, and so does not walk. */
  readCross(pressed: readonly number[]): boolean {
    const fresh = pressed.find((place) => !this.heldCross.includes(place));

    this.heldCross = pressed;
    this.isCrossBusy = this.isCrossBusy && pressed.length > 0;

    if (this.hasCards && fresh !== undefined) {
      this.isCrossBusy = true;
      this.pick(fresh);
    }

    return this.isCrossBusy;
  }
}
