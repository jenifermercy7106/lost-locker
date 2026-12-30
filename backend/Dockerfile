FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

COPY app.js db.js server.js validation.js ./
COPY routes ./routes

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]
