"""SQL-backed analytics: % change, top movers, volume leaders (MySQL)."""

from __future__ import annotations

import pandas as pd
from sqlalchemy import text

from src.db import get_engine

PERIODS = {
    "1D": 1,
    "1W": 5,
    "1M": 21,
    "3M": 63,
    "1Y": 252,
    "2Y": 504,
}


def price_history(ticker: str, period: str = "1Y") -> pd.DataFrame:
    """Return OHLCV dataframe for charting."""
    engine = get_engine()
    days = PERIODS.get(period.upper(), 252)
    sql = text(
        """
        SELECT trade_date, open, high, low, close, adj_close, volume
        FROM stock_prices
        WHERE ticker = :ticker
        ORDER BY trade_date DESC
        LIMIT :lim
        """
    )
    df = pd.read_sql(sql, engine, params={"ticker": ticker.upper(), "lim": days + 5})
    if df.empty:
        return df
    return df.sort_values("trade_date").reset_index(drop=True)


def period_returns(as_of: str | None = None) -> pd.DataFrame:
    """% change for each ticker across lookback windows."""
    engine = get_engine()
    _ = as_of
    sql = text(
        """
        WITH ranked AS (
            SELECT
                p.ticker,
                p.trade_date,
                p.close,
                p.volume,
                ROW_NUMBER() OVER (PARTITION BY p.ticker ORDER BY p.trade_date DESC) AS rn
            FROM stock_prices p
            WHERE p.close IS NOT NULL
        ),
        latest AS (
            SELECT
                ticker,
                trade_date AS latest_date,
                close AS latest_close,
                volume AS latest_volume
            FROM ranked
            WHERE rn = 1
        ),
        lookbacks AS (
            SELECT 1 AS n_days UNION ALL
            SELECT 5 UNION ALL
            SELECT 21 UNION ALL
            SELECT 63 UNION ALL
            SELECT 252
        ),
        joined AS (
            SELECT
                l.ticker,
                l.latest_date,
                l.latest_close,
                l.latest_volume,
                lb.n_days,
                CASE
                    WHEN r.close IS NOT NULL AND r.close <> 0
                    THEN ((l.latest_close - r.close) / r.close) * 100.0
                END AS pct_change
            FROM latest l
            CROSS JOIN lookbacks lb
            LEFT JOIN ranked r
              ON r.ticker = l.ticker
             AND r.rn = lb.n_days + 1
        )
        SELECT
            ticker,
            latest_date,
            latest_close,
            latest_volume,
            MAX(CASE WHEN n_days = 1 THEN pct_change END)   AS pct_1d,
            MAX(CASE WHEN n_days = 5 THEN pct_change END)   AS pct_1w,
            MAX(CASE WHEN n_days = 21 THEN pct_change END)  AS pct_1m,
            MAX(CASE WHEN n_days = 63 THEN pct_change END)  AS pct_3m,
            MAX(CASE WHEN n_days = 252 THEN pct_change END) AS pct_1y
        FROM joined
        GROUP BY ticker, latest_date, latest_close, latest_volume
        ORDER BY ticker
        """
    )
    return pd.read_sql(sql, engine)


def top_movers(period: str = "1D", n: int = 10) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (top_gainers, top_losers) for a period key."""
    col_map = {
        "1D": "pct_1d",
        "1W": "pct_1w",
        "1M": "pct_1m",
        "3M": "pct_3m",
        "1Y": "pct_1y",
    }
    col = col_map.get(period.upper(), "pct_1d")
    df = period_returns()
    if df.empty or col not in df.columns:
        empty = pd.DataFrame()
        return empty, empty
    valid = df.dropna(subset=[col]).copy()
    gainers = valid.nlargest(n, col)[["ticker", "latest_close", "latest_volume", col]].rename(
        columns={col: "pct_change"}
    )
    losers = valid.nsmallest(n, col)[["ticker", "latest_close", "latest_volume", col]].rename(
        columns={col: "pct_change"}
    )
    return gainers.reset_index(drop=True), losers.reset_index(drop=True)


def volume_leaders(n: int = 10) -> pd.DataFrame:
    """Most traded by latest daily volume among stored tickers."""
    engine = get_engine()
    sql = text(
        """
        WITH ranked AS (
            SELECT
                ticker,
                trade_date,
                close,
                volume,
                ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY trade_date DESC) AS rn
            FROM stock_prices
            WHERE volume IS NOT NULL
        )
        SELECT ticker, trade_date, close, volume
        FROM ranked
        WHERE rn = 1
        ORDER BY volume DESC
        LIMIT :lim
        """
    )
    return pd.read_sql(sql, engine, params={"lim": n})


def fred_series(series_id: str) -> pd.DataFrame:
    engine = get_engine()
    sql = text(
        """
        SELECT obs_date, value, series_name
        FROM economic_indicators
        WHERE series_id = :sid
        ORDER BY obs_date
        """
    )
    return pd.read_sql(sql, engine, params={"sid": series_id})


def recent_news(ticker: str | None = None, limit: int = 50) -> pd.DataFrame:
    engine = get_engine()
    if ticker:
        sql = text(
            """
            SELECT ticker, title, description, source_name, url,
                   published_at, sentiment_score, sentiment_label
            FROM news_articles
            WHERE ticker = :ticker
            ORDER BY (published_at IS NULL), published_at DESC
            LIMIT :lim
            """
        )
        return pd.read_sql(sql, engine, params={"ticker": ticker.upper(), "lim": limit})
    sql = text(
        """
        SELECT ticker, title, description, source_name, url,
               published_at, sentiment_score, sentiment_label
        FROM news_articles
        ORDER BY (published_at IS NULL), published_at DESC
        LIMIT :lim
        """
    )
    return pd.read_sql(sql, engine, params={"lim": limit})
