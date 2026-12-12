# Self-hosted Web SSH Client: one image, one container, one Node process that
# serves the site, the terminal, and the SSH relay on port 3000.
#   docker build -t websshclient .
#   docker run -d -p 3000:3000 -v ./data:/data -e BASE_URL=http://YOUR_IP:3000 websshclient
# Settings: .env.example. Docs: https://websshclient.com/self-hosted

FROM node:22-slim AS builder
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Self-hosted builds hide the websshclient.com waitlist and send no analytics.
ENV NEXT_PUBLIC_SELF_HOSTED=1 NEXT_TELEMETRY_DISABLED=1
RUN npm test && npx next build \
  # sharp (45 MB of libvips) serves only next/image, which the site does not use.
  && rm -rf .next/standalone/node_modules/sharp .next/standalone/node_modules/@img

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 DATA_DIR=/data
# The standalone build carries only the runtime part of node_modules. The relay
# runs outside Next.js, so its one dependency (ws, no dependencies of its own)
# is copied by hand.
COPY --from=builder /src/.next/standalone/node_modules ./node_modules
COPY --from=builder /src/.next/standalone/.next ./.next
COPY --from=builder /src/.next/static ./.next/static
COPY --from=builder /src/node_modules/ws ./node_modules/ws
COPY --from=builder /src/public ./public
COPY --from=builder /src/package.json /src/server.mjs /src/docker-entrypoint.sh ./
COPY --from=builder /src/relay/config.mjs /src/relay/guard.mjs /src/relay/limits.mjs /src/relay/relay.mjs /src/relay/store.mjs ./relay/
RUN mkdir -p /data && chown node:node /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
LABEL org.opencontainers.image.title="Web SSH Client" \
  org.opencontainers.image.description="Browser SSH client with a guarded WebSocket relay, self-hosted" \
  org.opencontainers.image.source="https://github.com/tokensflow/websshclient" \
  org.opencontainers.image.url="https://websshclient.com/self-hosted"
# The entrypoint makes a bind-mounted /data writable, then runs Node as the
# unprivileged node user (uid 1000).
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "--disable-warning=ExperimentalWarning", "server.mjs"]
