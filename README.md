# Caju Bravo

A 3D multiplayer action RPG for the browser, seen from above, with an anime look.

The rules and checks come from Nelcota Infrastructure. For now, the page shows the first map, Campina do Orvalho: a ranch, a bandstand, a lagoon, a marsh, a quarry and the stone circle of the last fight. Who plays is a swordswoman, a hunter with a bow or an archer of the ice, who runs, rolls and fights through it while the camera follows. They train with three dummies at the ranch, one of which strikes back. Its blows take health, which returns after a while without being hit: up to half in the field, and all of it at the ranch. One enemy in ten leaves a heart on the ground for 20 seconds, and the first wounded person who passes over it gets 25 of health. Without health they fall, and rise at the ranch. The cashews of the wild trees are alive: they fall when somebody passes, wake up and attack. The ripe ones leap and the green ones throw nuts, always where a mark on the ground warns, and nobody follows them into the ranch. Four mini bosses, bigger and with a crown, guard side trails: the Caju de Pedra by the quarry falls like a rock, the Caju do Brejo west of the marsh leaps three times in a row, the Caju Dourado on the way from the quarry to the stone circle leaps from far, and the Rainha Maturi by the lagoon makes nuts rain. Nothing pushes or lifts them, with half of their health they roar and get faster, and they come back three minutes after a defeat. When the four are defeated, the Cajuzão, the king of the cashews, grows in the ancient tree behind the stone circle and falls into it as soon as somebody enters. He leaps twice in a row and never comes back.

## The goal

A match has three phases. In each one the four mini bosses fall first, in any order, and then the Cajuzão. Eight seconds later everybody goes back to the ranch, with full health, and the next phase begins: from the green Campina do Orvalho to the dry Campina do Poente and to the Campina do Luar, at night. The ground and the trails are the same, but the light, the colors, the names and the horns or crystals of the cashews change, and they have more health and hit harder. The match is won when the third Cajuzão falls. The game counts them for the whole room, each one once, even if it comes back later. Under the health, the page shows who is missing and how far the next one is, starting with the weakest; a golden arrow around who plays and a diamond on the map point to it. After the victory the match goes on, so a new one starts from the waiting room.

Who opens the game for the first time also learns six steps at the ranch, one at a time: run, hit, roll, guard, use a special blow and leave for the first boss. Doing something teaches it, in any order. "Pular dicas" skips the rest, and the browser remembers it.

## The heroes

The waiting room has three faces over "Jogar", and each person chooses one until the match starts. The browser remembers it. The buttons are the same for all, and each hero has other moves behind them:

| Button     | Espadachim    | Caçador                                                      | Arqueira                                                           |
| ---------- | ------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| Left mouse | Three cuts    | Three shots. The third arrow goes through everybody          | Three shots of ice that make who they hit slow                     |
| Right      | Furacão       | Chuva de Flechas: arrows fall for two seconds on a place     | Nevasca: arrows fall together and freeze everybody on a place      |
| Q          | Investida     | Salto: leaps away from the pointer and shoots an arrow at it | Rajada: twenty arrows in one second, which follow the pointer      |
| E          | Defesa        | Tiros Rápidos: for five seconds he shoots 1.7 times faster   | Salto Glacial: leaps back and leaves ice that freezes who is close |
| R          | Espada do Céu | Flecha do Sol: a wide arrow that goes through everything     | Flecha Polar: a wide arrow that hurts 1.6 times more the frozen    |

The hunter and the archer shoot while walking, a little slower than a run. An arrow of who walks leaves its way a little and takes 20% less health. Who stands still shoots straight and takes 20% more, and the arrow leaves a wider light.

The hunter fights from far, so his arrows take less health in each second than the swords do. He has no guard: he leaves with a leap or a roll.

The archer controls the place instead of hurting more. Who is cold walks at half of the speed and rests for longer, and who is frozen does nothing: 2.5 seconds with the Nevasca and 1.4 with the Salto Glacial. The ice holds a boss for 40% of that time, and common blows do not break it.

## Playing with friends

While the files arrive, a bar shows how much is ready, over a picture of the bandstand. The picture is the view of the waiting room without anybody, in `apps/web/assets/loading/`, so take it again when that place changes.

The game opens in a waiting room, in front of the bandstand. "Jogar" starts at once for who is alone, and that match runs inside the page, without a server.

"Convidar", in an empty place, opens the window "Amigos". There "Convidar" calls a friend who is online, and "Copiar convite" copies the address that brings who is not in the list. Both open a room for up to four people. Each friend presses "Estou pronto", and then the leader, who is the first one of the room, presses "Jogar" for everybody. If the leader loses the connection, the next person leads. Who opens the invite after the start goes straight into the match. The plate "Amigos", under the map, shows the invite again and leaves the match, back to the waiting room. Under it are the face, the class and the name of each friend.

The window "Amigos" also opens by its own button in the waiting room. A friend is added by their username, and the friendship begins when the other person accepts. Only then each one sees if the other is out of the game, online, in a room or playing. A match alone runs in the browser, so in it a person is only "online". Who is called sees a note over the game, also in the middle of a match, and "Entrar" takes them to the room. The call ends when who called leaves the room. A list holds up to 100 people, and each account can ask and call 40 times in five minutes.

The plate with the pencil, over each person in their own page, changes the name that the friends see. It has up to 14 letters, numbers, spaces and `. _ -`, and stays in the account.

In a room the game server decides everything: the page sends only what each person asked for, and guesses its own body until the answer comes. Who loses the connection has two minutes to come back to the same place.

While the game is developed, the server lives in the same machine as the page, on port 4181. To play with somebody of the same network, run `bun run dev:network`, open the page by the address of the machine, such as `http://192.168.0.10:4180`, and send the invite from there.

## Accounts

Nobody plays without an account. Who is signed out sees only "Criar conta" and "Já tenho conta", and an invite waits in the address until they are signed in. An account has a username, an email and a password. The game server refuses the connection of who is signed out, and takes the name of each person from their account. A match alone runs in the browser, so there it is only the page that asks for the account.

The button beside the gear of the waiting room opens the account. There people change their name in the game, their username, email and password, sign out the other devices, or delete the account with everything in it. Changing the username, the email or the password, and deleting the account, asks for the password. A device that was signed out leaves its room only when it connects again.

The server keeps the accounts in a SQLite file, with [Better Auth](https://better-auth.com) and [Drizzle](https://orm.drizzle.team). The password is stored only as an Argon2id hash, and the session is a cookie that no script reads. Nobody confirms the email yet, so there is no way to recover a password, and an email in an account does not prove who owns it: before signing in by email or with another service, treat the accounts that were never confirmed.

Deleting an account also ends its friendships. A friend who has the game open sees it in the next change of their list.

The tables are in `apps/server/src/accounts/tables.ts` and `apps/server/src/contacts/tables.ts`. After changing them, run `bun run db:generate` and commit the new file of `apps/server/src/migrations/`. The server applies what is missing each time it starts. Never edit a migration that was already published.

While the game is developed, the database is `.data/nelcota.sqlite`, and nothing has to be configured. To start again without accounts, stop the server and delete that folder.

## Publishing

The `Dockerfile` puts the page and the game server in one container, on port 4181. It needs two variables and a volume. In Dokploy:

1. Create an application from this repository, with the branch `main` and the build path `/`.
2. In the build, choose `Dockerfile`, with the file `Dockerfile` and the context `.`.
3. Add a domain with the container port `4181`, HTTPS and the certificate of Let's Encrypt. Its DNS needs an A record with the address of the server.
4. In the environment, set `BETTER_AUTH_URL` to that address, such as `https://jogo.example.com`, and `BETTER_AUTH_SECRET` to the answer of `openssl rand -base64 32`. Without them the server does not start, and says which one is missing. Changing the secret signs everybody out.
5. Add a volume mounted in `/data`. Without it, each new version deletes every account.

Make a backup of the volume: the accounts are nowhere else. The limit of attempts to sign in counts the address that the proxy writes in `X-Forwarded-For`, so do not open the port of the container to the internet.

HTTPS is not optional: without it the browser neither uses WebGPU nor copies the invite.

An app that shows shared links, such as WhatsApp or Discord, finds the name, a text and an image of the game in the page, and an invite to a room has its own words. The texts are in `apps/web/src/app/index.html` and the image in `apps/web/assets/preview/`, so take it again when the name, the heroine or the mini bosses change. The server completes the addresses with the domain that was asked for, so the proxy must send `Host` and `X-Forwarded-Proto`, as the one of Dokploy does. These apps keep what they saw for days: to test a change, use another address, such as `/?v=2`.

Keep a single replica. The rooms live in the memory of the server, so two of them would not find the rooms of each other, and each new version ends the matches in progress.

To try the same thing here, copy `.env.example` to `.env`, fill it, run `docker build -t nelcota-game .` and `docker run --rm -p 4181:4181 --env-file .env nelcota-game`, and open http://localhost:4181.

## Controls

| To                                  | Keyboard and mouse       | Phone                    | Gamepad             |
| ----------------------------------- | ------------------------ | ------------------------ | ------------------- |
| Run                                 | WASD or the arrows       | Hold the ground and drag | Left stick or cross |
| Attack, held for the combo of three | Left button, J or Enter  | "Atacar"                 | X                   |
| Run faster                          | Hold Shift               | Not available yet        | Not available yet   |
| Roll                                | Space or K               | "Rolar"                  | A                   |
| Whirlwind                           | Right button or L        | "Furacão"                | Y                   |
| Dash that cuts                      | Q                        | "Investida"              | B                   |
| Guard, or quick shots               | E                        | "Defesa"                 | RB                  |
| Sky sword, filled by the blows      | R                        | "Espada do Céu"          | RT                  |
| Rise after a fall                   | "Levantar", Enter or Esc | "Levantar"               | A                   |
| Travel to another place             | The plate under the map  | The plate under the map  | Not available yet   |
| Invite friends, or leave the match  | "Amigos", under the map  | "Amigos", under the map  | Not available yet   |
| Call friends to a room              | "Convidar" or "Amigos"   | "Convidar" or "Amigos"   | Not available yet   |
| Open the menu                       | Esc, or the gear         | The gear                 | Not available yet   |
| Open the whole map, or close it     | M, or the small map      | The small map            | Not available yet   |
| Zoom                                | Wheel, or + and -        | Not available yet        | Not available yet   |

The mouse aims. Without it, each move turns to who is near. The guard turns by itself to the blow that is about to land, even from behind.

The whirlwind, the dash and the sky sword are used when their button is released. Holding it shows on the ground how far the skill goes and marks who it would hit; the attack, Esc, a roll or sliding out of the button gives up. Using the whirlwind again while it blows ends it early, and its wait goes on. The mouse over the button of a skill also shows it.

The whole map starts dark in each match, and clears around where the person of the page walks. It keeps what they saw until the match ends.

## Menu and settings

Esc opens the menu, before and during a match. Alone, the match stops while it is open; with friends it goes on, and the menu says so. When a skill is being aimed or a window is open, Esc only closes that. In full screen the browser keeps the Esc to leave it, and leaving it also opens the menu.

In a window at least 700 pixels wide, the settings and the controls open beside the list of the menu. In a narrower one, each page takes the whole menu, and Esc goes back one page. A press outside of the menu closes it.

The settings are the full screen, the shaking of the camera, the numbers of the damage and the quality of the graphics: "Alta" smooths thin lines, "Média" draws fewer pixels and "Leve" also takes the shadows away. Each quality shows a real picture of the game drawn with it, from `apps/web/assets/quality`. The choices stay in the browser of each device. Who asks the system for less movement starts without the shaking.

## Commands

It needs [Bun](https://bun.com) 1.5 or later.

```sh
bun install             # once
bun run dev             # the page at http://localhost:4180 and the game server
bun run dev:network     # the same, for everybody in the same network
bun run fix             # formats and fixes what it can
bun run verify          # format, linter, types and fast tests
bun run verify:browser  # tests of the screens, in the installed Edge or Chrome
bun run build           # the page and the server for publishing, in dist/
bun run start           # runs what was built, at http://localhost:4181, with the variables of .env
bun run db:generate     # writes the migration of what changed in the tables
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
