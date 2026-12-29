FROM node:22 AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json bun.lock ./
RUN npm install -g bun@1.5.0 && bun install --frozen-lockfile
COPY . .
RUN npm test && npm run build

FROM node:22
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HANDOVER_DB=/app/storage/handover.sqlite
COPY --from=build --chown=node:node /app ./
RUN mkdir -p /app/storage && chown node:node /app/storage
USER node
VOLUME ["/app/storage"]
EXPOSE 3000
CMD ["sh", "-c", "if [ -s \"$HANDOVER_DB\" ]; then npm run db:migrate; else npm run db:sync; fi && exec node node_modules/next/dist/bin/next start"]
