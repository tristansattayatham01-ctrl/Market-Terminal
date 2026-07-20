"""One-shot and scheduled data pipeline."""

from __future__ import annotations

import logging
import sys
import time
from pathlib import Path

# Allow `python -m src.pipeline` from project root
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


def run_pipeline(
    *,
    include_alpha_vantage: bool = True,
    include_fred: bool = True,
    include_news: bool = True,
    yfinance_period: str = "2y",
) -> None:
    """Pull all sources, upsert DB, rebuild daily sentiment."""
    settings = get_settings()
    tickers = settings["watchlist"]
    logger.info("Starting pipeline for %s", tickers)

    init_db()

    logger.info("--- yfinance (prices) ---")
    prices = ingest_watchlist(tickers, period=yfinance_period)
    logger.info("yfinance results: %s", prices)

    if include_alpha_vantage:
        logger.info("--- Alpha Vantage (quotes) ---")
        # Free tier: limit to a few tickers per run by default
        av_tickers = tickers[:5]
        n = ingest_quotes(av_tickers)
        logger.info("Alpha Vantage quotes updated: %s", n)

    if include_fred:
        logger.info("--- FRED (macro) ---")
        fred = ingest_all_fred()
        logger.info("FRED results: %s", fred)

    if include_news:
        logger.info("--- NewsAPI + sentiment ---")
        news = ingest_news(tickers)
        logger.info("News results: %s", news)
        n_sent = rebuild_daily_sentiment()
        logger.info("Daily sentiment rows: %s", n_sent)

    logger.info("Pipeline complete.")


def run_scheduler() -> None:
    settings = get_settings()
    minutes = settings["schedule_minutes"]
    logger.info("Scheduling pipeline every %s minutes", minutes)
    run_pipeline()
    schedule.every(minutes).minutes.do(run_pipeline)
    while True:
        schedule.run_pending()
        time.sleep(1)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Market Pulse data pipeline")
    parser.add_argument(
        "--schedule",
        action="store_true",
        help="Run once, then repeat on SCHEDULE_MINUTES interval",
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
    if args.schedule:
        # Bind kwargs into scheduled job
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
