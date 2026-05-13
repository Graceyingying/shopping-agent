# ESLint and Prettier Setup Guide

This document explains the linting and formatting configuration for the Secure Shopping Agent Platform.

## Overview

The project uses:
- **ESLint** for code quality and TypeScript linting
- **Prettier** for code formatting
- **Husky** for Git hooks
- **lint-staged** for running linters on staged files

## Installation

Install all dependencies:

```bash
npm install
# or
pnpm install
```

## Setup Husky (First Time Only)

After installing dependencies, run the setup script:

**On Windows (PowerShell):**
```powershell
.\setup-husky.ps1
```

**On Linux/Mac:**
```bash
chmod +x setup-husky.sh
./setup-husky.sh
```

**Or manually:**
```bash
npx husky install
npx husky add .husky/pre-commit "npx lint-staged"
```

## Available Scripts

### Linting

```bash
# Run ESLint on all files
npm run lint

# Run ESLint and auto-fix issues
npm run lint:fix
```

### Formatting

```bash
# Format all files with Prettier
npm run format

# Check if files are formatted correctly
npm run format:check
```

### Type Checking

```bash
# Run TypeScript type checking
npm run type-check
```

## Configuration Files

### `.eslintrc.js`
ESLint configuration with TypeScript support and security rules.

**Key Features:**
- TypeScript ESLint parser and plugin
- Prettier integration
- Security rules (no-eval, no-implied-eval, etc.)
- Async/await best practices
- Strict type checking

### `.prettierrc`
Prettier configuration for consistent code formatting.

**Settings:**
- Single quotes
- Semicolons
- 2 spaces indentation
- 100 character line width
- Trailing commas (ES5)

### `.lintstagedrc.js`
Configuration for lint-staged to run linters on staged files.

**Actions:**
- ESLint fix on TypeScript/JavaScript files
- Prettier format on all supported files
- TypeScript type checking

## Pre-commit Hook

The pre-commit hook automatically runs when you commit:

1. **ESLint** checks and fixes TypeScript/JavaScript files
2. **Prettier** formats all staged files
3. **TypeScript** type checks the code

If any check fails, the commit will be blocked until issues are resolved.

## IDE Integration

### VS Code

Install these extensions:
- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

Add to `.vscode/settings.json`:
```json
{
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "eslint.validate": [
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact"
  ]
}
```

### WebStorm / IntelliJ IDEA

1. Go to **Settings** → **Languages & Frameworks** → **JavaScript** → **Prettier**
2. Enable "On save" and "On code reformat"
3. Go to **Settings** → **Languages & Frameworks** → **JavaScript** → **Code Quality Tools** → **ESLint**
4. Enable "Automatic ESLint configuration"

## Ignoring Files

### `.eslintignore`
Specifies files/directories to ignore for ESLint.

### `.prettierignore`
Specifies files/directories to ignore for Prettier.

## Troubleshooting

### Husky hooks not running

```bash
# Reinstall husky
rm -rf .husky
npm run prepare
```

### ESLint errors on valid code

Check if your `tsconfig.json` is properly configured and accessible.

### Prettier conflicts with ESLint

The configuration uses `eslint-config-prettier` to disable conflicting rules. If you see conflicts, ensure all dependencies are up to date.

### Pre-commit hook is slow

lint-staged only runs on staged files, but TypeScript type checking can be slow. Consider:
- Using `--incremental` flag in tsconfig.json
- Splitting type checking into a separate CI step

## Best Practices

1. **Run linters before committing**: Use `npm run lint:fix` and `npm run format`
2. **Fix warnings**: Don't ignore ESLint warnings; they often indicate potential issues
3. **Keep dependencies updated**: Regularly update ESLint, Prettier, and plugins
4. **Use IDE integration**: Configure your IDE to show linting errors in real-time
5. **Review auto-fixes**: Always review changes made by `--fix` before committing

## Security Rules

The ESLint configuration includes security-focused rules:

- `no-eval`: Prevents use of eval()
- `no-implied-eval`: Prevents setTimeout/setInterval with strings
- `no-new-func`: Prevents Function constructor
- `no-script-url`: Prevents javascript: URLs
- `@typescript-eslint/no-floating-promises`: Ensures promises are handled
- `@typescript-eslint/no-misused-promises`: Prevents promise misuse

## Contributing

When contributing to this project:

1. Ensure all linting checks pass
2. Format your code with Prettier
3. Fix any TypeScript errors
4. The pre-commit hook will automatically run these checks

## Resources

- [ESLint Documentation](https://eslint.org/docs/latest/)
- [Prettier Documentation](https://prettier.io/docs/en/)
- [TypeScript ESLint](https://typescript-eslint.io/)
- [Husky Documentation](https://typicode.github.io/husky/)
- [lint-staged Documentation](https://github.com/okonet/lint-staged)
