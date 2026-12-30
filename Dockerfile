FROM node:24-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/demo-api/package.json apps/demo-api/
# The Prisma client is generated below, once the schema is here.
RUN npm ci --ignore-scripts
COPY . .
RUN npm rebuild && npx --workspace apps/api prisma generate && npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production WEB_FILES=../web/dist
COPY --from=build --chown=node:node /app ./
USER node
CMD ["node", "deploy/start.mjs"]
