<div align="center">

<img src="apps/web/assets/preview/card.jpg" alt="Caju Bravo: the swordswoman with a sword on her shoulder and the archer aiming her bow, beside the name of the game" width="840">

<h1>Caju Bravo</h1>

**The cashews woke up angry. Call your friends.**

A 3D action RPG with an anime look, for up to four people, right in the browser.

[![Verify](https://github.com/Nelcota/NelcotaGame/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/Nelcota/NelcotaGame/actions/workflows/verify.yml)
![Bun 1.5](https://img.shields.io/badge/Bun-1.5-33201a?logo=bun&logoColor=white)
![Three.js with WebGPU](https://img.shields.io/badge/Three.js-WebGPU-bf3220?logo=threedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3f7a1c?logo=typescript&logoColor=white)

[Play Caju Bravo](https://game.nelcota.com/) · [How to play](docs/gameplay.md) · [Accounts](docs/accounts.md) · [Publishing](docs/publishing.md) · [Performance](docs/performance.md)

[Server health](https://game.nelcota.com/health) · [Local metrics](http://localhost:4180/?stats) · [Load tests](docs/performance.md#multiplayer-load) · [Dokploy](https://deploy.nelcota.com) · [Sentry](https://nelcota.sentry.io/projects/caju-bravo/) · [Monitoring setup](docs/publishing.md#browser-error-reporting)

</div>

## The game

Defeat four mini bosses, bring down the **Cajuzão**, king of the cashews, and do it again at sunset and under the moon. Then follow the trail to the **Praia do Cajueiro** and to the **Sertão em Brasa**, each with its own map and its own king. Each of the five phases hits harder than the last, and leaves a chestnut. The five of them open the last fight, inside the oldest cashew tree of all, where the **Caju Bravo** sleeps.

|                                                                                                              | Hero                 | Style                                                                                         |
| :----------------------------------------------------------------------------------------------------------: | -------------------- | --------------------------------------------------------------------------------------------- |
|    <img src="apps/web/assets/portraits/heroes/heroine.webp" alt="Portrait of the swordswoman" width="72">    | **Espadachim**       | Fights up close: whirlwind, dash, guard and a sky sword                                       |
|   <img src="apps/web/assets/portraits/heroes/ice-archer.webp" alt="Portrait of the ice archer" width="72">   | **Arqueira**         | Fights from far: slows, freezes and leaps out of trouble                                      |
| <img src="apps/web/assets/portraits/heroes/vampire-maid.webp" alt="Portrait of the vampire maid" width="72"> | **Margot**           | A giant axe that comes back, wounds that bleed, two bats and a night that heals               |
| <img src="apps/web/assets/portraits/heroes/eclipse-mage.webp" alt="Portrait of the eclipse mage" width="72"> | **Maga do Eclipse**  | Fights from far: seals enemies with the moon, and then black flames and a black sun find them |
| <img src="apps/web/assets/portraits/heroes/bonfire-mage.webp" alt="Portrait of the bonfire mage" width="72"> | **Maga da Fogueira** | Takes care of the group: heals, shields, sets enemies on fire and calls a meteor of lava      |
|           <img src="apps/web/assets/portraits/heroes/niri.webp" alt="Portrait of Niri" width="72">           | **Niri**             | Lifts enemies and stones, throws them at each other and gives back what is thrown at him      |
|        <img src="apps/web/assets/portraits/heroes/caetano.webp" alt="Portrait of Caetano" width="72">        | **Caetano**          | A katana that lets go of a thousand pink petals, and four stages, each with its own moves     |
|         <img src="apps/web/assets/portraits/heroes/raizen.webp" alt="Portrait of Raizen" width="72">         | **Raizen**           | Marks enemies and places with daggers, and appears where they are, faster than the eye        |

Run with <kbd>WASD</kbd>, aim with the mouse, attack with the left button, roll with <kbd>Space</kbd> and use the skills with the right button, <kbd>Q</kbd>, <kbd>E</kbd> and <kbd>R</kbd>. It also plays on phones and gamepads.

## Run it

You need [Bun](https://bun.com) 1.5 or later.

```sh
git clone https://github.com/Nelcota/NelcotaGame.git
cd NelcotaGame
bun install
bun run dev
```

Open http://localhost:4180 and create an account. It stays on your machine, and nothing needs to be configured.

| Command                  | What it does                                 |
| ------------------------ | -------------------------------------------- |
| `bun run dev:network`    | Opens the game to everybody on your network  |
| `bun run fix`            | Formats and fixes what it can                |
| `bun run verify`         | Format, linter, types and fast tests         |
| `bun run verify:browser` | Tests the screens in Edge or Chrome          |
| `bun run build`          | Builds the page and the server into `dist/`  |
| `bun run assets:outfits` | Rebuilds GPU textures from the outfit images |
| `bun run load`           | Runs a local k6 match load test              |
| `bun run load --json`    | Runs the same scenario using JSON            |

## Inside

| Path                                     | What it holds                                |
| ---------------------------------------- | -------------------------------------------- |
| [`apps/web`](apps/web)                   | 3D scene, HUD, controls and sound            |
| [`apps/server`](apps/server)             | Rooms, accounts and friends                  |
| [`packages/game`](packages/game)         | The rules, shared by the page and the server |
| [`packages/protocol`](packages/protocol) | The messages between the two                 |

In a room, the server decides everything and the page sends only what each person asked for. The [architecture rules](.claude/rules/architecture.md) tell the rest. The code rules and checks come from Nelcota Infrastructure.
