import farmUrl from "../../../assets/sounds/background/farm.mp3";
import bossMusicUrl from "../../../assets/sounds/background/music-boss.mp3";
import themeMusicUrl from "../../../assets/sounds/background/music-theme.mp3";
import stonesUrl from "../../../assets/sounds/background/stones.mp3";
import waterUrl from "../../../assets/sounds/background/water.mp3";
import eclipseBurstUrl from "../../../assets/sounds/eclipse/eclipse-burst.mp3";
import moonCallUrl from "../../../assets/sounds/eclipse/moon-call.mp3";
import moonCloseUrl from "../../../assets/sounds/eclipse/moon-close.mp3";
import shadowStepUrl from "../../../assets/sounds/eclipse/shadow-step.mp3";
import starHitUrl from "../../../assets/sounds/eclipse/star-hit.mp3";
import starShotUrl from "../../../assets/sounds/eclipse/star-shot.mp3";
import starVolleyUrl from "../../../assets/sounds/eclipse/star-volley.mp3";
import totalEclipseUrl from "../../../assets/sounds/eclipse/total-eclipse.mp3";
import blastUrl from "../../../assets/sounds/enemies/blast.mp3";
import bossAngryUrl from "../../../assets/sounds/enemies/boss-angry.mp3";
import bossBlastUrl from "../../../assets/sounds/enemies/boss-blast.mp3";
import bossDefeatedUrl from "../../../assets/sounds/enemies/boss-defeated.mp3";
import bossHitUrl from "../../../assets/sounds/enemies/boss-hit.mp3";
import branchShakeUrl from "../../../assets/sounds/enemies/branch-shake.mp3";
import cashewDefeatedUrl from "../../../assets/sounds/enemies/cashew-defeated.mp3";
import enemyLandUrl from "../../../assets/sounds/enemies/enemy-land.mp3";
import hitUrl from "../../../assets/sounds/enemies/hit.mp3";
import iceBreakUrl from "../../../assets/sounds/ice/ice-break.mp3";
import iceFreezeUrl from "../../../assets/sounds/ice/ice-freeze.mp3";
import iceHitUrl from "../../../assets/sounds/ice/ice-hit.mp3";
import iceShotUrl from "../../../assets/sounds/ice/ice-shot.mp3";
import iceVolleyUrl from "../../../assets/sounds/ice/ice-volley.mp3";
import polarShotUrl from "../../../assets/sounds/ice/polar-shot.mp3";
import counterCutUrl from "../../../assets/sounds/moves/counter-cut.mp3";
import counterFinishUrl from "../../../assets/sounds/moves/counter-finish.mp3";
import dashUrl from "../../../assets/sounds/moves/dash.mp3";
import deflectPerfectUrl from "../../../assets/sounds/moves/deflect-perfect.mp3";
import deflectUrl from "../../../assets/sounds/moves/deflect.mp3";
import guardUrl from "../../../assets/sounds/moves/guard.mp3";
import rollUrl from "../../../assets/sounds/moves/roll.mp3";
import swingSpinUrl from "../../../assets/sounds/moves/swing-spin.mp3";
import swingUrl from "../../../assets/sounds/moves/swing.mp3";
import whirlwindUrl from "../../../assets/sounds/moves/whirlwind.mp3";
import blessedUrl from "../../../assets/sounds/news/blessed.mp3";
import coinUrl from "../../../assets/sounds/news/coin.mp3";
import pressUrl from "../../../assets/sounds/news/press.mp3";
import questDoneUrl from "../../../assets/sounds/news/quest-done.mp3";
import victoryUrl from "../../../assets/sounds/news/victory.mp3";
import healUrl from "../../../assets/sounds/people/heal.mp3";
import heroFallUrl from "../../../assets/sounds/people/hero-fall.mp3";
import heroHurtUrl from "../../../assets/sounds/people/hero-hurt.mp3";
import stepUrl from "../../../assets/sounds/people/step.mp3";
import riquinhoLaughUrl from "../../../assets/sounds/pets/riquinho-laugh.mp3";
import powerFullUrl from "../../../assets/sounds/sky/power-full.mp3";
import skyCallUrl from "../../../assets/sounds/sky/sky-call.mp3";
import skyLandUrl from "../../../assets/sounds/sky/sky-land.mp3";
import skyPartUrl from "../../../assets/sounds/sky/sky-part.mp3";
import thunderUrl from "../../../assets/sounds/sky/thunder.mp3";

interface EffectFile {
  readonly url: string;
  readonly volume: number;
  /** How much the pitch may change each time, so a repeated sound does not tire. */
  readonly variation: number;
}

interface LoopFile {
  readonly url: string;
  readonly volume: number;
  /** The file goes on a little after this, so the jump back is never heard. */
  readonly loopSeconds: number;
}

export const EFFECT_FILES = {
  swing: { url: swingUrl, volume: 0.5, variation: 0.08 },
  swingSpin: { url: swingSpinUrl, volume: 0.6, variation: 0.05 },
  roll: { url: rollUrl, volume: 0.4, variation: 0.06 },
  dash: { url: dashUrl, volume: 0.6, variation: 0.04 },
  whirlwind: { url: whirlwindUrl, volume: 0.65, variation: 0 },
  guard: { url: guardUrl, volume: 0.45, variation: 0.04 },
  deflect: { url: deflectUrl, volume: 0.7, variation: 0.04 },
  deflectPerfect: { url: deflectPerfectUrl, volume: 0.8, variation: 0.02 },
  counterCut: { url: counterCutUrl, volume: 0.6, variation: 0.04 },
  counterFinish: { url: counterFinishUrl, volume: 0.75, variation: 0.03 },
  skyCall: { url: skyCallUrl, volume: 0.6, variation: 0 },
  skyLand: { url: skyLandUrl, volume: 1, variation: 0 },
  skyPart: { url: skyPartUrl, volume: 0.5, variation: 0 },
  thunder: { url: thunderUrl, volume: 0.6, variation: 0.08 },
  powerFull: { url: powerFullUrl, volume: 0.55, variation: 0 },
  iceShot: { url: iceShotUrl, volume: 0.32, variation: 0.08 },
  iceVolley: { url: iceVolleyUrl, volume: 0.38, variation: 0.03 },
  polarShot: { url: polarShotUrl, volume: 0.6, variation: 0.02 },
  iceHit: { url: iceHitUrl, volume: 0.42, variation: 0.12 },
  iceFreeze: { url: iceFreezeUrl, volume: 0.55, variation: 0.05 },
  iceBreak: { url: iceBreakUrl, volume: 0.7, variation: 0.05 },
  starShot: { url: starShotUrl, volume: 0.32, variation: 0.08 },
  starHit: { url: starHitUrl, volume: 0.42, variation: 0.12 },
  starVolley: { url: starVolleyUrl, volume: 0.4, variation: 0.02 },
  moonCall: { url: moonCallUrl, volume: 0.45, variation: 0.03 },
  moonClose: { url: moonCloseUrl, volume: 0.5, variation: 0.03 },
  shadowStep: { url: shadowStepUrl, volume: 0.5, variation: 0.05 },
  // Its notes and its silence belong to moments of the move, so its pitch never changes.
  totalEclipse: { url: totalEclipseUrl, volume: 0.9, variation: 0 },
  eclipseBurst: { url: eclipseBurstUrl, volume: 0.75, variation: 0.03 },
  hit: { url: hitUrl, volume: 0.65, variation: 0.1 },
  bossHit: { url: bossHitUrl, volume: 0.7, variation: 0.08 },
  cashewDefeated: { url: cashewDefeatedUrl, volume: 0.75, variation: 0.1 },
  bossDefeated: { url: bossDefeatedUrl, volume: 1, variation: 0 },
  branchShake: { url: branchShakeUrl, volume: 0.4, variation: 0.1 },
  enemyLand: { url: enemyLandUrl, volume: 0.5, variation: 0.1 },
  blast: { url: blastUrl, volume: 0.55, variation: 0.08 },
  bossBlast: { url: bossBlastUrl, volume: 0.9, variation: 0.04 },
  bossAngry: { url: bossAngryUrl, volume: 0.9, variation: 0 },
  heroHurt: { url: heroHurtUrl, volume: 0.7, variation: 0.05 },
  heroFall: { url: heroFallUrl, volume: 0.7, variation: 0 },
  step: { url: stepUrl, volume: 0.16, variation: 0.12 },
  coin: { url: coinUrl, volume: 0.45, variation: 0.05 },
  heal: { url: healUrl, volume: 0.5, variation: 0.05 },
  blessed: { url: blessedUrl, volume: 0.6, variation: 0 },
  questDone: { url: questDoneUrl, volume: 0.7, variation: 0 },
  victory: { url: victoryUrl, volume: 0.8, variation: 0 },
  riquinhoLaugh: { url: riquinhoLaughUrl, volume: 0.22, variation: 0.06 },
  press: { url: pressUrl, volume: 0.4, variation: 0.03 },
} as const satisfies Record<string, EffectFile>;

export type EffectName = keyof typeof EFFECT_FILES;

export const MUSIC_FILES = {
  theme: { url: themeMusicUrl, volume: 0.5, loopSeconds: 61.08 },
  boss: { url: bossMusicUrl, volume: 0.55, loopSeconds: 41.141 },
} as const satisfies Record<string, LoopFile>;

export type MusicName = keyof typeof MUSIC_FILES;

export const AMBIENCE_FILES = {
  farm: { url: farmUrl, volume: 0.3, loopSeconds: 20 },
  water: { url: waterUrl, volume: 0.35, loopSeconds: 20 },
  stones: { url: stonesUrl, volume: 0.4, loopSeconds: 20 },
} as const satisfies Record<string, LoopFile>;

export type AmbienceName = keyof typeof AMBIENCE_FILES;
