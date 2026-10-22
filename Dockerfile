FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY client/package*.json ./client/
COPY server/package*.json ./server/
RUN npm --prefix client ci && npm --prefix server ci
COPY client/ ./client/
COPY server/ ./server/
ENV VITE_API_URL=/api
RUN npm --prefix client run build && npm --prefix server run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=8080 SERVE_CLIENT=true SEED_DEMO_DATA=false AUTH_COOKIE_SECURE=true RESERVES_DIR=/data/reserves
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/server/dist ./dist
COPY --from=build /app/client/dist /app/client/dist
EXPOSE 8080
CMD ["node", "dist/index.js"]
