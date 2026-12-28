# One image for both containers. The first word after its name says which one it is: web or worker.
# Bun only, without a shell and without a package manager. This is the only place that names its version, and the
# checks read it here.
# The image of Bun stands on the second one, but is not renewed when the libraries of the system are corrected.
# So only Bun itself comes from there.
FROM oven/bun:1.4.5-distroless@sha256:3a210956422ad81cf7532e1fc1f2eb9275d6ef4c2337a9d25d530f798e80726a AS bun
FROM gcr.io/distroless/base-nossl-debian13@sha256:aab9cf53da97798026be648b5437aedac7ea65ef03cdc43b2a5f362e07f4f603

COPY --chown=0:0 --chmod=755 --from=bun /usr/local/bin/bun /usr/local/bin/bun

LABEL org.opencontainers.image.title="Retrievarr" \
      org.opencontainers.image.description="Has Radarr and Sonarr search again for what they no longer look for." \
      org.opencontainers.image.source="https://github.com/k0lp4tzki/retrievarr" \
      org.opencontainers.image.licenses="AGPL-3.0-only"

# Nothing is written beside the program, and nothing is reported to the makers of Bun.
ENV BUN_RUNTIME_TRANSPILER_CACHE_PATH=0 \
    DO_NOT_TRACK=1

WORKDIR /app
# Belongs to root, so the program cannot change itself. There are no packages to install.
COPY --chown=0:0 --chmod=755 docker/bunfig.toml package.json LICENSE ./
COPY --chown=0:0 --chmod=755 src ./src

# A new Docker volume takes over the owner and the rights of these two. The page may pass through the
# second one to the socket of the worker, but not look around or put anything there.
RUN ["bun", "--no-install", "-e", "const fs = require('node:fs'); for (const [path, mode] of [['/secret', 0o700], ['/run/retrievarr', 0o710]]) { fs.mkdirSync(path, { recursive: true }); fs.chownSync(path, 47382, 47380); fs.chmodSync(path, mode); }"]

# The user of the page. The worker needs --user=47382:47380, and otherwise it does not start.
USER 47381:47380
EXPOSE 7387

HEALTHCHECK --interval=60s --timeout=10s --start-period=30s --retries=3 \
  CMD ["bun", "--no-env-file", "--no-install", "src/container.ts", "health"]

ENTRYPOINT ["bun", "--no-env-file", "--no-install", "src/container.ts"]
