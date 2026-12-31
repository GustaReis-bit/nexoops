# Um único Dockerfile para todos os serviços: escolha com --target api | worker | migrate | web.

FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install --global pnpm@10.28.0
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/backend/package.json packages/backend/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
RUN pnpm --filter @nexoops/api --prod --legacy deploy /out/api \
  && pnpm --filter @nexoops/worker --prod --legacy deploy /out/worker \
  && pnpm --filter @nexoops/backend --legacy deploy /out/migrate

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
USER node
CMD ["node", "dist/main.js"]

FROM runtime AS api
COPY --from=build /out/api ./
EXPOSE 3000

FROM runtime AS worker
COPY --from=build /out/worker ./
EXPOSE 3001

# A CLI do Prisma é dependência de desenvolvimento, por isso fica só nesta imagem.
FROM runtime AS migrate
COPY --from=build /out/migrate ./
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

FROM nginxinc/nginx-unprivileged:stable-alpine AS web
COPY infrastructure/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
