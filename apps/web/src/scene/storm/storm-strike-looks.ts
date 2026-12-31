import type { StrikeKind } from "@nelcota/game";

import { BURSTS } from "../effects/burst-kinds";
import type { Splash } from "../effects/bursts";
import { LIGHT_SHAKE, PLAIN, SHAKE, type StrikeLook } from "../strikes/strike-look";
import { STORM_BURSTS } from "./storm-paint";

const STORM_CHIPS: readonly Splash[] = [
  { burst: STORM_BURSTS.sparks, height: 1 },
  { burst: STORM_BURSTS.glints, height: 1 },
];

const STORM_BLAST: readonly Splash[] = [
  { burst: STORM_BURSTS.manySparks, height: 0.6 },
  { burst: STORM_BURSTS.redEmbers, height: 0.6 },
];

/** How each blow of the runner of the storm is drawn, apart from its own lightning. */
export const STORM_STRIKE_LOOKS = {
  stormCut: { ...PLAIN, impact: { shake: LIGHT_SHAKE, biteSeconds: 0.03 } },
  stormFinish: {
    ...PLAIN,
    landing: [{ burst: STORM_BURSTS.sparks, height: 1.1 }],
    impact: { shake: SHAKE, biteSeconds: 0.05 },
  },
  goldenCut: { ...PLAIN, landing: [{ burst: STORM_BURSTS.glints, height: 1.1 }] },
  markedDagger: {
    ...PLAIN,
    landing: [{ burst: STORM_BURSTS.sparks, height: 1.2 }],
    impact: { shake: LIGHT_SHAKE, biteSeconds: 0 },
  },
  thunderTop: {
    ...PLAIN,
    trail: { burst: STORM_BURSTS.sparks, height: 0.9, shares: [0.2, 0.6] },
    landing: STORM_CHIPS,
    landingShake: 0.4,
    impact: { shake: SHAKE, biteSeconds: 0.05 },
  },
  heavyTop: {
    ...PLAIN,
    trail: { burst: STORM_BURSTS.sparks, height: 0.9, shares: [0.2, 0.6] },
    landing: STORM_BLAST,
    landingShake: 0.65,
    impact: { shake: SHAKE, biteSeconds: 0.06 },
  },
  greatTop: { ...PLAIN, landing: STORM_BLAST, landingShake: 1 },
  markJump: {
    ...PLAIN,
    landing: STORM_CHIPS,
    impact: { shake: SHAKE, biteSeconds: 0.02 },
  },
  absoluteJump: { ...PLAIN, landing: STORM_CHIPS, landingShake: 0.35 },
  stormReturn: { ...PLAIN, landing: STORM_BLAST, landingShake: 0.3 },
  stormExecution: {
    ...PLAIN,
    landing: STORM_CHIPS,
    impact: { shake: SHAKE, biteSeconds: 0 },
  },
  stormBurst: { ...PLAIN, landing: STORM_BLAST, landingShake: 0.7 },
  massacre: { ...PLAIN, landing: STORM_CHIPS, impact: { shake: LIGHT_SHAKE, biteSeconds: 0 } },
  stormAnswer: { ...PLAIN, landing: STORM_CHIPS },
  stormCage: PLAIN, // its walls already shine
  judgementCut: { ...PLAIN, landingShake: 0.12 },
  judgement: {
    ...PLAIN,
    landing: [
      { burst: STORM_BURSTS.manySparks, height: 0.6 },
      { burst: STORM_BURSTS.redEmbers, height: 0.8 },
      { burst: BURSTS.skyDust, height: 0.25 },
    ],
    landingShake: 1,
    landingFlash: { height: 1.4, size: 4.5, turn: 0.2 },
  },
} as const satisfies Partial<Record<StrikeKind, StrikeLook>>;
