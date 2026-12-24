FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY server.js ./
RUN chown -R node:node /app

USER node

EXPOSE 9000

ENV NODE_ENV=production
ENV PORT=9000

CMD ["node", "server.js"]
