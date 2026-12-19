FROM oven/bun:1.5 AS builder

COPY . /app

WORKDIR /app

RUN bun install --frozen-lockfile

RUN bun run build

FROM oven/bun:1.5-distroless

LABEL org.opencontainers.image.source="https://git.hackclub.app/laraproto/clubs-oauth"
LABEL org.opencontainers.image.authors="laraproto <laraproto@proton.me>"

COPY --from=builder /app/build/server /app/server

WORKDIR /app

CMD ["/app/server"]