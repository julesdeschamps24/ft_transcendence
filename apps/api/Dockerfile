# Build from the repo root: docker build -f apps/api/Dockerfile .
ARG NODE_IMAGE=node:24.21.0-trixie-slim@sha256:173f125896c3b47ddf056734c7ea789d04595a6a08769a8f78e0df642781fb66

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
# The Prisma CLI is an optional peer of @prisma/client: npm keeps it
# unless optional packages are left out too
RUN npm ci --omit=dev --omit=optional --workspace=@repo/api

# With the Prisma CLI: generates the client, and runs as the migrate service
FROM ${NODE_IMAGE} AS migrate
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci --workspace=@repo/api
COPY apps/api/prisma.config.js apps/api/
COPY apps/api/prisma apps/api/prisma
WORKDIR /app/apps/api
# prisma.config.js requires DATABASE_URL, even just to generate.
# Nothing connects here, so a fake address is enough.
RUN DATABASE_URL=postgresql://build@localhost/build /app/node_modules/.bin/prisma generate
USER node
CMD ["/app/node_modules/.bin/prisma", "migrate", "deploy"]

FROM ${NODE_IMAGE}
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY apps/api/package.json apps/api/
COPY --from=migrate /app/apps/api/generated apps/api/generated
COPY apps/api/src apps/api/src
WORKDIR /app/apps/api
# Published images. A new named volume mounted here takes this folder's
# owner, so the API, which runs as node, can write in it.
RUN mkdir uploads && chown node:node uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/server.js"]
