FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
ARG VITE_API_BASE_URL=.
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV DB_PATH=/data/anime-night.sqlite
COPY --from=build /app/dist ./dist
COPY package.json ./package.json
COPY worker.js ./worker.js
COPY scripts/selfhost-server.mjs ./scripts/selfhost-server.mjs
RUN mkdir -p /data && chown -R node:node /app /data
EXPOSE 8787
CMD ["node","scripts/selfhost-server.mjs"]
