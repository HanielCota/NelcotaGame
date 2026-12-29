# The page and the game server in one container, on port 4181.
FROM oven/bun:1.5.0-slim AS build
WORKDIR /game

# Only what decides the packages, so a change in the code does not install them again.
COPY package.json bun.lock bunfig.toml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/game/package.json packages/game/
COPY packages/protocol/package.json packages/protocol/
RUN bun ci

COPY . .
RUN bun run build

FROM oven/bun:1.5.0-slim
WORKDIR /game
ENV NODE_ENV=production
ENV DATABASE_FILE=/data/nelcota.sqlite
COPY --from=build /game/dist ./
# The accounts live here. A new volume copies the owner of this folder.
RUN mkdir /data && chown bun:bun /data
USER bun
EXPOSE 4181

# The image has no curl.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["bun", "-e", "process.exit((await fetch('http://127.0.0.1:4181/health')).ok ? 0 : 1)"]

CMD ["bun", "server/main.js", "--host", "0.0.0.0", "--page", "page"]
