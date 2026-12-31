---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,rs,go,py,java,kt,cs,php,rb,swift,dart,c,cpp}"
---

# Architecture rules

Use the simplest structure that keeps each part easy to find, read, test and change.

## Single responsibility (SRP)

- Each function, file and module has one reason to change. Keep together what changes together; separate what changes for different reasons.
- If a function's name needs "and", split it. Keep business rules apart from screen, database and external API code.
- Limits that the linter blocks: 4 parameters, 60 lines per function, 10 paths through it and 3 levels of nesting. When a function passes one, separate a part that has its own meaning; do not cut it in the middle.
- A file has at most 400 lines, without counting blank lines and comments. Divide it by subject before that.
- SRP is not one function per file. Do not split pieces that always change together or that only make sense when read together.

## No overengineering

- Build only what today's task needs. No interface, factory, wrapper, layer or option without a problem that exists now.
- A business rule lives in exactly one place. Code that only looks alike can repeat until the third use.
- There are two applications, the page and the game server, because the game is multiplayer. Another service, a queue or a cache needs a measured reason.
- Between two solutions that work, pick the one with fewer parts. If you think the bigger one is needed, explain why and ask first.
- When there is a real problem to solve, `patterns.md` goes from the problem to the simplest solution.

## Organization

- First by layer, then by subject: `packages/game/src/combat/`, `apps/web/src/scene/combat/`. The layers keep the rules of the game apart from the screen; the same subject has the same name in every layer.
- One subject uses another only through what it offers for that, with no circular dependencies.
- Authentication, logging, error handling and configuration live in one shared place. Everything else stays inside its subject until it really has to be shared.
- No dumping grounds such as `utils`, `common` or `misc`. Name the file after its subject: `money.ts`, `dates.ts`.
- In an existing project, keep its structure. Suggest a reorganization; do not do it without approval.

## Folders

```text
apps/
  web/              what the player opens
    src/
      app/          page, start, main loop. Connects the layers
      scene/        Three.js: models, camera, grass, effects
      hud/          HTML and CSS: health, skills, minimap, menus
      input/        keyboard, mouse and gamepad become commands
      audio/        music and sounds
      network/      sends commands, receives the state and corrects the page
    assets/         models, textures, icons and sounds that the player downloads
  server/           decides what happens, in Bun
    src/
      main.ts       starts the server
      rooms/        who is in each match, and its loop
      accounts/     who has an account, their sessions and the database
      contacts/     who is a friend of whom, who is online and who calls
      profiles/     the coins and the choices of each account
      migrations/   the versions of the database, made by drizzle-kit
packages/
  game/             rules of the game, used by the page and by the server
    src/
      game.ts       the only file the others import
      combat/       rules, numbers and tests of combat
      enemies/
      quests/
  protocol/         the messages between page and server, and their validation
tests/              paths that cross several parts, in the browser
```

Create a folder only when its first file exists.

| Part                                             | May import                                      |
| ------------------------------------------------ | ----------------------------------------------- |
| `packages/game`                                  | Itself and Three.js ImprovedNoise only          |
| `packages/protocol`                              | Itself and `@nelcota/game`                      |
| `apps/server`                                    | Itself, `@nelcota/game` and `@nelcota/protocol` |
| `scene/`, `hud/`, `input/`, `audio/` of the page | Itself and `@nelcota/game`, never each other    |
| `network/` of the page                           | Itself, `@nelcota/game` and `@nelcota/protocol` |
| `app/` of the page                               | Every layer of the page and both packages       |

- **`packages/game` hides everything behind `game.ts`**, the only file in the `exports` of its `package.json`. It starts a game from a seed, lets players join and leave, receives the commands of each one, advances one step and offers the state, for reading only, and the events of the step. How it stores the entities never appears in what it offers, so that can change without touching the rest.
- **The screen never decides.** A layer that wants something to happen sends a command. What depends on two layers, such as the point of the ground under the mouse, is passed by `app/`.
- **Numbers of the game live beside their rules:** the health of an enemy is in `enemies/` of the game. How it looks is in `scene/enemies/`, in a map from the enemy to its model. With `Record<EnemyKind, ...>`, a new enemy without a model is a type error.
- **Each library is in the `package.json` of the part that uses it, never in the root.** Bun installs them apart, and the import rule limits Three.js in `packages/game` to the deterministic ImprovedNoise math addon.
- **`assets/` holds only what the game loads.** The original art, such as `.blend` files and full-size images, stays out of the repository.
- The rules between folders are in `import/no-restricted-paths`, in `bunfig.toml`, and `lint/layers.test.ts` proves them. A new part needs its rules in both places.

## Multiplayer

- **The server decides.** It runs the game and holds the only true state. The page sends what the player wants, such as "walk to the left" or "use the whirlwind", never a position, a hit or an amount of damage.
- **Never one player.** Every rule in `packages/game` receives which player acted. Nothing there is called "the player", not even while the game is played alone.
- **The page guesses only its own player.** It runs the same rules to answer at once, and corrects itself when the state of the server arrives. Other players and enemies are drawn slightly in the past, between two states.
- **Every message is validated on arrival,** on both sides, with a maximum size. The server also limits how many each player sends per second, and takes who sent it from the connection, never from the message.
- **The game runs 60 steps per second and the server sends the state 20 times per second.** Send only what that player can see.
- **A player who loses the connection** can come back to the same match for a while. A match without players ends and frees its memory.

## Files and folders

- List the files before creating them. If a subject will have more than 10, divide it from the start: moving files later breaks the imports.
- A new package needs two applications that use it.
- One file needs no folder. Create the folder at the second file about the same subject.
- With more than 10 loose files, divide the folder by subject. Tests do not count. This does not apply to a folder that a tool requires, such as `migrations/`.
- Go at most 3 folders deep inside a subject.
- What only one subject uses stays inside it, style included. Move it up when a second one needs it, to the closest folder that holds both.
- The test sits beside the file it tests: `price.ts` and `price.test.ts`. A test that opens a browser ends in `.browser.test.ts`. Tests that cross several parts go in `tests/`, at the root.
- Name folders in lowercase, with hyphens, after the subject. Follow the language or the framework when it asks for something else, such as `order_items` in Rust or `[id]` in a route. The name must say what is inside without opening it.
- The root holds only configuration, documentation and the main folders.
- When you move files, update every import, script, configuration and document that names the old path, and leave no empty folder behind.

`lint/folders.test.ts` blocks what a machine can see: loose files, depth, names, empty folders, tests far from their file and code in the root. If a tool requires a different folder, add it to the lists at the top of `lint/folders.ts`, with the reason. Never raise a limit just to pass.
