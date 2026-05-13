# CI/CD Setup Guide

This document provides an overview of the CI/CD configuration for the Secure Shopping Agent Platform.

## Overview

The project uses GitHub Actions for continuous integration and continuous deployment. The CI/CD pipeline includes:

- ✅ Automated linting and code quality checks
- ✅ Automated testing with coverage reporting
- ✅ TypeScript compilation and build verification
- ✅ Security vulnerability scanning
- ✅ Docker image building and publishing
- ✅ Dependency review and updates

## Workflows

### 1. CI Workflow (`.github/workflows/ci.yml`)

**Purpose**: Validates code quality, runs tests, and builds the project on every PR and push.

**Triggers**:
- Pull requests to `main` or `develop`
- Pushes to `main` or `develop`

**Jobs**:

1. **Lint** (runs in parallel)
   - ESLint code quality checks
   - Prettier formatting verification
   - TypeScript type checking

2. **Test** (runs in parallel)
   - Unit tests execution
   - Coverage report generation
   - Coverage upload to Codecov
   - Artifact archival (7 days)

3. **Build** (runs after lint and test)
   - TypeScript compilation
   - Service and app builds
   - Build artifact archival (7 days)

4. **Security Scan** (runs in parallel)
   - npm audit for known vulnerabilities
   - Snyk security scanning (optional)

5. **PR Checks Summary**
   - Aggregates all job results
   - Fails if any required check fails

### 2. Docker Build Workflow (`.github/workflows/docker-build.yml`)

**Purpose**: Builds and publishes Docker images for all services and applications.

**Triggers**:
- Pull requests to `main` or `develop` (build only)
- Pushes to `main` or `develop` (build and push)
- Version tags `v*` (build and push with version tags)

**Images Built**:
- 6 microservices: auth, product, order, payment, notification, audit
- 2 frontend apps: web, admin

**Features**:
- Multi-platform builds (linux/amd64, linux/arm64)
- Docker layer caching for faster builds
- Semantic versioning tags
- GitHub Container Registry (ghcr.io) integration

### 3. Coverage Report Workflow (`.github/workflows/coverage-report.yml`)

**Purpose**: Generates detailed test coverage reports and enforces coverage thresholds.

**Triggers**:
- Pull requests to `main` or `develop`
- Pushes to `main` or `develop`

**Features**:
- Coverage summary in GitHub Actions summary
- PR comments with coverage details
- 80% coverage threshold enforcement
- HTML coverage report archival (30 days)
- Codecov integration

### 4. Dependency Review Workflow (`.github/workflows/dependency-review.yml`)

**Purpose**: Reviews dependency changes in pull requests for security and licensing issues.

**Triggers**:
- Pull requests to `main` or `develop`

**Features**:
- Fails on moderate or higher severity vulnerabilities
- Blocks GPL-2.0 and GPL-3.0 licenses
- Comments summary in PR

## Setup Instructions

### Step 1: Enable GitHub Actions

1. Go to your repository settings
2. Navigate to "Actions" → "General"
3. Ensure "Allow all actions and reusable workflows" is selected

### Step 2: Configure Secrets (Optional)

Add the following secrets in repository settings (Settings → Secrets and variables → Actions):

#### Codecov Token (Recommended)
```
Name: CODECOV_TOKEN
Value: <your-codecov-token>
```

To get a Codecov token:
1. Sign up at https://codecov.io
2. Add your repository
3. Copy the upload token

#### Snyk Token (Recommended)
```
Name: SNYK_TOKEN
Value: <your-snyk-api-token>
```

To get a Snyk token:
1. Sign up at https://snyk.io
2. Go to Account Settings → API Token
3. Copy the token

### Step 3: Configure Branch Protection

Set up branch protection rules for `main`:

1. Go to Settings → Branches → Add rule
2. Branch name pattern: `main`
3. Enable:
   - ✅ Require a pull request before merging
   - ✅ Require approvals (1+)
   - ✅ Require status checks to pass before merging
   - ✅ Require branches to be up to date before merging
4. Add required status checks:
   - `Lint`
   - `Test`
   - `Build`
   - `Security Scan`
5. Enable:
   - ✅ Require conversation resolution before merging
   - ✅ Require linear history
   - ✅ Include administrators

### Step 4: Configure Container Registry

The workflows use GitHub Container Registry (ghcr.io) by default. To enable:

1. Go to Settings → Actions → General
2. Scroll to "Workflow permissions"
3. Select "Read and write permissions"
4. Check "Allow GitHub Actions to create and approve pull requests"

### Step 5: Enable Dependabot

Dependabot is configured in `.github/dependabot.yml` to automatically:
- Update npm dependencies weekly
- Update GitHub Actions weekly
- Update Docker base images weekly

To enable:
1. Go to Settings → Security & analysis
2. Enable "Dependabot alerts"
3. Enable "Dependabot security updates"
4. Enable "Dependabot version updates"

## Local Development

Before pushing code, run these checks locally:

```bash
# Install dependencies
pnpm install

# Run linting
pnpm lint

# Fix linting issues
pnpm lint:fix

# Check formatting
pnpm format:check

# Fix formatting
pnpm format

# Type check
pnpm type-check

# Run tests
pnpm test

# Run tests with coverage
pnpm test -- --coverage

# Build all services
pnpm build
```

## Workflow Status Badges

Add these badges to your `README.md`:

```markdown
![CI](https://github.com/YOUR_USERNAME/YOUR_REPO/workflows/CI/badge.svg)
![Docker Build](https://github.com/YOUR_USERNAME/YOUR_REPO/workflows/Docker%20Build%20and%20Push/badge.svg)
[![codecov](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO/branch/main/graph/badge.svg)](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO)
```

Replace `YOUR_USERNAME` and `YOUR_REPO` with your actual GitHub username and repository name.

## Troubleshooting

### Issue: Workflows not running

**Solution**: Check that GitHub Actions is enabled in repository settings.

### Issue: Coverage upload fails

**Solution**:
- Verify `CODECOV_TOKEN` is set correctly
- Check that the repository is added to Codecov
- The workflow will continue even if upload fails (fail_ci_if_error: false)

### Issue: Docker build fails with permission error

**Solution**:
- Ensure "Read and write permissions" is enabled in Actions settings
- Verify the `GITHUB_TOKEN` has package write permissions

### Issue: Security scan blocks PR

**Solution**:
- Security scans are set to `continue-on-error: true`
- Review the scan results and address high-severity issues
- Update dependencies with `pnpm update`

### Issue: Build fails on type checking

**Solution**:
- Run `pnpm type-check` locally to see errors
- Fix TypeScript errors before pushing
- Ensure all `tsconfig.json` files are properly configured

### Issue: Tests fail in CI but pass locally

**Solution**:
- Check for environment-specific issues
- Ensure all test dependencies are in `package.json`
- Run tests with `--ci` flag locally: `pnpm test -- --ci`
- Check for timezone or locale-specific test failures

## Performance Optimization

The workflows implement several optimizations:

1. **Parallel Execution**: Lint, test, and security scans run in parallel
2. **Dependency Caching**: pnpm cache speeds up dependency installation
3. **Docker Layer Caching**: GitHub Actions cache for Docker layers
4. **Artifact Retention**: Limited retention periods (7-30 days) to save storage
5. **Conditional Execution**: Docker push only on non-PR events

## Monitoring and Maintenance

### Monitor Workflow Usage

Check GitHub Actions usage:
1. Go to Settings → Billing → Plans and usage
2. View "Actions" usage
3. Free tier: 2,000 minutes/month for private repos
4. Public repos: Unlimited

### Update Actions Versions

Regularly update action versions in workflow files:
- `actions/checkout@v4` → Check for v5
- `actions/setup-node@v4` → Check for v5
- `docker/build-push-action@v5` → Check for v6

Dependabot will automatically create PRs for GitHub Actions updates.

### Review Security Scans

Regularly review security scan results:
1. Check Dependabot alerts
2. Review Snyk scan results
3. Address high and critical vulnerabilities promptly

## Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [pnpm CI Guide](https://pnpm.io/continuous-integration)
- [Docker Build Push Action](https://github.com/docker/build-push-action)
- [Codecov Documentation](https://docs.codecov.com/)
- [Snyk Documentation](https://docs.snyk.io/)

## Support

For issues with CI/CD setup:
1. Check workflow logs in the Actions tab
2. Review this documentation
3. Check the `.github/workflows/README.md` file
4. Create an issue using the bug report template

---

**Last Updated**: 2025
**Maintained By**: Development Team
