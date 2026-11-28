# Multi-stage build. The dependency stage exists so a container rebuild after a
# source-only change does not reinstall node_modules, which is the difference
# between a two-second and a two-minute feedback loop.
#
# The image is engine-neutral: nothing here is Docker-only, so podman and buildah
# build the same result.

FROM docker.io/library/node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
# ci when a lockfile exists, install otherwise, so a fresh clone still works.
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

FROM docker.io/library/node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY . .
RUN npm run build

FROM docker.io/library/node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Run unprivileged. The node image ships a node user for exactly this.
RUN apk add --no-cache tini && addgroup -S app 2>/dev/null || true
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY src ./src
# The api applies the schema and the seed at boot so the launcher can choose an
# empty or a populated database; both files have to be inside the image.
COPY database ./database
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "src/server.js"]
