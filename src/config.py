"""Market Pulse — shared configuration loaded from environment."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env", override=True)


def get_settings() -> dict:
    """Load settings from .env on each call (no permanent cache)."""
    load_dotenv(ROOT / ".env", override=True)
    watchlist = os.getenv("WATCHLIST", "AAPL,MSFT,GOOGL,AMZN,TSLA,NVDA,META,SPY,QQQ,IWM")
    return {
        "database_url": os.getenv(
            "DATABASE_URL",
            "mysql+pymysql://root:mysecretpassword@localhost:3306/market_pulse",
        ),
        "alpha_vantage_api_key": os.getenv("ALPHA_VANTAGE_API_KEY", ""),
        "fred_api_key": os.getenv("FRED_API_KEY", ""),
        "news_api_key": os.getenv("NEWS_API_KEY", ""),
        "watchlist": [t.strip().upper() for t in watchlist.split(",") if t.strip()],
        "schedule_minutes": int(os.getenv("SCHEDULE_MINUTES", "60")),
    }


# Core FRED series used on the Macro tab
FRED_SERIES = {
    "GDP": "Gross Domestic Product",
    "CPIAUCSL": "CPI (All Urban Consumers)",
    "UNRATE": "Unemployment Rate",
    "FEDFUNDS": "Federal Funds Rate",
    "DGS10": "10-Year Treasury Yield",
    "T10YIE": "10-Year Breakeven Inflation",
}
