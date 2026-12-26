# syntax=docker/dockerfile:1
# Image für den Betrieb auf einem eigenen Server (Coolify). Vercel nutzt diese Datei nicht.

ARG NODE_IMAGE=node:24.24.0-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN BUILD_STANDALONE=1 npm run build

FROM ${NODE_IMAGE} AS runtime
# Chromium für die PDF-Ausgabe. Open Sans ist absichtlich die einzige Schrift: Damit sieht das PDF
# genauso aus wie mit dem Serverless-Chromium auf Vercel. tini räumt beendete Chromium-Prozesse ab.
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-open-sans tini \
  && rm -rf /var/lib/apt/lists/*
COPY docker/fonts-local.conf /etc/fonts/local.conf
# Bricht den Build ab, wenn eine andere Schrift als Open Sans greifen würde.
RUN fc-cache -f && fc-match serif | grep -q "Open Sans"
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]
