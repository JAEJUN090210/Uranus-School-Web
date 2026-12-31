# APP은 apps 아래의 폴더 이름(web, developer)이다.
FROM node:24-alpine AS build
ARG APP
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /src
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN BUILD_STANDALONE=1 pnpm --filter "$APP" build

FROM node:24-alpine
ARG APP
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /src/apps/$APP/.next/standalone ./
COPY --from=build /src/apps/$APP/.next/static ./apps/$APP/.next/static
COPY --from=build /src/apps/$APP/public ./apps/$APP/public
WORKDIR /app/apps/$APP
USER node
EXPOSE 3000
CMD ["node", "server.js"]
