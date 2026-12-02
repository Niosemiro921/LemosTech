# syntax=docker/dockerfile:1
# Imagem unica: compila frontend + backend e serve ambos a partir do NestJS.
# Build context: gas-expresso/  (definido no render.yaml)

FROM node:22-alpine AS backend-deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci

FROM node:22-alpine AS backend-build
WORKDIR /app/backend
COPY --from=backend-deps /app/backend/node_modules ./node_modules
COPY backend/ ./
RUN npx prisma generate \
    && npm run build \
    && npm prune --omit=dev

FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Mesmo dominio do backend: a API e servida em /api/v1 pelo proprio NestJS.
ENV VITE_API_BASE_URL=/api/v1
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5048
ENV FRONTEND_DIST_PATH=/app/frontend-dist

COPY --from=backend-build /app/backend/node_modules ./node_modules
COPY --from=backend-build /app/backend/dist ./dist
COPY --from=backend-build /app/backend/prisma ./prisma
COPY --from=backend-build /app/backend/scripts ./scripts
COPY --from=backend-build /app/backend/package.json ./package.json
COPY --from=backend-build /app/backend/docker-entrypoint.sh ./docker-entrypoint.sh
COPY --from=frontend-build /app/frontend/dist ./frontend-dist

RUN chmod +x docker-entrypoint.sh \
    && mkdir -p /app/uploads \
    && chown -R node:node /app/uploads /app/frontend-dist

USER node
EXPOSE 5048
ENTRYPOINT ["./docker-entrypoint.sh"]
