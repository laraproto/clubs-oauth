FROM oven/bun:1.5 AS builder

COPY . /app

WORKDIR /app

RUN bun install --frozen-lockfile

# optional, uploads source maps to Sentry when provided
RUN --mount=type=secret,id=sentry_auth_token,env=SENTRY_AUTH_TOKEN bun run build --filter=web

FROM gcr.io/distroless/base-debian13

LABEL org.opencontainers.image.title="clubs-oauth"
LABEL org.opencontainers.image.description="OAuth2 wrapper for Clubapi to allow adding club auth to anything that supports OAuth2."
LABEL org.opencontainers.image.source="https://git.hackclub.app/laraproto/clubs-oauth"
LABEL org.opencontainers.image.authors="laraproto <laraproto@proton.me>"

COPY --from=builder /app/apps/web/build/server /app/server

WORKDIR /app

CMD ["/app/server"]