"""Pull OHLCV history from Yahoo Finance via yfinance (no API key)."""

from __future__ import annotations

import logging
from datetime import date

import pandas as pd
import yfinance as yf
from src.db import session_scope
from src.db.models import StockPrice
from src.db.upsert import mysql_upsert

logger = logging.getLogger(__name__)


def fetch_history(ticker: str, period: str = "2y") -> pd.DataFrame:
    """Download daily OHLCV for a ticker."""
    t = yf.Ticker(ticker)
    df = t.history(period=period, auto_adjust=False)
    if df.empty:
        logger.warning("No yfinance history for %s", ticker)
        return df
    df = df.reset_index()
    df["ticker"] = ticker.upper()
    # Normalize column names across yfinance versions
    rename = {
        "Date": "trade_date",
        "Open": "open",
        "High": "high",
        "Low": "low",
        "Close": "close",
        "Adj Close": "adj_close",
        "Volume": "volume",
    }
    df = df.rename(columns=rename)
    if "adj_close" not in df.columns and "close" in df.columns:
        df["adj_close"] = df["close"]
    # Strip timezone for Date column if present
    if pd.api.types.is_datetime64_any_dtype(df["trade_date"]):
        df["trade_date"] = pd.to_datetime(df["trade_date"]).dt.tz_localize(None).dt.date
    return df[["ticker", "trade_date", "open", "high", "low", "close", "adj_close", "volume"]]


def upsert_prices(df: pd.DataFrame) -> int:
    """Insert or update stock_prices rows. Returns rows touched."""
    if df is None or df.empty:
        return 0
    records = df.to_dict(orient="records")
    # Ensure Python date objects
    for r in records:
        td = r["trade_date"]
        if isinstance(td, pd.Timestamp):
            r["trade_date"] = td.date()
        elif isinstance(td, date):
            pass
        else:
            r["trade_date"] = pd.to_datetime(td).date()
        r["source"] = "yfinance"
        for col in ("open", "high", "low", "close", "adj_close"):
            if r.get(col) is not None and pd.isna(r[col]):
                r[col] = None
        if r.get("volume") is not None and pd.isna(r["volume"]):
            r["volume"] = None
        elif r.get("volume") is not None:
            r["volume"] = int(r["volume"])

    with session_scope() as session:
        mysql_upsert(
            session,
            StockPrice,
            records,
            update_cols=("open", "high", "low", "close", "adj_close", "volume", "source"),
        )
    return len(records)


def ingest_watchlist(tickers: list[str], period: str = "2y") -> dict[str, int]:
    """Fetch + store history for each ticker. Returns {ticker: rows}."""
    results: dict[str, int] = {}
    for ticker in tickers:
        try:
            df = fetch_history(ticker, period=period)
            n = upsert_prices(df)
            results[ticker] = n
            logger.info("yfinance: stored %s rows for %s", n, ticker)
        except Exception:
            logger.exception("yfinance failed for %s", ticker)
            results[ticker] = 0
    return results
