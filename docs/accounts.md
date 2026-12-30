# Accounts

Nobody plays without an account. Who is signed out sees only "Criar conta" and "Já tenho conta", and an invite waits in the address until they are signed in. An account has a username, an email and a password. The game server refuses the connection of who is signed out, and takes the name of each person from their account. A match alone runs in the browser, so there it is only the page that asks for the account.

The button beside the gear of the waiting room opens the account. There people change their name in the game, their username, email and password, sign out the other devices, or delete the account with everything in it. Changing the username, the email or the password, and deleting the account, asks for the password. A device that was signed out leaves its room only when it connects again.

The server keeps the accounts in a SQLite file, with [Better Auth](https://better-auth.com) and [Drizzle](https://orm.drizzle.team). The password is stored only as an Argon2id hash, and the session is a cookie that no script reads. Nobody confirms the email yet, so there is no way to recover a password, and an email in an account does not prove who owns it: before signing in by email or with another service, treat the accounts that were never confirmed.

Deleting an account also ends its friendships. A friend who has the game open sees it in the next change of their list.

The tables are in `apps/server/src/accounts/tables.ts` and `apps/server/src/contacts/tables.ts`. After changing them, run `bun run db:generate` and commit the new file of `apps/server/src/migrations/`. The server applies what is missing each time it starts. Never edit a migration that was already published.

While the game is developed, the database is `.data/nelcota.sqlite`, and nothing has to be configured. To start again without accounts, stop the server and delete that folder.
