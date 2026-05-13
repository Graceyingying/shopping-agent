# Docker Configuration for Microservices

This directory contains optimized Dockerfiles for all microservices in the Secure Shopping Agent Platform.

## Architecture Overview

Each service uses a **multi-stage build** approach with the following stages:

1. **Builder Stage**: Compiles TypeScript code and prepares artifacts
2. **Production Stage**: Creates minimal runtime image with only production dependencies

## Key Features

### ✅ Multi-Stage Build
- Separates build dependencies from runtime dependencies
- Significantly reduces final image size (typically 50-70% smaller)
- Only production artifacts are included in the final image

### ✅ Node.js 20 Alpine Base Image
- Uses `node:20-alpine` for minimal footprint
- Alpine Linux provides security and size benefits
- Includes only essential system libraries

### ✅ Non-Root User Execution
- Creates dedicated `nodejs` user (UID 1001, GID 1001)
- All processes run as non-root for enhanced security
- Follows principle of least privilege

### ✅ Security Best Practices
- Uses `dumb-init` for proper signal handling and zombie process reaping
- Implements health checks for container orchestration
- Proper file ownership with `--chown` flag
- Minimal attack surface with Alpine base

### ✅ Optimized Layer Caching
- Package files copied before source code
- Dependencies installed before build step
- Maximizes Docker layer cache efficiency

## Services and Ports

| Service      | Port | Dockerfile Path                |
|--------------|------|--------------------------------|
| Auth         | 3001 | `services/auth/Dockerfile`     |
| Product      | 3002 | `services/product/Dockerfile`  |
| Order        | 3003 | `services/order/Dockerfile`    |
| Payment      | 3004 | `services/payment/Dockerfile`  |
| Notification | 3005 | `services/notification/Dockerfile` |
| Audit        | 3006 | `services/audit/Dockerfile`    |

## Building Images

### Build a Single Service

```bash
# From project root
docker build -f services/auth/Dockerfile -t secure-shopping/auth:latest .
```

### Build All Services

```bash
# Auth Service
docker build -f services/auth/Dockerfile -t secure-shopping/auth:latest .

# Product Service
docker build -f services/product/Dockerfile -t secure-shopping/product:latest .

# Order Service
docker build -f services/order/Dockerfile -t secure-shopping/order:latest .

# Payment Service
docker build -f services/payment/Dockerfile -t secure-shopping/payment:latest .

# Notification Service
docker build -f services/notification/Dockerfile -t secure-shopping/notification:latest .

# Audit Service
docker build -f services/audit/Dockerfile -t secure-shopping/audit:latest .
```

### Build with BuildKit (Recommended)

```bash
# Enable BuildKit for better performance
export DOCKER_BUILDKIT=1

# Build with cache mount for faster builds
docker build \
  --build-arg BUILDKIT_INLINE_CACHE=1 \
  -f services/auth/Dockerfile \
  -t secure-shopping/auth:latest \
  .
```

## Running Containers

### Run a Single Service

```bash
docker run -d \
  --name auth-service \
  -p 3001:3001 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/db" \
  -e REDIS_URL="redis://host:6379" \
  -e JWT_SECRET="your-secret-key" \
  secure-shopping/auth:latest
```

### Health Check

Each container includes a health check endpoint:

```bash
# Check container health
docker inspect --format='{{.State.Health.Status}}' auth-service

# View health check logs
docker inspect --format='{{range .State.Health.Log}}{{.Output}}{{end}}' auth-service
```

## Image Size Optimization

The multi-stage build approach provides significant size reduction:

| Stage          | Typical Size |
|----------------|--------------|
| Builder Stage  | ~800-1000 MB |
| Production     | ~150-250 MB  |
| **Savings**    | **~70-80%**  |

## Security Considerations

### Non-Root User
All services run as the `nodejs` user (UID 1001):

```dockerfile
USER nodejs
```

This prevents privilege escalation attacks and follows container security best practices.

### Signal Handling
`dumb-init` is used as the entrypoint to:
- Properly forward signals to the Node.js process
- Reap zombie processes
- Ensure graceful shutdown

### Minimal Base Image
Alpine Linux provides:
- Smaller attack surface
- Fewer vulnerabilities
- Faster image pulls and deployments

## Environment Variables

Each service requires specific environment variables. Common variables include:

```bash
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/shopping_db

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-jwt-secret-key
JWT_REFRESH_SECRET=your-refresh-secret-key

# Service-specific variables
# (See individual service documentation)
```

## Docker Compose

For local development with all services, use Docker Compose (see `docker-compose.yml` in project root).

## Troubleshooting

### Build Fails with "pnpm: not found"

Ensure pnpm is installed in the builder stage:
```dockerfile
RUN npm install -g pnpm
```

### Permission Denied Errors

Check file ownership in the production stage:
```dockerfile
COPY --chown=nodejs:nodejs --from=builder /app/services/auth/dist ./services/auth/dist
```

### Health Check Failing

Ensure your service implements a `/health` endpoint that returns 200 OK:

```typescript
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy' });
});
```

### Large Image Size

1. Verify `.dockerignore` is properly configured
2. Ensure production dependencies only: `pnpm install --prod`
3. Remove unnecessary files from the final stage

## Best Practices

1. **Always build from project root**: Docker context needs access to shared packages
2. **Use specific tags**: Avoid `latest` in production, use semantic versioning
3. **Scan for vulnerabilities**: Use `docker scan` or Trivy before deployment
4. **Monitor image size**: Keep production images under 300 MB when possible
5. **Update base images regularly**: Keep Node.js and Alpine versions current

## CI/CD Integration

Example GitHub Actions workflow:

```yaml
- name: Build Docker Image
  run: |
    docker build \
      -f services/auth/Dockerfile \
      -t ${{ secrets.REGISTRY }}/auth:${{ github.sha }} \
      .

- name: Push to Registry
  run: |
    docker push ${{ secrets.REGISTRY }}/auth:${{ github.sha }}
```

## Additional Resources

- [Docker Multi-Stage Builds](https://docs.docker.com/build/building/multi-stage/)
- [Node.js Docker Best Practices](https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md)
- [Alpine Linux Security](https://alpinelinux.org/about/)
- [dumb-init Documentation](https://github.com/Yelp/dumb-init)
