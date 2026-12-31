---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Design pattern rules

A pattern is an answer to a problem. Start from the problem, never from the name of the pattern. The simplest code that works needs none.

## Before using one

1. Say in one sentence which problem exists **today**. "It may change later" is not a problem.
2. Look at how the project already solves the same problem, and do it the same way. Two solutions for one problem are worse than one imperfect solution.
3. Check the language, the framework and the installed libraries: many patterns are already there. `reuse.md` gives the order.
4. Try a function first. Most classic patterns were made for languages where everything is a class.

## From the problem to the solution

| Problem today                                               | Simple solution                                                                             | Not worth it when                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Several ways to do the same thing, chosen by a value        | A typed map of functions with the same inputs and result (Strategy)                         | Each case needs different fields of a union    |
| An action may wait before it runs                           | Store the request as a value and let the game decide its effect (Command)                   | A direct call finishes the work immediately    |
| An outside service has its own format, names or errors      | One file that calls it and translates it to the project's terms (Adapter)                   | It already speaks the project's terms          |
| Several parts must know that something changed              | A list of functions to call, or the framework's own state (Observer)                        | Only one part cares: call it directly          |
| Something has steps or states that must not mix             | A discriminated union with one shape per state                                              | It is only on or off                           |
| One connection or configuration for the whole application   | Create it at startup and pass it to the parts that need it                                  | Each match, request or test needs its own      |
| Creating something takes several steps or choices           | A function with a clear name, such as `createMatch` (Factory)                               | An object literal says the same                |
| Many optional settings                                      | A typed options object with defaults, such as `RoomOptions`                                 | A few required arguments are clear enough      |
| The same extra step around many operations, such as logging | The framework's middleware, or a function that receives another one (Decorator)             | It happens in one or two places                |
| One user action needs several parts in order                | One function that calls them, with the order visible (Facade)                               | It would only call one of them                 |
| Business rules mixed with the database                      | Functions such as `findOpenOrders` in one file, with the rules apart from them (Repository) | It would only repeat the ORM, method by method |

## Limits

- Never add a pattern only to look professional, to prepare for the future or to make a test easier to fake.
- Do not combine two patterns for one problem. If one is not enough, the problem may be another.
- Prefer composition to inheritance. Extend a class only when the framework asks for it.
- Create an interface for behavior, or a trait, when there are two real implementations. A fake for tests does not count as the second.
- Name the code after its subject, as in `damage-race.ts`. Follow the framework when it asks for a name.
- If a pattern makes the code harder to follow than the problem it solves, take it out.
- When you use one, tell the user in one line which problem it solves. Ask first when it adds a new layer to the whole project.

## Applying these choices in NelcotaGame

### Choosing how a hero fights

Use Strategy when the caller can ask every hero the same question. In [the damage race](../../packages/game/src/balance/damage-race.ts), `TACTICS` pairs each hero's fighting distance with a function that chooses movement and attacks. The race picks the plan once and runs it every step. A `Record<HeroKind, Tactics>` makes a missing hero a type error.

Keep the simulation separate from [the moves available in a real fight](../../packages/game/src/balance/hero-combat.ts). The swordswoman skips her guard against the stationary boss because it never hits back. She still needs her guard in a match.

### Following an attack from input to movement

The page sends a [Command](../../packages/game/src/players/command.ts) with the player's intent. The server's [Inbox](../../apps/server/src/rooms/inbox.ts) holds commands until the next step. [Combat](../../packages/game/src/combat/starts.ts) checks which move can start.

Before adding a list of actions, look for a rule that already answers the question. [Movement](../../packages/game/src/players/step-player.ts) uses [`wantOf`](../../packages/game/src/combat/action.ts) to tell whether holding attack keeps a combo going. Moving while shooting is a narrower rule. Its type and runtime check share one list, and the `switch` in `releaseOf` exposes the fields specific to each shot.

### Keeping a round consistent

The [room's `Phase`](../../apps/server/src/rooms/room.ts) groups the fields that belong together. Only a won round has results. A waiting room has no active round. Narrow the phase before reading those fields.

Keep mutable state inside its owner. [`createMatch`](../../packages/game/src/match.ts) gives each match its own fight and exposes the operations the server needs through [the game package](../../packages/game/src/game.ts). A rematch starts with a fresh [Round](../../apps/server/src/rooms/round.ts) so queued events and return positions stay in the old round.
