FROM node:22-alpine
WORKDIR /app

# Build needs root package.json scripts (Vite → backend/public, then tsc)
COPY package.json ./
COPY scripts ./scripts
COPY backend ./backend
COPY frontend ./frontend

RUN npm install --prefix backend && npm install --prefix frontend
RUN npm run build

WORKDIR /app/backend
ENV NODE_ENV=production
EXPOSE 4000

# Runtime: set DATABASE_URL, JWT_SECRET, PORT in Railway. Schema sync on each start.
CMD ["sh", "-c", "npx prisma db push && node dist/index.js"]
