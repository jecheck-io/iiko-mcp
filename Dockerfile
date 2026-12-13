# Cloud version of iiko-mcp: remote MCP (Streamable HTTP) + built-in OAuth, no database.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsup.config.ts ./
COPY src ./src
COPY scripts/notices.mjs ./scripts/notices.mjs
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
# Everything is bundled into dist/: no node_modules in the image.
COPY --from=build /app/dist ./dist
COPY --from=build /app/THIRD_PARTY_NOTICES.md ./
COPY LICENSE README.md ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
CMD ["node", "dist/http.js"]
