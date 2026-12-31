import { AIMED_SKILLS, type AimedSkill, type HeroKind, isHeldMove, type Want } from "@nelcota/game";

/** A skill that somebody is still aiming, and what they hold to do it. */
interface AimedPress {
  skill: AimedSkill;
  holder: string;
}

/** What they do at once takes the place of a skill that was still being aimed. */
const CANCELS_AIM: ReadonlySet<Want> = new Set(["dodge", "parry", "rise"]);

function toAimedSkill(want: Want): AimedSkill | undefined {
  return AIMED_SKILLS.find((skill) => skill === want);
}

/**
 * What was asked for since the last picture, by any key, button or finger. The attack repeats while
 * something holds it. A skill that goes to a place is only used when it is released, so holding it
 * shows how far it goes, and a new press of the attack gives up on it. Everything else happens on
 * the way down, and so does a move that lasts for as long as its button is held.
 */
export class Presses {
  private readonly pressed = new Set<Want>();
  /** Everything that holds the attack now, by its own name. */
  private readonly holders = new Set<string>();
  /** Everything that holds a move that lasts. */
  private readonly lasting = new Set<string>();
  private hero: HeroKind | null = null;
  private aimed: AimedPress | null = null;
  private pointedAt: AimedSkill | null = null;

  /** Some moves of a hero last for as long as they are held, and the same button only aims for another one. */
  playWith(hero: HeroKind): void {
    if (this.hero !== hero) {
      this.hero = hero;
      this.lasting.clear();
    }
  }

  /** Without anything held, everything happens at once. */
  press(want: Want): void {
    this.pressed.add(want);

    if (CANCELS_AIM.has(want)) {
      this.aimed = null;
    }
  }

  /** Something went down, and `release` or `cancel` will tell when the same holder goes up. */
  hold(want: Want, holder: string): void {
    if (this.hero !== null && isHeldMove(this.hero, want)) {
      this.aimed = null;
      this.lasting.add(holder);
      this.press(want);

      return;
    }

    const skill = toAimedSkill(want);

    if (skill !== undefined) {
      this.aimed = { skill, holder };

      return;
    }

    if (want === "swing") {
      if (this.cancelAim()) {
        return; // this press only gave up on the skill
      }

      this.holders.add(holder);
    }

    this.press(want); // even when it is released before the next picture
  }

  release(holder: string): void {
    this.holders.delete(holder);
    this.lasting.delete(holder);

    if (this.aimed?.holder === holder) {
      this.pressed.add(this.aimed.skill);
      this.aimed = null;
    }
  }

  /** Lets it go without using the skill. */
  cancel(holder: string): void {
    this.holders.delete(holder);
    this.lasting.delete(holder);

    if (this.aimed?.holder === holder) {
      this.aimed = null;
    }
  }

  /** Tells if there was a skill to give up on. */
  cancelAim(): boolean {
    const wasAiming = this.aimed !== null;

    this.aimed = null;

    return wasAiming;
  }

  cancelAll(): void {
    this.holders.clear();
    this.lasting.clear();
    this.aimed = null;
    this.pointedAt = null;
  }

  /** The mouse stopped over the button of a skill, or left it. */
  pointAt(want: Want | null): void {
    this.pointedAt = want === null ? null : (toAimedSkill(want) ?? null);
  }

  /** The skill whose reach the person wants to see now. */
  readAimedSkill(): AimedSkill | null {
    return this.aimed?.skill ?? this.pointedAt;
  }

  /** If something still holds a move that lasts. */
  isHolding(): boolean {
    return this.lasting.size > 0;
  }

  take(): Want[] {
    if (this.holders.size > 0) {
      this.pressed.add("swing");
    }

    const taken = [...this.pressed];

    this.pressed.clear();

    return taken;
  }
}
