module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
  },
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    project: './tsconfig.json',
  },
  plugins: ['@typescript-eslint', 'prettier'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-requiring-type-checking',
    'prettier',
  ],
  rules: {
    // Prettier integration
    'prettier/prettier': 'error',

    // TypeScript specific rules
    '@typescript-eslint/explicit-function-return-type': [
      'warn',
      {
        allowExpressions: true,
        allowTypedFunctionExpressions: true,
      },
    ],
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
      },
    ],
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    '@typescript-eslint/await-thenable': 'error',
    '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    '@typescript-eslint/prefer-nullish-coalescing': 'warn',
    '@typescript-eslint/prefer-optional-chain': 'warn',
    '@typescript-eslint/strict-boolean-expressions': 'off',

    // General rules
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'no-debugger': 'error',
    'no-alert': 'error',
    'prefer-const': 'error',
    'no-var': 'error',
    eqeqeq: ['error', 'always'],
    curly: ['error', 'all'],
    'no-throw-literal': 'error',
    'prefer-promise-reject-errors': 'error',

    // Security rules
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-script-url': 'error',

    // SQL Injection Prevention (需求 3.3)
    // Forbid $queryRawUnsafe and $executeRawUnsafe — these bypass Prisma's
    // parameterization and allow raw string interpolation into SQL.
    'no-restricted-syntax': [
      'error',
      {
        // prisma.$queryRawUnsafe(...)
        selector:
          "CallExpression[callee.property.name='$queryRawUnsafe']",
        message:
          '[SQL Injection Prevention] prisma.$queryRawUnsafe() is forbidden. ' +
          'Use prisma.$queryRaw`...` with a tagged template literal, or use ' +
          'Prisma ORM methods (findMany, findUnique, create, update, delete). ' +
          'See packages/shared/src/database/SQL_INJECTION_PREVENTION.md',
      },
      {
        // prisma.$executeRawUnsafe(...)
        selector:
          "CallExpression[callee.property.name='$executeRawUnsafe']",
        message:
          '[SQL Injection Prevention] prisma.$executeRawUnsafe() is forbidden. ' +
          'Use prisma.$executeRaw`...` with a tagged template literal, or use ' +
          'Prisma ORM methods (findMany, findUnique, create, update, delete). ' +
          'See packages/shared/src/database/SQL_INJECTION_PREVENTION.md',
      },
    ],
  },
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'build/',
    'coverage/',
    '*.config.js',
    '*.config.ts',
  ],
};
