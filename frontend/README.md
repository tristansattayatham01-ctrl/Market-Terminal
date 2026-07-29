# Market Terminal

React frontend with an updated dark terminal style: sidebar categories, global search, market ticker, and filterable boards.

## Categories
Dashboard · Companies · News · Insiders · Politicians · Institutions · ETFs · Crypto · Press Releases · SEC Filings · Alerts · Pre-Market · Calendar

Live data today: **Dashboard**, **Companies**, **ETFs**, **News / Press / SEC** (from your MySQL + NewsAPI ingest).  
Other boards include matching filter layouts and empty states until those feeds are connected.

## Run
```powershell
# 1) MySQL
cd "c:\Cursor Projects\market-pulse"
docker compose up -d

# 2) API
.\.venv\Scripts\Activate.ps1
uvicorn api.main:app --reload --port 8000

# 3) UI
cd frontend\app
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
