import { sin, time } from "three/tsl";

import { paint } from "../drawing/paint/paint";

/** The light that sleeps in the carved stones. It breathes slowly while nobody fights there. */
export const runeLight = paint("#ff9a2e").mul(sin(time.mul(1.3)).mul(0.22).add(0.78));
