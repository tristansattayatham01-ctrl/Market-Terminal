# Market Pulse

Past, current, and forward-looking market intelligence: stock prices, top movers, volume leaders, news sentiment, and FRED macro data — backed by a Python data pipeline and MySQL.

## Architecture

```
APIs (yfinance · Alpha Vantage · FRED · NewsAPI)
        │
        ▼
  Python collectors  →  MySQL  →  SQL analytics
        │                   │
        │                   ▼
   schedule/cron       Streamlit dashboard
                              │
                     VADER sentiment scores
```

| Phase | What you get |
|-------|----------------|
| **1 – Data sources** | Free API wiring + `.env.example` signup links |
| **2 – Pipeline** | Collectors, MySQL schema, `%` change SQL, scheduler |
| **3 – Sentiment** | NewsAPI headlines → VADER scores → daily rollups + return insight |
| **4 – Dashboard** | Streamlit: prices, movers, volume, news, macro |

## Quick start

### 1. Start MySQL with Docker (recommended)

Install [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/), open it, wait until it says **Running**, then:

```powershell
cd "c:\Cursor Projects\market-pulse"
docker compose up -d
# or: .\scripts\start_db.ps1
```

This creates database `market_pulse` with user/password `root` / `mysecretpassword` on port `3306`.

**Port conflict tip:** If another MySQL is already using `3306`, stop it first (or change the host port in `docker-compose.yml`).

Manual equivalent:
```powershell
docker run --name my-mysql -e MYSQL_ROOT_PASSWORD=mysecretpassword -e MYSQL_DATABASE=market_pulse -p 3306:3306 -d mysql:8.4
```

### 2. Get free API keys

| Service | Purpose | Signup |
|---------|---------|--------|
| **yfinance** | Daily OHLCV history | No key |
| **Alpha Vantage** | Quote snapshots | https://www.alphavantage.co/support/#api-key |
| **FRED** | GDP, CPI, rates, unemployment | https://fred.stlouisfed.org/docs/api/api_key.html |
| **NewsAPI** | Financial headlines | https://newsapi.org/register |

### 3. Configure environment

```powershell
cd "c:\Cursor Projects\market-pulse"
copy .env.example .env
# Docker defaults already match:
#   mysql+pymysql://root:mysecretpassword@localhost:3306/market_pulse
# Edit .env to add Alpha Vantage / FRED / NewsAPI keys when you have them.
```

### 4. Install & ingest

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# First run: prices only (works with no paid/keyed APIs)
python -m src.pipeline --skip-av --skip-fred --skip-news

# Full pipeline once keys are set
python -m src.pipeline

# Auto-refresh every SCHEDULE_MINUTES (default 60)
python -m src.pipeline --schedule

# Always-on live mode (prices ~every 2m, news 30m, FRED 6h)
python -m src.pipeline --live
# Or: .\scripts\start_live.ps1
```

### 5. Launch the dashboard

```powershell
streamlit run dashboard/app.py
```

## Project layout

```
market-pulse/
├── .env.example
├── docker-compose.yml         # MySQL-only container
├── requirements.txt
├── sql/analytics.sql          # Interview-ready SQL (% change, volume, sentiment lag)
├── src/
│   ├── config.py
│   ├── pipeline.py            # One-shot + schedule entrypoint
│   ├── collectors/
│   │   ├── yfinance_collector.py
│   │   ├── alpha_vantage_collector.py
│   │   ├── fred_collector.py
│   │   └── news_collector.py
│   ├── db/
│   │   └── models.py          # stock_prices, quotes, FRED, news, daily_sentiment
│   ├── analytics/
│   │   └── queries.py         # Top gainers/losers, volume, history
│   └── sentiment/
│       ├── analyzer.py        # VADER
│       └── daily.py           # Aggregates + insight query
└── dashboard/
    └── app.py                 # Streamlit UI
```

## Dashboard tabs

- **Prices** — line chart for 1D / 1W / 1M / 3M / 1Y / 2Y plus return metrics  
- **Top Movers** — biggest % gains and losses  
- **Volume** — most-traded names (proxy for market interest)  
- **News & Sentiment** — color-coded headlines + “when sentiment &lt; −0.3 → next-day return” insight  
- **Macro** — CPI, Fed funds, GDP, unemployment, 10Y from FRED  

## Notes

- **Buy vs sell**: Free APIs expose **volume** (total shares traded), not institutional “most bought/sold.” The Volume tab is labeled accordingly.  
- **Alpha Vantage** free tiers are strictly rate-limited; the pipeline only refreshes the first few watchlist tickers per run. Prefer yfinance for history.  
- NewsAPI free/developer plans have query and historical limits — keep the watchlist focused.

## Cron alternative (optional)

Windows Task Scheduler or Linux/`cron`:

```bash
*/60 * * * * cd /path/to/market-pulse && .venv/bin/python -m src.pipeline --skip-av
```
