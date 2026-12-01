# syntax=docker/dockerfile:1

# TaskFlow frontend — container image
#
# Stages:
#   base     Node.js toolchain shared by the build stages
#   deps     npm dependencies for both workspaces, installed from package-lock.json
#   test     typecheck + Cash & Bank unit tests (CI runs: docker build --target test .)
#   build    production bundle: TaskFlow at / and the Cash & Bank dashboard at /cash-bank/
#   runtime  nginx serving the static bundle — the default target
#
# Vite compiles VITE_* variables into the JavaScript at BUILD time, so the .env
# file is needed by `docker build`, not by `docker run`. It is mounted as a
# BuildKit secret for the build step only and never stored in an image layer:
#
#   docker build --secret id=frontend_env,src=.env -t taskflow-frontend .
#
# Every VITE_* value ends up readable by anyone who opens the site. Never put
# server secrets (API tokens, passwords) in a VITE_* variable.

ARG NODE_VERSION=24
ARG NGINX_VERSION=stable

# -----------------------------------------------------------------------------
# base
# -----------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base

WORKDIR /app

ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

# -----------------------------------------------------------------------------
# deps — cached until a package.json or package-lock.json changes
# -----------------------------------------------------------------------------
FROM base AS deps

# devDependencies are required: Vite, TypeScript and Tailwind run at build time.
COPY package.json package-lock.json ./
COPY cash-bank-app/package.json ./cash-bank-app/
RUN --mount=type=cache,target=/root/.npm \
    npm ci

# -----------------------------------------------------------------------------
# test — must pass before a release image is built
# -----------------------------------------------------------------------------
FROM deps AS test

COPY . .
RUN npm run typecheck \
 && npm test --workspace=saudi-cash-control-dashboard

# -----------------------------------------------------------------------------
# build
# -----------------------------------------------------------------------------
FROM deps AS build

COPY . .

# BuildKit leaves secret contents out of the cache key. Jenkins passes the
# .env checksum here so that editing the credential forces a fresh bundle
# instead of reusing one built with the old values.
ARG ENV_FILE_SHA256=

# `npm run build` first builds cash-bank-app into public/cash-bank/ (prebuild),
# then bundles everything into dist/. Both Vite configs read /app/.env.
RUN --mount=type=secret,id=frontend_env,target=/app/.env,required=true \
    npm run build

# -----------------------------------------------------------------------------
# runtime
# -----------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:${NGINX_VERSION}-alpine AS runtime

LABEL org.opencontainers.image.title="taskflow-frontend" \
      org.opencontainers.image.description="TaskFlow dashboard web app, served by nginx"

# nginx runs as the unprivileged `nginx` user, so it listens on 8080 instead of 80.
# The bundle stays root-owned: nginx can read it but not modify it.
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q --spider -T 4 http://127.0.0.1:8080/healthz || exit 1

# CMD and STOPSIGNAL (graceful SIGQUIT) are inherited from the nginx base image.
