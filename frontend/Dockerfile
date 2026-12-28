# Stage 1: Build the Vite + React 19 + PWA bundle
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Defaults to "same-origin" so Nginx reverse proxy (/api/v1/*) works out of the box in Docker Compose.
# Override with https://<your-api-domain> when deploying the frontend separately.
ARG VITE_API_URL="same-origin"
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

# Stage 2: Serve static PWA & proxy /api + /storage to Laravel backend
FROM nginx:1.27-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
