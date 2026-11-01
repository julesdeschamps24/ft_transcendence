# Build from the repo root: docker build -f apps/web/Dockerfile .
ARG NODE_IMAGE=node:24.21.0-trixie-slim@sha256:173f125896c3b47ddf056734c7ea789d04595a6a08769a8f78e0df642781fb66
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.30.5-alpine-slim@sha256:7f79f463c6eb0d0bf8782992bb9636434398e3e5848398805aef2c9b025d8609

FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm ci --workspace=@repo/web
COPY apps/web apps/web
RUN npm run build --workspace=@repo/web

# Self-signed certificate for localhost, made at build time
FROM ${NGINX_IMAGE} AS cert
USER root
RUN apk add --no-cache openssl \
  && openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
    -keyout /tmp/key.pem -out /tmp/cert.pem \
    -subj "/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

FROM ${NGINX_IMAGE}
COPY --from=cert --chown=nginx:nginx /tmp/key.pem /tmp/cert.pem /etc/nginx/certs/
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8443
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "--spider", "--no-check-certificate", "https://127.0.0.1:8443/"]
