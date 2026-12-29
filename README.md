# Nelcota Game

A 3D multiplayer action RPG for the browser, seen from above, with an anime look.

The rules and checks come from Nelcota Infrastructure. For now, the page shows the first map, Campina do Orvalho: a ranch, a bandstand, a lagoon, a marsh, a quarry and the stone circle of the last fight. A swordswoman runs, rolls and fights through it, and the camera follows her. She trains with three dummies at the ranch, one of which strikes back. Its blows take health, which returns after a while without being hit: up to half in the field, and all of it at the ranch. Without health she falls, and rises at the ranch. The cashews of the wild trees are alive: they fall when somebody passes, wake up and attack. The ripe ones leap and the green ones throw nuts, always where a mark on the ground warns, and nobody follows her into the ranch. Four mini bosses, bigger and with a crown, guard side trails: the Caju de Pedra by the quarry falls like a rock, the Caju do Brejo west of the marsh leaps three times in a row, the Caju Dourado on the way from the quarry to the stone circle leaps from far, and the Rainha Maturi by the lagoon makes nuts rain. Nothing pushes or lifts them, with half of their health they roar and get faster, and they come back three minutes after a defeat. The game server does not exist yet: the match runs inside the page.

## Controls

| To                                  | Keyboard and mouse       | Phone                    | Gamepad             |
| ----------------------------------- | ------------------------ | ------------------------ | ------------------- |
| Run                                 | WASD or the arrows       | Hold the ground and drag | Left stick or cross |
| Attack, held for the combo of three | Left button, J or Enter  | "Atacar"                 | X                   |
| Roll                                | Space, Shift or K        | "Rolar"                  | A                   |
| Whirlwind                           | Right button or L        | "Furacão"                | Y                   |
| Dash that cuts                      | Q                        | "Investida"              | B                   |
| Guard, which answers a blow         | E                        | "Defesa"                 | RB                  |
| Sky sword, filled by the blows      | R                        | "Espada do Céu"          | RT                  |
| Rise after a fall                   | "Levantar", Enter or Esc | "Levantar"               | A                   |
| Travel to another place             | The plate under the map  | The plate under the map  | Not available yet   |
| Zoom                                | Wheel, or + and -        | Not available yet        | Not available yet   |

The mouse aims. Without it, each move turns to who is near.

The whirlwind, the dash and the sky sword are used when their button is released. Holding it shows on the ground how far the skill goes and marks who it would hit; Esc, a roll or sliding out of the button gives up. The mouse over the button of a skill also shows it.

## Commands

It needs [Bun](https://bun.com) 1.5 or later.

```sh
bun install             # once
bun run dev             # opens the game at http://localhost:4180
bun run fix             # formats and fixes what it can
bun run verify          # format, linter, types and fast tests
bun run verify:browser  # tests of the screens, in the installed Edge or Chrome
```

## Where things are

| Path                 | What it holds                                                        |
| -------------------- | -------------------------------------------------------------------- |
| `apps/web/`          | What the player opens: 3D scene, HUD, controls, sound and connection |
| `apps/server/`       | The game server, which decides what happens in each match            |
| `packages/game/`     | The rules of the game, used by the page and by the server            |
| `packages/protocol/` | The messages between page and server, and their validation           |
| `lint/`              | The checks of code, folders, styles and layers                       |

Each folder appears with its first file. The full rules are in `.claude/rules/architecture.md`.
