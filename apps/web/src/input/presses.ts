import {
  AIMED_SKILLS,
  type AimedSkill,
  endsWithAttack,
  type HeroKind,
  startsAtOnce,
  type Want,
} from "@nelcota/game";

/** A skill that somebody is still aiming, and what they hold to do it. */
interface AimedPress {
  skill: AimedSkill;
  holder: string;
}

/** What they do at once takes the place of a skill that was still being aimed. */
const CANCELS_AIM: ReadonlySet<Want> = new Set(["dodge", "parry"]);

function toAimedSkill(want: Want): AimedSkill | undefined {
  return AIMED_SKILLS.find((skill) => skill === want);
}

/**
 * What was asked for since the last picture, by any key, button or finger. The attack repeats while
 * something holds it. A skill that goes to a place is only used when it is released, so holding it
 * shows how far it goes, and a new press of the attack gives up on it. Everything else happens on
 * the way down, and so do the skills of a hero that need no aim.
 */
export class Presses {
  private readonly pressed = new Set<Want>();
  /** Everything that holds the attack now, by its own name. */
  private readonly holders = new Set<string>();
  private played: HeroKind | null = null;
  private aimed: AimedPress | null = null;
  private pointedAt: AimedSkill | null = null;

  /** The same button starts a skill at once for one hero, and only aims for another one. */
  playWith(hero: HeroKind): void {
    this.played = hero;
  }

  /** Whose buttons these are. Null before anybody is chosen. */
  get hero(): HeroKind | null {
    return this.played;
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
    if (this.hero !== null && endsWithAttack(this.hero, want)) {
      this.holders.clear(); // an attack that was already held would end the skill at once
    }

    if (this.hero !== null && startsAtOnce(this.hero, want)) {
      this.aimed = null;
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

    if (this.aimed?.holder === holder) {
      this.pressed.add(this.aimed.skill);
      this.aimed = null;
    }
  }

  /** Lets it go without using the skill. */
  cancel(holder: string): void {
    this.holders.delete(holder);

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

  take(): Want[] {
    if (this.holders.size > 0) {
      this.pressed.add("swing");
    }

    const taken = [...this.pressed];

    this.pressed.clear();

    return taken;
  }
}
