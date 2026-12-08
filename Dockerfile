FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY . .
ARG VITE_API_BASE_URL=.
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build
ENV NODE_ENV=production
EXPOSE 8787
CMD ["node","scripts/selfhost-entrypoint.mjs"]
