FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# 1) dependencies 
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# 2) build: Prisma clients + Next.js
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# generate/build only need a URL-shaped value, not a real database
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    DATABASE_URL_TENANT="postgresql://build:build@localhost:5432/build" \
    NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
# dev packages stay: next.config.ts needs typescript and new gyms need the Prisma CLI
RUN npm run generate && npm run build

# 3) runtime
FROM base AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/generate ./generate
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts /app/prisma.tenant.config.ts /app/next.config.ts ./
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh \
 && mkdir -p config uploads logs \
 && chown -R node:node /app
USER node
EXPOSE 3000
ENTRYPOINT ["entrypoint.sh"]
CMD ["npm", "start"]
