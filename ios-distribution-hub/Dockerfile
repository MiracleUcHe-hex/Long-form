# Two images from one file:
#   docker build --target worker -t idh-worker .
#   docker build --target web    -t idh-web .
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts && npm rebuild esbuild
COPY . .
RUN node scripts/build-worker.mjs && BUILD_STANDALONE=1 npx next build

FROM node:22-slim AS worker
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/dist ./
USER node
CMD ["node", "worker.mjs"]

FROM node:22-slim AS web
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
