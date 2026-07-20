# Market Terminal (Lovable UI)

Extracted from Lovable zip into `frontend/app`, then made runnable as a Vite + React SPA wired to the Market Pulse FastAPI backend.

## Run

Terminal 1 — API:
```powershell
cd "c:\Cursor Projects\market-pulse"
docker compose up -d
.\.venv\Scripts\Activate.ps1
uvicorn api.main:app --reload --port 8000
```

Terminal 2 — UI:
```powershell
cd "c:\Cursor Projects\market-pulse\frontend\app"
npm run dev
```

- UI: http://localhost:5173  
- API: http://localhost:8000/docs  

`VITE_API_BASE` is set in `.env` to `http://localhost:8000`.
