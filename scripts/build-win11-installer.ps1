$ErrorActionPreference = "Stop"

Write-Host "=== Gridiron Franchise 27 - Windows 11 Installer Builder ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 20+ is required to build the Windows 11 installer."
}

if (-not (Test-Path "node_modules")) {
  Write-Host "Installing base dependencies..." -ForegroundColor Yellow
  npm install
}

Write-Host "Generating Windows .ico and app icons..." -ForegroundColor Yellow
node scripts/generate-icons.mjs

Write-Host "Building production web bundle..." -ForegroundColor Yellow
npm run build

$pkg = Get-Content "package.json" -Raw | ConvertFrom-Json
$hasElectron = $null -ne $pkg.devDependencies.electron
$hasBuilder = $null -ne $pkg.devDependencies.'electron-builder'

if (-not ($hasElectron -and $hasBuilder)) {
  Write-Host "Installing Electron & electron-builder for Windows 11 packaging..." -ForegroundColor Yellow
  npm install -D electron electron-builder
}

Write-Host "Compiling Windows 11 NSIS installer (.exe)..." -ForegroundColor Green
npx electron-builder --win nsis --config electron-builder.json

Write-Host ""
Write-Host "Done! Look in the 'release\' folder for:" -ForegroundColor Green
Get-ChildItem -Path "release" -Filter "*.exe" | ForEach-Object { Write-Host "  -> $($_.FullName)" -ForegroundColor White }
