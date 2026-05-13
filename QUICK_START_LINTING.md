# Quick Start: Linting Setup

## 1. Install Dependencies

```bash
npm install
```

## 2. Setup Git Hooks

**Windows:**
```powershell
.\setup-husky.ps1
```

**Linux/Mac:**
```bash
chmod +x setup-husky.sh
./setup-husky.sh
```

## 3. Test the Setup

```bash
# Check for linting errors
npm run lint

# Auto-fix linting errors
npm run lint:fix

# Format all files
npm run format

# Check formatting
npm run format:check

# Type check
npm run type-check
```

## 4. IDE Setup (Optional but Recommended)

### VS Code
1. Install recommended extensions (prompt will appear)
2. Reload VS Code
3. Settings are already configured in `.vscode/settings.json`

### Other IDEs
See `LINTING_SETUP.md` for detailed instructions.

## What Happens on Commit?

When you run `git commit`, the pre-commit hook will automatically:
1. ✅ Run ESLint on staged TypeScript/JavaScript files
2. ✅ Format staged files with Prettier
3. ✅ Run TypeScript type checking

If any check fails, the commit will be blocked.

## Common Commands

| Command | Description |
|---------|-------------|
| `npm run lint` | Check for linting errors |
| `npm run lint:fix` | Fix linting errors automatically |
| `npm run format` | Format all files with Prettier |
| `npm run format:check` | Check if files are formatted |
| `npm run type-check` | Run TypeScript type checking |

## Need Help?

See `LINTING_SETUP.md` for detailed documentation.
