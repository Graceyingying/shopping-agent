# PowerShell script to setup Husky

Write-Host "Setting up Husky..." -ForegroundColor Cyan

# Initialize husky
npx husky install

# Create pre-commit hook
npx husky add .husky/pre-commit "npx lint-staged"

Write-Host "✅ Husky pre-commit hook configured successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "To test the setup, try:" -ForegroundColor Yellow
Write-Host "  npm run lint" -ForegroundColor White
Write-Host "  npm run format:check" -ForegroundColor White
