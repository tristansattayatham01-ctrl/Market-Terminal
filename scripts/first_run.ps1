# Optional: one-click first ingest (prices only, no API keys required)
# Usage: from project root, after activating .venv
#   .\scripts\first_run.ps1

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
    Write-Host "Created .env from .env.example — edit DATABASE_URL before continuing." -ForegroundColor Yellow
}

Write-Host "Running yfinance price ingest..." -ForegroundColor Cyan
python -m src.pipeline --skip-av --skip-fred --skip-news
Write-Host "Done. Next: streamlit run dashboard/app.py" -ForegroundColor Green
