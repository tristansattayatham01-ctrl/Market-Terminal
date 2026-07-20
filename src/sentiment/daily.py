"""Aggregate daily sentiment and simple return-lag insights (MySQL)."""

from __future__ import annotations

import logging
from datetime import date

import pandas as pd
from sqlalchemy import text

from src.db import get_engine, session_scope
from src.db.models import DailySentiment
from src.db.upsert import mysql_upsert

logger = logging.getLogger(__name__)


def rebuild_daily_sentiment() -> int:
    """Roll up news_articles into daily_sentiment per ticker/day."""
    engine = get_engine()
    sql = """
        SELECT
            ticker,
            DATE(published_at) AS sentiment_date,
            AVG(sentiment_score) AS avg_score,
            COUNT(*) AS article_count,
            SUM(CASE WHEN sentiment_label = 'positive' THEN 1 ELSE 0 END) AS pos_count,
            SUM(CASE WHEN sentiment_label = 'neutral' THEN 1 ELSE 0 END) AS neu_count,
            SUM(CASE WHEN sentiment_label = 'negative' THEN 1 ELSE 0 END) AS neg_count
        FROM news_articles
        WHERE published_at IS NOT NULL
          AND sentiment_score IS NOT NULL
        GROUP BY ticker, DATE(published_at)
    """
    df = pd.read_sql(sql, engine)
    if df.empty:
        return 0

    records = df.to_dict(orient="records")
    for r in records:
        if isinstance(r["sentiment_date"], str):
            r["sentiment_date"] = date.fromisoformat(r["sentiment_date"])
        elif hasattr(r["sentiment_date"], "date") and not isinstance(r["sentiment_date"], date):
            r["sentiment_date"] = r["sentiment_date"].date()
        r["avg_score"] = float(r["avg_score"])
        r["article_count"] = int(r["article_count"])
        r["pos_count"] = int(r["pos_count"])
        r["neu_count"] = int(r["neu_count"])
        r["neg_count"] = int(r["neg_count"])

    with session_scope() as session:
        mysql_upsert(
            session,
            DailySentiment,
            records,
            update_cols=("avg_score", "article_count", "pos_count", "neu_count", "neg_count"),
        )
    logger.info("Rebuilt daily_sentiment: %s rows", len(records))
    return len(records)


def sentiment_return_insight(ticker: str, threshold: float = -0.3) -> dict | None:
    """
    Insight: when daily sentiment < threshold, average next-day % return.
    """
    engine = get_engine()
    sql = text(
        """
        WITH daily AS (
            SELECT
                p.ticker,
                p.trade_date,
                p.close,
                LEAD(p.close) OVER (PARTITION BY p.ticker ORDER BY p.trade_date) AS next_close
            FROM stock_prices p
            WHERE p.ticker = :ticker
        ),
        joined AS (
            SELECT
                d.trade_date,
                s.avg_score,
                CASE
                    WHEN d.close IS NOT NULL AND d.next_close IS NOT NULL AND d.close <> 0
                    THEN ((d.next_close - d.close) / d.close) * 100.0
                END AS next_day_pct
            FROM daily d
            JOIN daily_sentiment s
              ON s.ticker = d.ticker
             AND s.sentiment_date = d.trade_date
        )
        SELECT
            SUM(CASE WHEN avg_score < :threshold THEN 1 ELSE 0 END) AS n_low,
            AVG(CASE WHEN avg_score < :threshold THEN next_day_pct END) AS avg_next_when_low,
            AVG(next_day_pct) AS avg_next_overall
        FROM joined
        WHERE next_day_pct IS NOT NULL
        """
    )
    with engine.connect() as conn:
        row = conn.execute(sql, {"ticker": ticker.upper(), "threshold": threshold}).mappings().first()
    if not row or not row["n_low"] or int(row["n_low"]) < 3:
        return None
    return {
        "ticker": ticker.upper(),
        "threshold": threshold,
        "n_observations": int(row["n_low"]),
        "avg_next_day_pct_when_low": float(row["avg_next_when_low"])
        if row["avg_next_when_low"] is not None
        else None,
        "avg_next_day_pct_overall": float(row["avg_next_overall"])
        if row["avg_next_overall"] is not None
        else None,
    }
