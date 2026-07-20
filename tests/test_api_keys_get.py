"""Live GET checks for Alpha Vantage, FRED, and NewsAPI using .env keys."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
import requests

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv

load_dotenv(ROOT / ".env")


def _key(name: str) -> str:
    return (os.getenv(name) or "").strip()


def _is_configured(name: str) -> bool:
    value = _key(name)
    if not value:
        return False
    lower = value.lower()
    return not (
        lower.startswith("your_")
        or "key_here" in lower
        or lower in {"changeme", "placeholder"}
    )


@pytest.fixture(scope="module")
def session() -> requests.Session:
    s = requests.Session()
    s.headers.update({"User-Agent": "market-pulse-tests/1.0"})
    return s


@pytest.mark.integration
def test_alpha_vantage_global_quote_get(session: requests.Session) -> None:
    if not _is_configured("ALPHA_VANTAGE_API_KEY"):
        pytest.skip("ALPHA_VANTAGE_API_KEY not configured")

    resp = session.get(
        "https://www.alphavantage.co/query",
        params={
            "function": "GLOBAL_QUOTE",
            "symbol": "IBM",
            "apikey": _key("ALPHA_VANTAGE_API_KEY"),
        },
        timeout=30,
    )
    assert resp.status_code == 200, resp.text[:300]
    data = resp.json()
    assert isinstance(data, dict)
    # Valid response has Global Quote; rate-limit note is also a JSON dict
    assert "Global Quote" in data or "Note" in data or "Information" in data
    if "Global Quote" in data:
        quote = data["Global Quote"]
        assert quote.get("01. symbol") or quote.get("05. price")


@pytest.mark.integration
def test_fred_series_observations_get(session: requests.Session) -> None:
    if not _is_configured("FRED_API_KEY"):
        pytest.skip("FRED_API_KEY not configured")

    resp = session.get(
        "https://api.stlouisfed.org/fred/series/observations",
        params={
            "series_id": "FEDFUNDS",
            "api_key": _key("FRED_API_KEY"),
            "file_type": "json",
            "limit": 3,
            "sort_order": "desc",
        },
        timeout=30,
    )
    assert resp.status_code == 200, resp.text[:300]
    data = resp.json()
    assert "observations" in data, data
    assert len(data["observations"]) >= 1
    assert "value" in data["observations"][0]


@pytest.mark.integration
def test_newsapi_everything_get(session: requests.Session) -> None:
    if not _is_configured("NEWS_API_KEY"):
        pytest.skip("NEWS_API_KEY not configured")

    resp = session.get(
        "https://newsapi.org/v2/everything",
        params={
            "q": "Apple stock",
            "language": "en",
            "pageSize": 3,
            "sortBy": "publishedAt",
            "apiKey": _key("NEWS_API_KEY"),
        },
        timeout=30,
    )
    assert resp.status_code == 200, resp.text[:300]
    data = resp.json()
    assert data.get("status") == "ok", data
    assert isinstance(data.get("articles"), list)
    assert len(data["articles"]) >= 1
