# Start MySQL in Docker (requires Docker Desktop running)
# Usage from project root:  .\scripts\start_db.ps1

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "Docker is not installed or not on PATH." -ForegroundColor Red
    Write-Host "Install Docker Desktop, then restart the terminal."
    exit 1
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker is installed but not running. Open Docker Desktop and try again." -ForegroundColor Yellow
    exit 1
}

docker compose up -d
Write-Host ""
Write-Host "MySQL is starting. DATABASE_URL should be:" -ForegroundColor Green
Write-Host "  mysql+pymysql://root:mysecretpassword@localhost:3306/market_pulse"
Write-Host ""
Write-Host "Check status:  docker compose ps"
Write-Host "Stop DB:       docker compose down"
