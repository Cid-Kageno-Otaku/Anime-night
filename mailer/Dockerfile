FROM node:22-bookworm-slim
WORKDIR /srv/mailer
COPY package.json ./
RUN npm install --omit=dev
COPY index.mjs dispatcher.mjs ./
USER node
CMD ["node","index.mjs"]
