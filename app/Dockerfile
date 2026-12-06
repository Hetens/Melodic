FROM node:24-bookworm-slim

# ffmpeg: audio conversion, cover art, probing.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg ca-certificates tini \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /music /data \
 && chown -R node:node /music /data

WORKDIR /app
COPY --chown=node:node package.json server.js ./
COPY --chown=node:node public ./public

ENV NODE_ENV=production \
    PORT=8090 \
    MUSIC_DIR=/music \
    DATA_DIR=/data

USER node
EXPOSE 8090 8091
HEALTHCHECK --interval=60s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:8090/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]
