# YourCloth — imagem única: API Node/Express + front-end estático (pasta frontend/).
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app

# Dependências primeiro (aproveita o cache de camadas)
COPY backend/package.json backend/package-lock.json backend/
RUN cd backend && npm ci --omit=dev

COPY backend backend
COPY database database
COPY frontend frontend

# Roda como usuário sem privilégios
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://localhost:3000/api/saude || exit 1

# Aplica migrations (e seed opcional) e sobe a API
CMD ["sh", "-c", "node backend/src/config/preparar.js && node backend/src/server.js"]
