"""Alpha Vantage collector for real-time / daily adjusted quotes.

Free tier is rate-limited — keep calls sparse. Historical bulk data
should come from yfinance; AV is for fresher quote snapshots.
"""

from __future__ import annotations

import logging
import time
from datetime import datetime

import requests
from src.config import get_settings
from src.db import session_scope
from src.db.models import StockQuote
from src.db.upsert import mysql_upsert

logger = logging.getLogger(__name__)

BASE_URL = "https://www.alphavantage.co/query"


def _has_key() -> bool:
    return bool(get_settings()["alpha_vantage_api_key"])


def fetch_global_quote(ticker: str) -> dict | None:
    settings = get_settings()
    key = settings["alpha_vantage_api_key"]
    if not key or key.startswith("your_"):
        logger.warning("ALPHA_VANTAGE_API_KEY not set — skipping %s", ticker)
        return None

    params = {
        "function": "GLOBAL_QUOTE",
        "symbol": ticker,
        "apikey": key,
    }
    resp = requests.get(BASE_URL, params=params, timeout=30)
    resp.raise_for_status()
    data = resp.json()
    quote = data.get("Global Quote") or data.get("globalQuote")
    if not quote or not quote.get("01. symbol"):
        # Often rate-limit or empty response
        logger.warning("Alpha Vantage empty/rate-limited for %s: %s", ticker, data)
        return None
    return quote


def upsert_quote(quote: dict) -> None:
    ticker = quote["01. symbol"].upper()
    trading_day = None
    raw_day = quote.get("07. latest trading day")
    if raw_day:
        trading_day = datetime.strptime(raw_day, "%Y-%m-%d").date()

    volume_raw = quote.get("06. volume") or "0"
    record = {
        "ticker": ticker,
        "price": float(quote.get("05. price") or 0),
        "change": float(quote.get("09. change") or 0),
        "change_pct": float(str(quote.get("10. change percent", "0%")).replace("%", "")),
        "volume": int(float(volume_raw)),
        "latest_trading_day": trading_day,
        "source": "alpha_vantage",
    }

    with session_scope() as session:
        mysql_upsert(
            session,
            StockQuote,
            [record],
            update_cols=(
                "price",
                "change",
                "change_pct",
                "volume",
                "latest_trading_day",
                "source",
            ),
        )


def ingest_quotes(tickers: list[str], pause_seconds: float = 12.0) -> int:
    """Fetch quotes for tickers. pause_seconds respects free-tier limits."""
    if not _has_key():
        logger.info("Skipping Alpha Vantage (no API key)")
        return 0

    ok = 0
    for i, ticker in enumerate(tickers):
        try:
            quote = fetch_global_quote(ticker)
            if quote:
                upsert_quote(quote)
                ok += 1
                logger.info("Alpha Vantage quote stored for %s", ticker)
        except Exception:
            logger.exception("Alpha Vantage failed for %s", ticker)
        if i < len(tickers) - 1:
            time.sleep(pause_seconds)
    return ok
