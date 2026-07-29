"""
Market Pulse JSON API for the Lovable / React frontend.

Run:
  uvicorn api.main:app --reload --port 8000

Endpoints expected by Market Terminal UI:
  GET /prices
  GET /movers
  GET /volume
  GET /news
  GET /macro
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from src.analytics.queries import (
    fred_series,
    period_returns,
    price_history,
    recent_news,
    top_movers,
    volume_leaders,
)
from src.config import FRED_SERIES, get_settings
from src.db import init_db

app = FastAPI(title="Market Pulse API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    try:
        init_db()
    except Exception as exc:  # noqa: BLE001 — allow API to boot without MySQL
        import logging

        logging.getLogger("api").warning("DB init deferred (MySQL unavailable): %s", exc)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/status")
def status():
    """Freshness metadata for the live UI indicator."""
    from datetime import datetime, timezone

    from sqlalchemy import text

    from src.db import get_engine

    out = {
        "status": "ok",
        "serverTime": datetime.now(timezone.utc).isoformat(),
        "pollSeconds": get_settings()["ui_poll_seconds"],
        "priceRefreshMinutes": get_settings()["price_refresh_minutes"],
        "newsRefreshMinutes": get_settings()["news_refresh_minutes"],
        "prices": {"latestTradeDate": None, "lastIngestAt": None, "rows": 0},
        "news": {"latestPublishedAt": None, "lastIngestAt": None, "rows": 0},
        "macro": {"latestObsDate": None, "lastIngestAt": None, "rows": 0},
    }
    try:
        engine = get_engine()
        with engine.connect() as conn:
            p = conn.execute(
                text(
                    "SELECT MAX(trade_date), MAX(ingested_at), COUNT(*) FROM stock_prices"
                )
            ).one()
            n = conn.execute(
                text(
                    "SELECT MAX(published_at), MAX(ingested_at), COUNT(*) FROM news_articles"
                )
            ).one()
            m = conn.execute(
                text(
                    "SELECT MAX(obs_date), MAX(ingested_at), COUNT(*) FROM economic_indicators"
                )
            ).one()
        out["prices"] = {
            "latestTradeDate": str(p[0]) if p[0] else None,
            "lastIngestAt": p[1].isoformat() if p[1] is not None else None,
            "rows": int(p[2] or 0),
        }
        out["news"] = {
            "latestPublishedAt": n[0].isoformat() if n[0] is not None else None,
            "lastIngestAt": n[1].isoformat() if n[1] is not None else None,
            "rows": int(n[2] or 0),
        }
        out["macro"] = {
            "latestObsDate": str(m[0]) if m[0] else None,
            "lastIngestAt": m[1].isoformat() if m[1] is not None else None,
            "rows": int(m[2] or 0),
        }
    except Exception as exc:  # noqa: BLE001
        out["status"] = "degraded"
        out["error"] = str(exc)
    return out


@app.get("/prices")
def prices():
    """Latest price + multi-period % change for watchlist tickers."""
    rets = period_returns()
    if rets.empty:
        return []
    watch = set(get_settings()["watchlist"])
    rows = []
    for _, r in rets.iterrows():
        if watch and r["ticker"] not in watch:
            continue

        def pct(col: str):
            val = r.get(col)
            return float(val) if val is not None and val == val else None

        rows.append(
            {
                "symbol": r["ticker"],
                "price": float(r["latest_close"]) if r["latest_close"] is not None else None,
                "changePct": pct("pct_1d"),
                "change": pct("pct_1d"),
                "pct1d": pct("pct_1d"),
                "pct1w": pct("pct_1w"),
                "pct1m": pct("pct_1m"),
                "pct3m": pct("pct_3m"),
                "pct1y": pct("pct_1y"),
                "volume": int(r["latest_volume"]) if r.get("latest_volume") is not None else None,
            }
        )
    return rows


@app.get("/prices/{symbol}")
def price_detail(symbol: str, period: str = Query("1Y")):
    """OHLCV history + return metrics for one ticker (detail view)."""
    ticker = symbol.strip().upper()
    hist = price_history(ticker, period=period)
    rets = period_returns()
    metrics = {
        "pct_1d": None,
        "pct_1w": None,
        "pct_1m": None,
        "pct_3m": None,
        "pct_1y": None,
        "price": None,
    }
    if not rets.empty:
        row = rets[rets["ticker"] == ticker]
        if not row.empty:
            r = row.iloc[0]
            metrics["price"] = float(r["latest_close"]) if r["latest_close"] is not None else None
            for key, col in (
                ("pct_1d", "pct_1d"),
                ("pct_1w", "pct_1w"),
                ("pct_1m", "pct_1m"),
                ("pct_3m", "pct_3m"),
                ("pct_1y", "pct_1y"),
            ):
                val = r.get(col)
                metrics[key] = float(val) if val is not None and val == val else None

    if hist.empty and metrics["price"] is None:
        raise HTTPException(status_code=404, detail=f"No data for {ticker}")

    series = []
    for _, h in hist.iterrows():
        d = h["trade_date"]
        series.append(
            {
                "date": d.isoformat() if hasattr(d, "isoformat") else str(d),
                "close": float(h["close"]) if h["close"] is not None else None,
                "volume": int(h["volume"]) if h.get("volume") is not None else None,
            }
        )

    return {
        "symbol": ticker,
        "period": period.upper(),
        "metrics": {
            "price": metrics["price"],
            "1D": metrics["pct_1d"],
            "1W": metrics["pct_1w"],
            "1M": metrics["pct_1m"],
            "3M": metrics["pct_3m"],
            "1Y": metrics["pct_1y"],
        },
        "history": series,
    }


@app.get("/movers")
def movers(period: str = Query("1D"), n: int = Query(5, ge=1, le=25)):
    gainers_df, losers_df = top_movers(period=period, n=n)

    def _map(df):
        out = []
        if df is None or df.empty:
            return out
        for _, r in df.iterrows():
            pct = r.get("pct_change")
            out.append(
                {
                    "symbol": r["ticker"],
                    "price": float(r["latest_close"]) if r["latest_close"] is not None else None,
                    "changePct": float(pct) if pct == pct and pct is not None else None,
                    "change": float(pct) if pct == pct and pct is not None else None,
                }
            )
        return out

    return {"gainers": _map(gainers_df), "losers": _map(losers_df)}


@app.get("/volume")
def volume(n: int = Query(10, ge=1, le=50)):
    df = volume_leaders(n=n)
    if df.empty:
        return []
    return [
        {
            "symbol": r["ticker"],
            "volume": int(r["volume"]) if r["volume"] is not None else 0,
        }
        for _, r in df.iterrows()
    ]


@app.get("/news")
def news(ticker: str | None = None, limit: int = Query(40, ge=1, le=100)):
    df = recent_news(ticker=ticker, limit=limit)
    if df.empty:
        return []
    rows = []
    for _, r in df.iterrows():
        published = r.get("published_at")
        rows.append(
            {
                "title": r["title"],
                "source": r.get("source_name"),
                "url": r.get("url"),
                "publishedAt": published.isoformat() if hasattr(published, "isoformat") else published,
                "ticker": r.get("ticker"),
                "sentiment": r.get("sentiment_label"),
                "sentimentScore": float(r["sentiment_score"])
                if r.get("sentiment_score") == r.get("sentiment_score")
                and r.get("sentiment_score") is not None
                else None,
            }
        )
    return rows


@app.get("/macro")
def macro():
    """Latest reading for each configured FRED series."""
    out = []
    for series_id, series_name in FRED_SERIES.items():
        df = fred_series(series_id)
        if df.empty:
            continue
        valid = df.dropna(subset=["value"])
        if valid.empty:
            continue
        latest = valid.iloc[-1]
        change = None
        if len(valid) >= 2:
            prev = float(valid.iloc[-2]["value"])
            cur = float(latest["value"])
            if prev != 0:
                change = round(((cur - prev) / abs(prev)) * 100.0, 2)
        out.append(
            {
                "name": series_name,
                "seriesId": series_id,
                "value": round(float(latest["value"]), 2),
                "change": change,
            }
        )
    return out
