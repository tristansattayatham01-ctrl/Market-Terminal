"""FRED (Federal Reserve Economic Data) collector."""

from __future__ import annotations

import logging

import pandas as pd
from fredapi import Fred
from src.config import FRED_SERIES, get_settings
from src.db import session_scope
from src.db.models import EconomicIndicator
from src.db.upsert import mysql_upsert

logger = logging.getLogger(__name__)


def _client() -> Fred | None:
    key = get_settings()["fred_api_key"]
    if not key or key.startswith("your_"):
        logger.warning("FRED_API_KEY not set — skipping FRED ingest")
        return None
    return Fred(api_key=key)


def fetch_series(series_id: str, start: str = "2015-01-01") -> pd.Series:
    client = _client()
    if client is None:
        return pd.Series(dtype=float)
    return client.get_series(series_id, observation_start=start)


def upsert_series(series_id: str, series_name: str, data: pd.Series) -> int:
    if data is None or data.empty:
        return 0
    records = []
    for idx, value in data.items():
        if pd.isna(value):
            continue
        obs_date = pd.Timestamp(idx).date()
        records.append(
            {
                "series_id": series_id,
                "series_name": series_name,
                "obs_date": obs_date,
                "value": float(value),
            }
        )
    if not records:
        return 0

    with session_scope() as session:
        chunk = 500
        for i in range(0, len(records), chunk):
            batch = records[i : i + chunk]
            mysql_upsert(
                session,
                EconomicIndicator,
                batch,
                update_cols=("value", "series_name"),
            )
    return len(records)


def ingest_all_fred(start: str = "2015-01-01") -> dict[str, int]:
    results: dict[str, int] = {}
    if _client() is None:
        return results
    for series_id, series_name in FRED_SERIES.items():
        try:
            data = fetch_series(series_id, start=start)
            n = upsert_series(series_id, series_name, data)
            results[series_id] = n
            logger.info("FRED: stored %s observations for %s", n, series_id)
        except Exception:
            logger.exception("FRED failed for %s", series_id)
            results[series_id] = 0
    return results
