# Stage 1: Build
FROM node:20-alpine AS build
WORKDIR /app

# å®‰è? pnpm
RUN npm install -g pnpm

# ?·è?å·¥ä??€å¿…è??„é?ç½®æ?
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml tsconfig.json ./
COPY packages ./packages
COPY apps/web ./apps/web

# å®‰è?ä¾è³´
RUN apk add --no-cache openssl
RUN pnpm install --no-frozen-lockfile

# ?²å…¥?ç«¯?®é??²è?æ§‹å»º
WORKDIR /app/apps/web
RUN pnpm run build

# Stage 2: Serve
FROM nginx:alpine
# ä¿®æ­£è·¯å?ï¼Œå?æ§‹å»º?æ®µ?·è? dist
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
