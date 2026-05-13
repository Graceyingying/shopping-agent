#!/bin/bash

# Initialize husky
npx husky install

# Create pre-commit hook
npx husky add .husky/pre-commit "npx lint-staged"

# Make the hook executable
chmod +x .husky/pre-commit

echo "✅ Husky pre-commit hook configured successfully!"
