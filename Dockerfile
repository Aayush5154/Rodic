# Single-service production image: Express serves the API and the built SPA.
# Used by render.yaml; the Compose stack keeps using client/ and server/Dockerfile.

FROM node:22-alpine AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS server-deps
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=server-deps /app/node_modules ./node_modules
COPY server/package.json ./
COPY --chown=node:node server/src ./src
COPY --from=client-build --chown=node:node /app/client/dist ./public

USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
