# start-all.ps1
# Launches the backend and frontend in their own windows, then opens the
# browser once the frontend is likely ready.

$ScriptDir = $PSScriptRoot
$BackendScript = Join-Path $ScriptDir "start-backend.ps1"
$FrontendScript = Join-Path $ScriptDir "start-frontend.ps1"

Write-Host "Launching backend in a new window..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-ExecutionPolicy", "Bypass",
    "-File", "`"$BackendScript`""
)

Write-Host "Launching frontend in a new window..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-ExecutionPolicy", "Bypass",
    "-File", "`"$FrontendScript`""
)

Write-Host ""
Write-Host "Both are starting in their own windows. First run (installing" -ForegroundColor DarkGray
Write-Host "dependencies) can take a minute or two â€ watch those windows for" -ForegroundColor DarkGray
Write-Host "progress or errors." -ForegroundColor DarkGray
Write-Host ""

Write-Host "Waiting a bit before opening the browser..." -ForegroundColor Cyan
Start-Sleep -Seconds 12
Start-Process "http://localhost:3000"
