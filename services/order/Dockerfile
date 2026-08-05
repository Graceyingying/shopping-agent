# Multi-stage build for Order Service
# Stage 1: Build stage
FROM node:25-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY pnpm-lock.yaml* ./

# Install pnpm
RUN npm install -g pnpm

# Copy workspace configuration
COPY pnpm-workspace.yaml tsconfig.json ./

# Copy shared packages
COPY packages ./packages

# Copy service source
COPY services/order ./services/order

# Install dependencies and openssl for Prisma
RUN apk add --no-cache openssl
RUN pnpm install --no-frozen-lockfile


# Build the service
WORKDIR /app/services/order
RUN pnpm run build

# Stage 2: Production stage
FROM node:25-alpine AS production

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init openssl

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Set working directory
WORKDIR /app

# Copy package files
COPY --chown=nodejs:nodejs package*.json ./
COPY --chown=nodejs:nodejs pnpm-lock.yaml* ./
COPY --chown=nodejs:nodejs pnpm-workspace.yaml ./

# Install pnpm
RUN npm install -g pnpm

# Copy built artifacts from builder
COPY --chown=nodejs:nodejs --from=builder /app/packages ./packages
COPY --chown=nodejs:nodejs --from=builder /app/services/order/dist ./services/order/dist
COPY --chown=nodejs:nodejs --from=builder /app/services/order/package.json ./services/order/

# Install production dependencies only
RUN pnpm install --prod --no-frozen-lockfile

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 3003

# Set working directory to service
WORKDIR /app/services/order

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3003/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the service
CMD ["node", "dist/index.js"]
