# API del Espacio de Experiencias (respuestas → PostgreSQL)
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY servidor.mjs esquema.sql ./
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "servidor.mjs"]
