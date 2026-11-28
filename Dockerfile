FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && node --input-type=module -e "import fs from 'node:fs'; import {stripTypeScriptTypes} from 'node:module'; fs.writeFileSync('next.config.mjs',stripTypeScriptTypes(fs.readFileSync('next.config.ts','utf8')))" && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build /app/package*.json /app/.npmrc /app/next.config.mjs /app/tsconfig.json ./
COPY --from=build /app/.next ./.next
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/lib ./lib
RUN mkdir -p data storage/uploads .next/cache && chown -R node:node data storage .next/cache
USER node
EXPOSE 10001
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 10001"]
