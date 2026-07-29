# Keep Market Terminal data fresh (MySQL + live pipeline + API + UI)
# Usage:  .\scripts\start_live.ps1

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

Write-Host "Starting MySQL..." -ForegroundColor Cyan
docker compose up -d

Write-Host "Waiting for MySQL healthy..." -ForegroundColor Cyan
for ($i = 1; $i -le 40; $i++) {
  $s = docker inspect --format='{{.State.Health.Status}}' market-pulse-mysql 2>$null
  if ($s -eq "healthy") { break }
  Start-Sleep -Seconds 3
}

$venvPy = Join-Path (Get-Location) ".venv\Scripts\python.exe"
if (-not (Test-Path $venvPy)) { throw "Missing .venv — run: python -m venv .venv && .\.venv\Scripts\pip install -r requirements.txt" }

Write-Host "Starting live data pipeline (prices every 2m, news every 30m)..." -ForegroundColor Cyan
Start-Process -FilePath $venvPy -ArgumentList "-m","src.pipeline","--live" -WorkingDirectory (Get-Location) -WindowStyle Minimized

Write-Host "Starting API :8000..." -ForegroundColor Cyan
Start-Process -FilePath $venvPy -ArgumentList "-m","uvicorn","api.main:app","--host","127.0.0.1","--port","8000" -WorkingDirectory (Get-Location) -WindowStyle Minimized

Write-Host "Starting UI :5173..." -ForegroundColor Cyan
Start-Process -FilePath "npm" -ArgumentList "run","dev","--","--host","127.0.0.1","--port","5173" -WorkingDirectory (Join-Path (Get-Location) "frontend\app") -WindowStyle Minimized

Write-Host ""
Write-Host "Live stack launched:" -ForegroundColor Green
Write-Host "  UI  http://127.0.0.1:5173"
Write-Host "  API http://127.0.0.1:8000/status"
Write-Host "Leave the minimized windows open for continuous refresh."
