# Accounts

Nobody plays without an account. Who is signed out sees only "Criar conta" and "Já tenho conta", and an invite waits in the address until they are signed in. An account has a username, an email and a password. The game server refuses the connection of who is signed out, and takes the name of each person from their account.

The button beside the gear of the waiting room opens the account. There people change their name in the game, their username, email and password, sign out the other devices, or delete the account with everything in it. Changing the username, the email or the password, and deleting the account, asks for the password. The server processes sign-ins and changes to the same account in order. A password change signs out the other devices and replaces the current cookie.

The server checks active match and contact connections on messages and once a second while idle. A revoked or expired session loses both connections. Account responses cannot be cached and the session token stays in the HttpOnly cookie.

Each account can attempt up to 60 connections per minute on each WebSocket route. An account with places in five rooms must release one before opening another. A place reserved for reconnection counts until it expires. Taking back an existing place stops the previous connection from claiming it again.

The page sends the account ID it is showing in `X-Game-Account` on profile requests and account changes. If another tab switched accounts, the server refuses the mismatch. The header grants no access. The server always gets the owner from the verified session.

The server keeps the accounts in a SQLite file, with [Better Auth](https://better-auth.com) and [Drizzle](https://orm.drizzle.team). The password is stored only as an Argon2id hash, and the session is a cookie that no script reads. Nobody confirms the email yet, so there is no way to recover a password, and an email in an account does not prove who owns it: before signing in by email or with another service, treat the accounts that were never confirmed.

## The profile

Everything that belongs to a person is in the same database, in the profile of their account: the coins, the upgrades, the clothes, the drinks, the hero, the settings and if they already learned the first steps. It follows them to any browser. The browser keeps only the cookie of the session, and the page erases what the first versions of the game kept there.

The page reads the profile at `GET /api/profile` and changes the choices with `PATCH /api/profile`, which accepts nothing else: only the server writes the coins, from what happens in the matches. Each account can ask 150 times in five minutes. `POST /api/profile/upgrades` buys one level of one move, and answers the whole profile. The order says which level it wants, so it is paid once even if it arrives twice, and the coins and the level change in one transaction.

`POST /api/profile/shop` works in the same way. It buys clothes, puts them on or takes them off, or buys a drink. A drink order carries the desired count and the next purchase number (one more than `goods.purchases`). The number advances in the same transaction as the charge. Drinking leaves it unchanged, so replaying an old order cannot charge the account again. The server takes a drink from the bag before healing, and every match of the same account hears how many are left. Two seats that share the last drink can only heal once. The clothes and the bag are the tables `outfit` and `bag`.

When the server does not answer, a choice counts until the page closes, the settings say so, and it goes again with the next choice.

## The database

Deleting an account also deletes its coins, what it bought and its choices, and ends its friendships. A friend who has the game open sees it in the next change of their list.

The tables are in the `tables.ts` of `accounts/`, `contacts/` and `profiles/`, in `apps/server/src/`. After changing them, run `bun run db:generate` and commit the new file of `apps/server/src/migrations/`. The server applies what is missing each time it starts. Never edit a migration that was already published.

While the game is developed, the database is `.data/nelcota.sqlite`, and nothing has to be configured. To start again without accounts, stop the server and delete that folder.
