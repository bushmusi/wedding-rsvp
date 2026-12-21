# ── 1. Build the website ──────────────────────────────────────
# The built site is plain HTML/JS, so this stage runs on the build machine's own
# CPU type even when making an ARM image (much faster than emulating ARM).
# (The default only matters for old builders; buildx always sets BUILDPLATFORM.)
ARG BUILDPLATFORM=linux/amd64
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ── 2. Small runtime image: the API server + the built site ───
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3001 \
    DATA_DIR=/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN apk add --no-cache su-exec && npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY src/config.js ./src/config.js
COPY --from=build /app/dist ./dist
COPY docker-entrypoint.sh /usr/local/bin/
# Database, voice notes and photos waiting for Telegram live in /data (mount a volume there).
# The entrypoint fixes its ownership, then runs the server as the unprivileged "node" user.
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
