FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./

FROM base AS development
RUN npm ci
COPY jest.config.js ./
COPY src ./src
COPY tests ./tests
CMD ["npm", "run", "dev"]

FROM base AS production
RUN npm ci --omit=dev
COPY --chown=node:node src ./src
ENV NODE_ENV=production
USER node
EXPOSE 5000
CMD ["npm", "start"]
