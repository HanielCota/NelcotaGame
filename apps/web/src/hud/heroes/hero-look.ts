/** The buttons that do something else with each hero. Everybody rolls in the same way. */
export type HeroMove = "swing" | "whirlwind" | "dash" | "parry" | "skySword";

/** What a button needs to say. */
export interface ButtonLook {
  readonly name: string;
  readonly icon: string;
}

/** The words of the page that change with the hero, as they are for most of them. */
export const USUAL_WORDS = {
  drinkKey: "F",
  drinkButton: "LB",
  chatKey: "C",
  sprint: "Correr",
} as const;

export type UsualWord = keyof typeof USUAL_WORDS;

export interface MoveLook extends ButtonLook {
  readonly about: string;
  /** What its damage is about. */
  readonly blow: string;
  /** What it gives to the friends, when it gives something. */
  readonly care?: string;
}

export interface HeroLook {
  readonly role: string;
  /** What comes before the role in a sentence. */
  readonly article: "a" | "o";
  /** The picture of the class. */
  readonly icon: string;
  readonly portrait: string;
  /** The whole body, without a background. */
  readonly art: string;
  /** Behind the hero, dark enough for light words. */
  readonly color: string;
  /** How it is to play with this one. */
  readonly about: string;
  readonly moves: Readonly<Record<HeroMove, MoveLook>>;
  /** The buttons that only some heroes have. */
  readonly more?: Readonly<Partial<Record<"form" | "clones" | "bomb", ButtonLook>>>;
  /** Where the page tells of something else than usual, such as another key. */
  readonly words?: Readonly<Partial<Record<UsualWord, string>>>;
}
