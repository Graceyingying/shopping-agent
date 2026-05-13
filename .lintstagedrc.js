module.exports = {
  // TypeScript files
  '**/*.{ts,tsx}': [
    'eslint --fix',
    'prettier --write',
    () => 'tsc --noEmit', // Type check
  ],

  // JavaScript files
  '**/*.{js,jsx}': ['eslint --fix', 'prettier --write'],

  // JSON, Markdown, YAML files
  '**/*.{json,md,yml,yaml}': ['prettier --write'],

  // Package.json
  'package.json': ['prettier --write'],
};
