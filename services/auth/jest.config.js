/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],

  // Explicitly use ts-jest for all TypeScript files
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: {
        module: 'commonjs',
        moduleResolution: 'node',
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        verbatimModuleSyntax: false,
        isolatedModules: true,
        skipLibCheck: true,
        strict: false,
      },
      diagnostics: false,
    }],
  },

  // Prevent Jest from using babel-jest
  transformIgnorePatterns: [
    'node_modules/(?!(@secure-shopping)/)',
  ],

  // Module resolution
  moduleFileExtensions: ['ts', 'js', 'json', 'node'],
  moduleNameMapper: {
    '^@secure-shopping/shared/(.*)$': '<rootDir>/../../packages/shared/src/$1',
    '^@secure-shopping/shared$': '<rootDir>/../../packages/shared/src/index.ts',
  },

  // Coverage settings
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/*.test.ts',
    '!src/**/*.spec.ts',
    '!src/index.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],

  verbose: true,
  testTimeout: 10000,

  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};
