# Publishing

The `Dockerfile` puts the page and the game server in one container, on port 4181. It needs two variables and a volume. In Dokploy:

1. Create an application from this repository, with the branch `main` and the build path `/`.
2. In the build, choose `Dockerfile`, with the file `Dockerfile` and the context `.`.
3. Add a domain with the container port `4181`, HTTPS and the certificate of Let's Encrypt. Its DNS needs an A record with the address of the server.
4. In the environment, set `BETTER_AUTH_URL` to that address, such as `https://jogo.example.com`, and `BETTER_AUTH_SECRET` to the answer of `openssl rand -base64 32`. Without them the server does not start, and says which one is missing. Changing the secret signs everybody out.
5. Add a volume mounted in `/data`. Without it, each new version deletes every account, with its coins.

Make a backup of the volume: the accounts, the coins and the choices of everybody are nowhere else. The limit of attempts to sign in counts the address that the proxy writes in `X-Forwarded-For`, so do not open the port of the container to the internet.

HTTPS is not optional: without it the browser neither uses WebGPU nor copies the invite.

Set `BETTER_AUTH_URL` to the exact public origin, including a nonstandard port if needed. Omit credentials, paths, query strings and fragments. Account changes, profile changes and both WebSocket routes check this origin. Redirect any domain aliases to the public site at the proxy. The HTTPS proxy must set or append the actual client address as the last entry in `X-Forwarded-For`. Direct local HTTP connections use the peer address.

An app that shows shared links, such as WhatsApp or Discord, finds the name, a text and an image of the game in the page, and an invite to a room has its own words. The texts are in `apps/web/src/app/index.html` and the image in `apps/web/assets/preview/`, so make it again when the name, the heroes or the look of the screens change. The server uses the configured public origin for the preview and keeps only a valid room code from the request. These apps keep what they saw for days. To test a change, use another address, such as `/?v=2`.

Keep a single replica. The rooms live in the memory of the server, so two of them would not find the rooms of each other, and each new version ends the matches in progress. The coins of the phases that were already won are kept, and the ones of the phase in progress are lost.

To try the same thing here, copy `.env.example` to `.env`, fill it, run `docker build -t nelcota-game .` and `docker run --rm -p 4181:4181 --env-file .env nelcota-game`, and open http://localhost:4181.

Without Docker, `bun run build` and then `bun run start` run the same thing at that address, with the variables of `.env`.

## Installing the game

Open the published HTTPS site and choose **Menu → Instalar jogo**. The browser may offer a button or require its own menu. On iPhone and iPad, use **Share → Add to Home Screen** in Safari. On Android use the Chrome menu, and on a computer use the install icon in Chrome or Edge, or **File → Add to Dock** in Safari.

The app opens at the root even when installed from a room invite. The production build registers `/worker.js` on HTTPS or localhost. It gives players a retry link if the site is unreachable after the first visit. It never stores pages, account responses or match state. All matches, including solo play, still need the server. Test with the production build, since the development server does not register the worker.

## Browser error reporting

Sentry is enabled by default on published pages. In [Dokploy](https://deploy.nelcota.com), set `SENTRY_BROWSER_DSN` to the public HTTPS client DSN from [Sentry project settings](https://sentry.io/settings/). Use the form `https://PUBLIC_KEY@HOST/PROJECT_NUMBER` and restart the application. Keep secret keys out of this variable. The server loads the SDK only when a destination exists and allows connections to that origin. Set `SENTRY_ENABLED=false` to stop reporting without removing the DSN.

The [event filter](https://docs.sentry.io/platforms/javascript/configuration/filtering/) keeps the failure stage, generated bundle filenames, line and column numbers, event ID and time. It drops raw error text, account data, room URLs, chat and breadcrumbs. No replay or performance tracing is enabled. The receiving service still sees network metadata such as the sender's IP address. Review its retention settings before enabling reporting.
