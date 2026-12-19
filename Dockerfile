
FROM node:24-bookworm-slim

WORKDIR /app

# Native dependencies for better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ sqlite3 curl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./

RUN node --version && npm --version

RUN if [ -f package-lock.json ]; then \
      npm ci --no-audit --no-fund --verbose; \
    else \
      npm install --no-audit --no-fund --verbose; \
    fi
COPY . .

RUN npm run build

RUN mkdir -p /app/data/backups \
    /app/data/uploads/products \
    /app/data/uploads/cvs

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://localhost:3000/api/health || exit 1

CMD ["npm", "start"]
