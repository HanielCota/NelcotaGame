import { describe, expect, test } from "bun:test";

import { type GroundPoint, hearthOf, type Hope } from "@nelcota/game";

import { ME } from "./match/shown-match";
import { type Falls, findFallStage, findRescue, findRescuePlace } from "./rescue";

const HOPE: Hope = {
  rebirthsLeft: 2,
  haul: null,
  vigil: null,
  canBossesHeal: true,
  isLost: false,
  losses: 0,
};
const UP = { kind: "free" } as const;
const DOWN = { kind: "fallen", steps: 90 } as const;
const FIRE = hearthOf(4);
const FIELD = { x: FIRE.x + 10, z: FIRE.z };
const BED = { x: FIRE.x + 2.3, z: FIRE.z };

interface Body extends GroundPoint {
  readonly action: { readonly kind: "free" } | { readonly kind: "fallen"; readonly steps: number };
}

/** Only what these questions read. */
function fall(player: Body, friends: readonly Body[], hope: Partial<Hope> = {}): Falls {
  return {
    phase: 4,
    hope: { ...HOPE, ...hope },
    player,
    friends: friends.map((friend, index) => ({
      ...friend,
      id: `friend-${index}`,
      nickname: `Amigo ${index}`,
    })),
  };
}

const standing = { action: UP, ...FIELD };
const fallen = { action: DOWN, ...FIELD };
const lying = { action: DOWN, ...BED };

describe("who stands", () => {
  test("goes to the campfire while the cats still bring who fell", () => {
    const match = fall(standing, [standing, fallen]);

    expect(findRescuePlace(match)).toEqual(FIRE);
    expect(findRescue(match)).toEqual({
      names: ["Amigo 1"],
      lying: null,
      meters: 10,
      vigilSteps: 0,
    });
  });

  test("goes to the closest one beside the fire, and sees only the time of that one", () => {
    const far = { action: DOWN, x: FIRE.x - 2.3, z: FIRE.z };
    const match = fall(standing, [far, lying], { vigil: { who: "friend-1", steps: 7 } });
    const other = fall(standing, [far, lying], { vigil: { who: "friend-0", steps: 7 } });

    expect(findRescuePlace(match)).toEqual(BED);
    expect(findRescue(match)).toMatchObject({ lying: "Amigo 1", vigilSteps: 7 });
    expect(findRescue(other)).toMatchObject({ lying: "Amigo 1", vigilSteps: 0 });
  });

  test("beside two of them, sees the one that the match helps: who fell first", () => {
    const between = { action: UP, x: BED.x, z: BED.z + 0.9 };
    const older = { action: { kind: "fallen", steps: 900 } as const, x: BED.x, z: BED.z + 2 };
    const match = fall(between, [lying]);

    expect(findRescue(match)?.lying).toBe("Amigo 0");
    expect(
      findRescue({
        ...match,
        friends: [...match.friends, { ...older, id: "older", nickname: "Bia" }],
      })?.lying,
    ).toBe("Bia");
  });
});

test.each([
  ["everybody stands", fall(standing, [standing])],
  ["nobody may come back", fall(standing, [fallen], { rebirthsLeft: 0 })],
  ["the phase is lost", fall(fallen, [fallen], { isLost: true })],
  ["they play alone", fall(fallen, [])],
])("nobody is called to the campfire when %s", (_, match) => {
  expect(findRescuePlace(match)).toBeNull();
  expect(findRescue(match)).toBeNull();
});

test("who is on the ground sees where they stand again, and can help nobody", () => {
  const match = fall(lying, [fallen, standing]);

  expect(findRescuePlace(match)).toEqual(BED);
  expect(findRescue(match)).toBeNull();
});

test.each([
  [null, fall(standing, [])],
  [null, fall({ ...fallen, action: { kind: "fallen", steps: 5 } }, [standing])],
  ["waiting", fall(fallen, [fallen], { haul: { who: "friend-0", steps: 9 } })],
  ["taken", fall(fallen, [standing], { haul: { who: ME, steps: 9 } })],
  // The last meters are already beside the fire, but the cats did not finish.
  ["taken", fall(lying, [standing], { haul: { who: ME, steps: 9 } })],
  ["lying", fall(lying, [standing], { haul: { who: ME, steps: 200 } })],
  ["lying", fall(lying, [standing])],
  ["helped", fall(lying, [standing], { vigil: { who: ME, steps: 9 } })],
] as const)("who fell is told %p", (stage, match) => {
  expect(findFallStage(match)).toBe(stage);
});
