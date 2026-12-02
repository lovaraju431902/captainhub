FROM node:22-bookworm-slim

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates chromium ffmpeg fontconfig fonts-noto-core openssl python3 python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/matte \
    && /opt/matte/bin/pip install --no-cache-dir numpy onnxruntime

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund \
    && npm run db:generate:postgres
COPY . .
RUN npm run build \
    && node template/render.mjs --build-bundle /app/.render-bundle \
    && install -d -o node -g node /app/.studio /app/.studio/objects

ENV HOST=0.0.0.0 \
    PATH="/opt/matte/bin:${PATH}" \
    RENDER_CAPTION_BUNDLE=/app/.render-bundle \
    REMOTION_BROWSER_EXECUTABLE=/usr/bin/chromium \
    FOREGROUND_PYTHON_PATH=/opt/matte/bin/python
USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]
