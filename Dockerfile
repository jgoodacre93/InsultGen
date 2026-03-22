FROM oven/bun:1

WORKDIR /app

COPY backend/package.json ./
COPY backend/node_modules ./node_modules
COPY backend/server.ts ./
COPY backend/insult-generator.ts ./
COPY frontend ./frontend

RUN cd frontend && bun install && bunx vite build --outDir=./dist

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["bun", "run", "server.ts"]
