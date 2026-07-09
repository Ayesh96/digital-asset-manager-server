# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies for building
RUN apk add --no-cache python3 make g++ ffmpeg vips-dev

COPY package*.json ./
# Install all dependencies including dev dependencies for building
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Install ffmpeg for runtime video processing
RUN apk add --no-cache ffmpeg

# Install only production dependencies
COPY package*.json ./
COPY --from=builder /app/node_modules ./node_modules

# Copy built application and migrations from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/drizzle.config.ts ./
COPY --from=builder /app/firebase-service-account.json ./

EXPOSE 3001

ENV NODE_ENV=production
CMD ["sh", "-c", "npm run dz:migrate && node dist/core/db/seed_plans.js && npm start"]