"""NewsAPI collector for financial headlines."""

from __future__ import annotations

import logging
from datetime import datetime

from newsapi import NewsApiClient

from src.config import get_settings
from src.db import session_scope
from src.db.models import NewsArticle
from src.db.upsert import mysql_upsert
from src.sentiment.analyzer import score_text

logger = logging.getLogger(__name__)

# Company/ETF display names help NewsAPI relevance
TICKER_QUERIES = {
    "AAPL": "Apple OR AAPL stock",
    "MSFT": "Microsoft OR MSFT stock",
    "GOOGL": "Google OR Alphabet OR GOOGL stock",
    "AMZN": "Amazon OR AMZN stock",
    "TSLA": "Tesla OR TSLA stock",
    "NVDA": "Nvidia OR NVDA stock",
    "META": "Meta OR Facebook OR META stock",
    "SPY": "S&P 500 OR SPY ETF",
    "QQQ": "Nasdaq OR QQQ ETF",
    "IWM": "Russell 2000 OR IWM ETF",
    "PAYC": "Paycom OR PAYC stock",
}


def _client() -> NewsApiClient | None:
    key = get_settings()["news_api_key"]
    if not key or key.startswith("your_"):
        logger.warning("NEWS_API_KEY not set — skipping news ingest")
        return None
    return NewsApiClient(api_key=key)


def fetch_headlines(ticker: str, page_size: int = 20) -> list[dict]:
    client = _client()
    if client is None:
        return []
    query = TICKER_QUERIES.get(ticker.upper(), f"{ticker} stock")
    try:
        resp = client.get_everything(
            q=query,
            language="en",
            sort_by="publishedAt",
            page_size=page_size,
        )
    except Exception:
        logger.exception("NewsAPI request failed for %s", ticker)
        return []
    return resp.get("articles") or []


def upsert_articles(ticker: str, articles: list[dict]) -> int:
    if not articles:
        return 0
    records = []
    for art in articles:
        title = art.get("title") or ""
        desc = art.get("description") or ""
        url = art.get("url")
        if not url or not title or title == "[Removed]":
            continue
        body = f"{title}. {desc}".strip()
        score, label = score_text(body)
        published = art.get("publishedAt")
        published_at = None
        if published:
            published_at = datetime.fromisoformat(published.replace("Z", "+00:00"))
            # MySQL DATETIME is timezone-naive; store UTC wall time
            if published_at.tzinfo is not None:
                published_at = published_at.replace(tzinfo=None)
        records.append(
            {
                "ticker": ticker.upper(),
                "title": title,
                "description": desc or None,
                "source_name": (art.get("source") or {}).get("name"),
                "url": url[:768],
                "published_at": published_at,
                "sentiment_score": score,
                "sentiment_label": label,
            }
        )
    if not records:
        return 0

    with session_scope() as session:
        mysql_upsert(
            session,
            NewsArticle,
            records,
            update_cols=(
                "title",
                "description",
                "sentiment_score",
                "sentiment_label",
                "published_at",
            ),
        )
    return len(records)


def ingest_news(tickers: list[str]) -> dict[str, int]:
    results: dict[str, int] = {}
    if _client() is None:
        return results
    for ticker in tickers:
        articles = fetch_headlines(ticker)
        n = upsert_articles(ticker, articles)
        results[ticker] = n
        logger.info("NewsAPI: stored/updated %s articles for %s", n, ticker)
    return results
