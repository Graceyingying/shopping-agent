# Multi-stage build for Auth Service
# Stage 1: Build stage
FROM node:26-alpine AS builder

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
COPY services/auth ./services/auth

# Install dependencies and openssl for Prisma
RUN apk add --no-cache openssl
RUN pnpm install --no-frozen-lockfile


# Build the service
WORKDIR /app/services/auth
RUN pnpm run build

# Stage 2: Production stage
FROM node:26-alpine AS production

# Install dumb-init and openssl for proper signal handling and Prisma support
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
COPY --chown=nodejs:nodejs --from=builder /app/services/auth/dist ./services/auth/dist
COPY --chown=nodejs:nodejs --from=builder /app/services/auth/package.json ./services/auth/
# Copy RSA key files ??required for JWT signing/verification (RS256)
# In production, mount these via a secret manager (AWS Secrets Manager / K8s Secret)
# rather than baking them into the image.
COPY --chown=nodejs:nodejs --from=builder /app/services/auth/keys ./services/auth/keys

# Install production dependencies only
RUN pnpm install --prod --no-frozen-lockfile

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 3001

# Set working directory to service
WORKDIR /app/services/auth

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the service
CMD ["node", "dist/index.js"]
