# Accounts

Nobody plays without an account. Who is signed out sees only "Criar conta" and "Já tenho conta", and an invite waits in the address until they are signed in. An account has a username, an email and a password. The game server refuses the connection of who is signed out, and takes the name of each person from their account.

The button beside the gear of the waiting room opens the account. There people change their name in the game, their username, email and password, sign out the other devices, or delete the account with everything in it. Changing the username, the email or the password, and deleting the account, asks for the password. A device that was signed out leaves its room only when it connects again.

The server keeps the accounts in a SQLite file, with [Better Auth](https://better-auth.com) and [Drizzle](https://orm.drizzle.team). The password is stored only as an Argon2id hash, and the session is a cookie that no script reads. Nobody confirms the email yet, so there is no way to recover a password, and an email in an account does not prove who owns it: before signing in by email or with another service, treat the accounts that were never confirmed.

## The profile

Everything that belongs to a person is in the same database, in the profile of their account: the coins, the upgrades, the hero, the settings and if they already learned the first steps. It follows them to any browser. The browser keeps only the cookie of the session, and the page erases what the first versions of the game kept there.

The page reads the profile at `GET /api/profile` and changes the choices with `PATCH /api/profile`, which accepts nothing else: only the server writes the coins, from what happens in the matches. Each account can ask 150 times in five minutes. `POST /api/profile/upgrades` buys one level of one move, and answers the whole profile. The order says which level it wants, so it is paid once even if it arrives twice, and the coins and the level change in one transaction.

When the server does not answer, a choice counts until the page closes, the settings say so, and it goes again with the next choice.

## The database

Deleting an account also deletes its coins and choices, and ends its friendships. A friend who has the game open sees it in the next change of their list.

The tables are in the `tables.ts` of `accounts/`, `contacts/` and `profiles/`, in `apps/server/src/`. After changing them, run `bun run db:generate` and commit the new file of `apps/server/src/migrations/`. The server applies what is missing each time it starts. Never edit a migration that was already published.

While the game is developed, the database is `.data/nelcota.sqlite`, and nothing has to be configured. To start again without accounts, stop the server and delete that folder.
