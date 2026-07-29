"""One-shot and always-on scheduled data pipeline."""

from __future__ import annotations

import logging
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import schedule

from src.collectors.alpha_vantage_collector import ingest_quotes
from src.collectors.fred_collector import ingest_all_fred
from src.collectors.news_collector import ingest_news
from src.collectors.yfinance_collector import ingest_watchlist
from src.config import get_settings
from src.db import init_db
from src.sentiment.daily import rebuild_daily_sentiment

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("pipeline")

_busy = {"prices": False, "news": False, "fred": False}


def run_pipeline(
    *,
    include_alpha_vantage: bool = True,
    include_fred: bool = True,
    include_news: bool = True,
    yfinance_period: str = "2y",
    news_limit: int | None = None,
) -> None:
    """Pull sources, upsert DB, rebuild daily sentiment."""
    settings = get_settings()
    tickers = settings["watchlist"]
    logger.info("Starting pipeline for %s tickers (period=%s)", len(tickers), yfinance_period)

    init_db()

    logger.info("--- yfinance (prices) ---")
    prices = ingest_watchlist(tickers, period=yfinance_period)
    ok = sum(1 for v in prices.values() if v > 0)
    logger.info("yfinance stored data for %s/%s tickers", ok, len(tickers))

    if include_alpha_vantage:
        logger.info("--- Alpha Vantage (quotes) ---")
        av_tickers = tickers[:5]
        n = ingest_quotes(av_tickers)
        logger.info("Alpha Vantage quotes updated: %s", n)

    if include_fred:
        logger.info("--- FRED (macro) ---")
        fred = ingest_all_fred()
        logger.info("FRED results: %s", fred)

    if include_news:
        logger.info("--- NewsAPI + sentiment ---")
        news_tickers = tickers if news_limit is None else tickers[:news_limit]
        news = ingest_news(news_tickers)
        logger.info("News results: %s", news)
        n_sent = rebuild_daily_sentiment()
        logger.info("Daily sentiment rows: %s", n_sent)

    logger.info("Pipeline complete.")


def refresh_prices() -> None:
    """Fast recurring price refresh (short lookback)."""
    if _busy["prices"]:
        logger.warning("Price refresh still running — skipping this tick")
        return
    _busy["prices"] = True
    try:
        run_pipeline(
            include_alpha_vantage=False,
            include_fred=False,
            include_news=False,
            yfinance_period="5d",
        )
    except Exception:
        logger.exception("Price refresh failed")
    finally:
        _busy["prices"] = False


def refresh_news() -> None:
    """Recurring news + sentiment (subset of watchlist per cycle)."""
    if _busy["news"]:
        logger.warning("News refresh still running — skipping this tick")
        return
    _busy["news"] = True
    try:
        settings = get_settings()
        tickers = settings["watchlist"]
        # Rotate window by minute-of-day so all names get coverage over time
        start = (int(time.time()) // 60) % max(1, len(tickers))
        window = tickers[start : start + 15] or tickers[:15]
        init_db()
        logger.info("--- news refresh for %s ---", window)
        ingest_news(window)
        rebuild_daily_sentiment()
    except Exception:
        logger.exception("News refresh failed")
    finally:
        _busy["news"] = False


def refresh_fred() -> None:
    if _busy["fred"]:
        logger.warning("FRED refresh still running — skipping this tick")
        return
    _busy["fred"] = True
    try:
        init_db()
        logger.info("--- FRED refresh ---")
        fred = ingest_all_fred()
        logger.info("FRED results: %s", fred)
    except Exception:
        logger.exception("FRED refresh failed")
    finally:
        _busy["fred"] = False


def run_live_scheduler() -> None:
    """
    Always-on schedules:
      - prices every PRICE_REFRESH_MINUTES (default 2)
      - news every NEWS_REFRESH_MINUTES (default 30)
      - FRED every FRED_REFRESH_HOURS (default 6)
    """
    settings = get_settings()
    price_mins = settings["price_refresh_minutes"]
    news_mins = settings["news_refresh_minutes"]
    fred_hours = settings["fred_refresh_hours"]

    init_db()
    logger.info(
        "Live scheduler: prices every %sm, news every %sm, FRED every %sh",
        price_mins,
        news_mins,
        fred_hours,
    )

    # Immediate kickoff
    refresh_prices()
    refresh_news()
    refresh_fred()

    schedule.every(price_mins).minutes.do(refresh_prices)
    schedule.every(news_mins).minutes.do(refresh_news)
    schedule.every(fred_hours).hours.do(refresh_fred)

    while True:
        schedule.run_pending()
        time.sleep(1)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Market Pulse data pipeline")
    parser.add_argument(
        "--schedule",
        action="store_true",
        help="Legacy: full pipeline on SCHEDULE_MINUTES",
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Always-on: frequent prices + staggered news/FRED",
    )
    parser.add_argument("--skip-av", action="store_true", help="Skip Alpha Vantage")
    parser.add_argument("--skip-fred", action="store_true", help="Skip FRED")
    parser.add_argument("--skip-news", action="store_true", help="Skip NewsAPI")
    parser.add_argument("--period", default="2y", help="yfinance history period")
    args = parser.parse_args()

    kwargs = dict(
        include_alpha_vantage=not args.skip_av,
        include_fred=not args.skip_fred,
        include_news=not args.skip_news,
        yfinance_period=args.period,
    )
    if args.live:
        run_live_scheduler()
    elif args.schedule:
        def job():
            run_pipeline(**kwargs)

        settings = get_settings()
        init_db()
        job()
        schedule.every(settings["schedule_minutes"]).minutes.do(job)
        logger.info("Scheduler running every %s min — Ctrl+C to stop", settings["schedule_minutes"])
        while True:
            schedule.run_pending()
            time.sleep(1)
    else:
        run_pipeline(**kwargs)
