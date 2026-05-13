# GitHub Actions Workflows

This directory contains CI/CD workflows for the Secure Shopping Agent Platform.

## Workflows

### 1. CI Workflow (`ci.yml`)

**Triggers:**
- Pull requests to `main` or `develop` branches
- Pushes to `main` or `develop` branches

**Jobs:**
- **Lint**: Runs ESLint, format checking, and TypeScript type checking
- **Test**: Runs unit tests with coverage reporting
- **Build**: Builds all TypeScript services and applications
- **Security Scan**: Runs npm audit and Snyk security scanning
- **PR Checks Summary**: Aggregates all check results

**Coverage Reporting:**
- Uploads coverage to Codecov
- Archives coverage reports as artifacts (7 days retention)

### 2. Docker Build and Push (`docker-build.yml`)

**Triggers:**
- Pull requests to `main` or `develop` branches
- Pushes to `main` or `develop` branches
- Version tags (`v*`)

**Jobs:**
- **Build and Push Services**: Builds Docker images for all 6 microservices (auth, product, order, payment, notification, audit)
- **Build Web App**: Builds Docker image for the web application
- **Build Admin App**: Builds Docker image for the admin application

**Features:**
- Uses GitHub Container Registry (ghcr.io)
- Implements Docker layer caching for faster builds
- Generates semantic version tags
- Only pushes images on non-PR events

### 3. Coverage Report (`coverage-report.yml`)

**Triggers:**
- Pull requests to `main` or `develop` branches
- Pushes to `main` or `develop` branches

**Jobs:**
- **Generate Coverage Report**: Runs tests with coverage and generates detailed reports

**Features:**
- Uploads coverage to Codecov
- Comments coverage summary on PRs
- Checks 80% coverage threshold
- Archives HTML coverage reports (30 days retention)
- Adds coverage summary to GitHub Actions summary

### 4. Dependency Review (`dependency-review.yml`)

**Triggers:**
- Pull requests to `main` or `develop` branches

**Jobs:**
- **Dependency Review**: Reviews dependency changes in PRs

**Features:**
- Fails on moderate or higher severity vulnerabilities
- Denies GPL-2.0 and GPL-3.0 licenses
- Comments summary in PR

## Required Secrets

Configure the following secrets in your GitHub repository:

### Optional Secrets
- `CODECOV_TOKEN`: Token for uploading coverage to Codecov (optional but recommended)
- `SNYK_TOKEN`: Token for Snyk security scanning (optional but recommended)

### Automatic Secrets
- `GITHUB_TOKEN`: Automatically provided by GitHub Actions (no configuration needed)

## Setup Instructions

### 1. Enable GitHub Actions

Ensure GitHub Actions is enabled in your repository settings.

### 2. Configure Codecov (Optional)

1. Sign up at [codecov.io](https://codecov.io)
2. Add your repository
3. Copy the upload token
4. Add it as `CODECOV_TOKEN` secret in GitHub repository settings

### 3. Configure Snyk (Optional)

1. Sign up at [snyk.io](https://snyk.io)
2. Get your API token from account settings
3. Add it as `SNYK_TOKEN` secret in GitHub repository settings

### 4. Configure Container Registry

The workflows use GitHub Container Registry (ghcr.io) by default. No additional configuration is needed as it uses the `GITHUB_TOKEN` automatically.

To use a different registry (e.g., Docker Hub, AWS ECR):
1. Update the `REGISTRY` environment variable in `docker-build.yml`
2. Add appropriate registry credentials as secrets
3. Update the login action accordingly

## Branch Protection Rules

Recommended branch protection rules for `main` branch:

- ✅ Require pull request reviews before merging
- ✅ Require status checks to pass before merging:
  - `Lint`
  - `Test`
  - `Build`
  - `Security Scan`
- ✅ Require branches to be up to date before merging
- ✅ Require linear history
- ✅ Include administrators

## Workflow Status Badges

Add these badges to your README.md:

```markdown
![CI](https://github.com/YOUR_USERNAME/YOUR_REPO/workflows/CI/badge.svg)
![Docker Build](https://github.com/YOUR_USERNAME/YOUR_REPO/workflows/Docker%20Build%20and%20Push/badge.svg)
![Coverage](https://codecov.io/gh/YOUR_USERNAME/YOUR_REPO/branch/main/graph/badge.svg)
```

## Local Testing

Before pushing, you can run the same checks locally:

```bash
# Lint
pnpm lint

# Format check
pnpm format:check

# Type check
pnpm type-check

# Run tests with coverage
pnpm test -- --coverage

# Build
pnpm build
```

## Troubleshooting

### Coverage Upload Fails

If Codecov upload fails, the workflow will continue (fail_ci_if_error: false). Check:
- CODECOV_TOKEN is correctly set
- Repository is added to Codecov
- Network connectivity

### Docker Build Fails

Common issues:
- Dockerfile not found: Check service names in matrix match directory structure
- Build context issues: Ensure Dockerfile paths are correct
- Registry authentication: Verify GITHUB_TOKEN has package write permissions

### Security Scan Warnings

Security scans are set to `continue-on-error: true` to avoid blocking PRs on low-severity issues. Review the scan results and address high-severity vulnerabilities.

## Performance Optimization

The workflows implement several optimizations:

1. **Dependency Caching**: Uses pnpm cache to speed up dependency installation
2. **Docker Layer Caching**: Uses GitHub Actions cache for Docker layers
3. **Parallel Jobs**: Lint, test, and security scans run in parallel
4. **Artifact Retention**: Limited retention periods to save storage

## Maintenance

### Updating Actions Versions

Regularly update action versions to get latest features and security fixes:

```bash
# Check for outdated actions
gh api repos/:owner/:repo/actions/workflows --jq '.workflows[].path' | \
  xargs -I {} gh api repos/:owner/:repo/contents/{} --jq '.content' | \
  base64 -d | grep 'uses:' | sort -u
```

### Monitoring Workflow Usage

Monitor GitHub Actions usage in repository settings to stay within limits:
- Free tier: 2,000 minutes/month for private repos
- Public repos: Unlimited

## Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Docker Build Push Action](https://github.com/docker/build-push-action)
- [Codecov GitHub Action](https://github.com/codecov/codecov-action)
- [Snyk GitHub Actions](https://github.com/snyk/actions)
