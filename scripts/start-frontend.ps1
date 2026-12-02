# start-frontend.ps1
# Installs node_modules (first run) and launches the Next.js dev server.
# Safe to re-run any time - it skips setup steps that are already done.

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false

$ScriptDir = $PSScriptRoot
$FrontendDir = Join-Path $ScriptDir "..\frontend"

if (-not (Test-Path $FrontendDir)) {
    Write-Host "Could not find a 'frontend' folder next to scripts at: $FrontendDir" -ForegroundColor Red
    exit 1
}

Set-Location $FrontendDir

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host "Node.js was not found on PATH. Install it from https://nodejs.org (LTS) and re-run." -ForegroundColor Red
    exit 1
}

if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies (first run - this can take a minute)..." -ForegroundColor Cyan
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "npm install failed - see the output above." -ForegroundColor Red
        exit 1
    }
}

if (-not (Test-Path ".env.local")) {
    if (Test-Path ".env.local.example") {
        Copy-Item ".env.local.example" ".env.local"
        Write-Host "Created .env.local from .env.local.example" -ForegroundColor Cyan
    }
}

Write-Host ""
Write-Host "Starting frontend at http://localhost:3000" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

$ErrorActionPreference = "Continue"
npm run dev