# start-backend.ps1
# Sets up the venv (first run) and launches the FastAPI backend with auto-reload.
# Safe to re-run any time â€” it skips setup steps that are already done.

$ErrorActionPreference = "Stop"
# PowerShell 7.3+ turns any stderr output from a native program into a
# terminating error when ErrorActionPreference is "Stop" â€” uvicorn logs its
# normal startup messages to stderr, so without this line the script would
# "fail" on its own harmless log output.
$PSNativeCommandUseErrorActionPreference = $false

# Resolve paths relative to this script's location, so it works no matter
# what the project folder is named or where it lives.
$ScriptDir = $PSScriptRoot
$BackendDir = Join-Path $ScriptDir "..\backend"

if (-not (Test-Path $BackendDir)) {
    Write-Host "Could not find a 'backend' folder next to scripts/ at: $BackendDir" -ForegroundColor Red
    exit 1
}

Set-Location $BackendDir

# --- Find a usable Python (avoid 3.14+: pydantic-core has no prebuilt wheel
#     for it yet, so pip tries to compile from Rust and fails) ---
function Get-PythonCommand {
    $preferredVersions = @("3.13", "3.12", "3.11")
    foreach ($v in $preferredVersions) {
        $check = & py "-$v" --version 2>$null
        if ($LASTEXITCODE -eq 0) {
            return "-$v"
        }
    }
    Write-Host "Could not find Python 3.11-3.13 via the 'py' launcher." -ForegroundColor Yellow
    Write-Host "Run 'py -0p' to see what's installed, then edit this script's" -ForegroundColor Yellow
    Write-Host "`$preferredVersions list to match, or install Python 3.13 from python.org." -ForegroundColor Yellow
    exit 1
}

$VenvDir = Join-Path $BackendDir ".venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "No virtual environment found â€ creating one..." -ForegroundColor Cyan
    $pyFlag = Get-PythonCommand
    & py $pyFlag -m venv $VenvDir
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Failed to create the virtual environment." -ForegroundColor Red
        exit 1
    }
}

Write-Host "Installing/checking dependencies..." -ForegroundColor Cyan
& $VenvPython -m pip install -r requirements.txt --quiet
if ($LASTEXITCODE -ne 0) {
    Write-Host "pip install failed â€ see the output above." -ForegroundColor Red
    exit 1
}

if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "Created .env from .env.example" -ForegroundColor Cyan
    }
}

Write-Host ""
Write-Host "Starting backend at http://127.0.0.1:8000  (docs at /docs)" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

# Relax this for the actual server process: uvicorn logs normal startup
# messages to stderr, and PowerShell turns stderr lines into error records â€”
# under "Stop" those get escalated into script-killing exceptions even
# though nothing is actually wrong.
$ErrorActionPreference = "Continue"
& $VenvPython -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
