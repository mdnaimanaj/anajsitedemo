FROM node:22-bookworm-slim

WORKDIR /app

# Install build essentials for better-sqlite3 native compilation if prebuild is unavailable
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ sqlite3 curl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi

COPY . .
RUN npm run build

# Persistent volume directory for SQLite DB, WAL files, backups, and uploaded media
RUN mkdir -p /app/data/backups /app/data/uploads/products /app/data/uploads/cvs
VOLUME ["/app/data"]

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://localhost:3000/api/health || exit 1

CMD ["npm", "start"]
