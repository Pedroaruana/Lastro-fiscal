FROM node:24-alpine AS deps
WORKDIR /repo
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/agent/package.json apps/agent/
COPY apps/mcp/package.json apps/mcp/
COPY packages/agent-core/package.json packages/agent-core/
COPY packages/engine/package.json packages/engine/
RUN pnpm install --frozen-lockfile --prod --filter @lastro/api...

FROM node:24-alpine
WORKDIR /repo
ENV NODE_ENV=production
COPY --from=deps /repo ./
COPY packages/engine packages/engine
COPY apps/api/src apps/api/src
COPY apps/api/scripts apps/api/scripts
COPY apps/api/migrations apps/api/migrations
WORKDIR /repo/apps/api
USER node
EXPOSE 3333
HEALTHCHECK --interval=10s CMD wget -qO- http://127.0.0.1:3333/health || exit 1
CMD ["node", "src/server.ts"]
