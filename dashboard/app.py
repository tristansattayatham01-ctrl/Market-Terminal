"""
Market Pulse — Streamlit dashboard

Run from project root:
  streamlit run dashboard/app.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import plotly.express as px
import streamlit as st
from sqlalchemy import text

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.analytics.queries import (
    fred_series,
    period_returns,
    price_history,
    recent_news,
    top_movers,
    volume_leaders,
)
from src.config import FRED_SERIES, get_settings
from src.sentiment.daily import sentiment_return_insight

st.set_page_config(
    page_title="Market Pulse",
    page_icon="📉",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Warm editorial look — charcoal + muted teal (avoid purple/cream AI clichés)
st.markdown(
    """
    <style>
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
    html, body, [class*="css"] { font-family: 'DM Sans', sans-serif; }
    .block-container { padding-top: 1.5rem; }
    h1, h2, h3 { letter-spacing: -0.02em; }
    .sentiment-pos { color: #1a7f4b; font-weight: 600; }
    .sentiment-neg { color: #b42318; font-weight: 600; }
    .sentiment-neu { color: #667085; }
    div[data-testid="stMetricValue"] { font-family: 'IBM Plex Mono', monospace; }
    </style>
    """,
    unsafe_allow_html=True,
)


@st.cache_data(ttl=60)
def _returns():
    return period_returns()


@st.cache_data(ttl=60)
def _history(ticker: str, period: str):
    return price_history(ticker, period)


@st.cache_data(ttl=60)
def _movers(period: str):
    return top_movers(period)


@st.cache_data(ttl=60)
def _volume(n: int = 10):
    return volume_leaders(n)


@st.cache_data(ttl=60)
def _news(ticker: str | None, limit: int = 40):
    return recent_news(ticker, limit)


@st.cache_data(ttl=60)
def _fred(series_id: str):
    return fred_series(series_id)


def _fmt_pct(x):
    if pd.isna(x):
        return "—"
    return f"{x:+.2f}%"


def main():
    settings = get_settings()
    watchlist = settings["watchlist"]

    st.title("Market Pulse")
    st.caption("Prices · volume · news sentiment · macro — pipeline-backed dashboard")

    try:
        from src.db import get_engine

        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        st.error(
            "Cannot connect to MySQL. Start the database first:\n\n"
            "`docker compose up -d`\n\n"
            "Then wait ~20 seconds and refresh this page."
        )
        st.stop()

    tab_prices, tab_movers, tab_volume, tab_news, tab_macro = st.tabs(
        ["Prices", "Top Movers", "Volume", "News & Sentiment", "Macro (FRED)"]
    )

    # ----- Prices -----
    with tab_prices:
        c1, c2, c3 = st.columns([2, 1, 1])
        with c1:
            picked = st.selectbox("Watchlist", watchlist, index=0)
        with c2:
            custom = st.text_input("Or type ticker", value="", placeholder="e.g. PAYC")
        with c3:
            period = st.selectbox("Timeframe", ["1D", "1W", "1M", "3M", "1Y", "2Y"], index=4)

        ticker = (custom or picked).strip().upper()
        if custom.strip():
            st.caption(f"Showing **{ticker}** (typed). Add it to `WATCHLIST` in `.env` to keep it in the dropdown.")

        hist = _history(ticker, period)
        if hist.empty:
            st.warning(
                f"No price data for **{ticker}** yet. Ingest it with:\n\n"
                f"`python -c \"from src.collectors.yfinance_collector import ingest_watchlist; print(ingest_watchlist(['{ticker}']))\"`\n\n"
                "or add it to `.env` `WATCHLIST` and run `python -m src.pipeline --skip-av --skip-fred --skip-news`"
            )
        else:
            fig = px.line(
                hist,
                x="trade_date",
                y="close",
                title=f"{ticker} — close ({period})",
                labels={"trade_date": "Date", "close": "Close"},
            )
            fig.update_layout(
                template="plotly_white",
                margin=dict(l=20, r=20, t=50, b=20),
                height=420,
                hovermode="x unified",
            )
            fig.update_traces(line_color="#0f766e", line_width=2)
            st.plotly_chart(fig, use_container_width=True)

            rets = _returns()
            row = rets[rets["ticker"] == ticker]
            if not row.empty:
                r = row.iloc[0]
                m1, m2, m3, m4, m5 = st.columns(5)
                m1.metric("1D", _fmt_pct(r["pct_1d"]))
                m2.metric("1W", _fmt_pct(r["pct_1w"]))
                m3.metric("1M", _fmt_pct(r["pct_1m"]))
                m4.metric("3M", _fmt_pct(r["pct_3m"]))
                m5.metric("1Y", _fmt_pct(r["pct_1y"]))

    # ----- Top movers -----
    with tab_movers:
        move_period = st.selectbox("Move period", ["1D", "1W", "1M", "3M", "1Y"], index=0, key="move_p")
        gainers, losers = _movers(move_period)
        left, right = st.columns(2)
        with left:
            st.subheader("Top gainers")
            if gainers.empty:
                st.info("No data yet.")
            else:
                show = gainers.copy()
                show["pct_change"] = show["pct_change"].map(_fmt_pct)
                show["latest_volume"] = show["latest_volume"].apply(
                    lambda v: f"{int(v):,}" if pd.notna(v) else "—"
                )
                st.dataframe(show, use_container_width=True, hide_index=True)
        with right:
            st.subheader("Top losers")
            if losers.empty:
                st.info("No data yet.")
            else:
                show = losers.copy()
                show["pct_change"] = show["pct_change"].map(_fmt_pct)
                show["latest_volume"] = show["latest_volume"].apply(
                    lambda v: f"{int(v):,}" if pd.notna(v) else "—"
                )
                st.dataframe(show, use_container_width=True, hide_index=True)

        all_rets = _returns()
        if not all_rets.empty:
            st.subheader("Watchlist returns")
            display = all_rets.copy()
            for col in ["pct_1d", "pct_1w", "pct_1m", "pct_3m", "pct_1y"]:
                display[col] = display[col].map(_fmt_pct)
            st.dataframe(display, use_container_width=True, hide_index=True)

    # ----- Volume -----
    with tab_volume:
        st.subheader("Most traded (latest session volume)")
        vol = _volume(10)
        if vol.empty:
            st.info("No volume data yet.")
        else:
            fig = px.bar(
                vol,
                x="ticker",
                y="volume",
                title="Top volume leaders",
                labels={"volume": "Shares", "ticker": "Ticker"},
                text="volume",
            )
            fig.update_traces(marker_color="#134e4a", texttemplate="%{text:.2s}", textposition="outside")
            fig.update_layout(template="plotly_white", height=400, margin=dict(l=20, r=20, t=50, b=20))
            st.plotly_chart(fig, use_container_width=True)
            st.dataframe(vol, use_container_width=True, hide_index=True)
            st.caption(
                "Volume approximates how actively a name is trading (bought + sold). "
                "True buy/sell side requires order-book or flow data not on free tiers."
            )

    # ----- News & sentiment -----
    with tab_news:
        try:
            news_ticker = st.selectbox("Filter ticker", ["All"] + watchlist, index=0)
            filt = None if news_ticker == "All" else news_ticker
            news = _news(filt)
            if news.empty:
                st.warning(
                    "No headlines in the database yet. Run:\n\n"
                    "`python -m src.pipeline --skip-av`"
                )
            else:
                st.caption(f"{len(news)} headlines loaded")
                for _, art in news.iterrows():
                    label = art.get("sentiment_label") or "neutral"
                    score = art.get("sentiment_score")
                    css = {"positive": "sentiment-pos", "negative": "sentiment-neg"}.get(
                        label, "sentiment-neu"
                    )
                    score_txt = f"{score:+.2f}" if pd.notna(score) else "—"
                    title = art["title"]
                    url = art.get("url") or "#"
                    src = art.get("source_name") or "Unknown"
                    tick = art.get("ticker") or ""
                    st.markdown(
                        f"<span class='{css}'>[{label} {score_txt}]</span> "
                        f"**{tick}** — [{title}]({url})  \n"
                        f"<small>{src}</small>",
                        unsafe_allow_html=True,
                    )
                    st.divider()

            st.subheader("Sentiment → next-day return")
            insight_ticker = st.selectbox("Insight ticker", watchlist, key="insight_t")
            insight = sentiment_return_insight(insight_ticker, threshold=-0.3)
            if insight and insight.get("avg_next_day_pct_when_low") is not None:
                st.success(
                    f"When **{insight['ticker']}** daily sentiment dropped below "
                    f"**{insight['threshold']}**, next-day return averaged "
                    f"**{insight['avg_next_day_pct_when_low']:+.2f}%** "
                    f"(n={insight['n_observations']}; overall avg "
                    f"{insight['avg_next_day_pct_overall']:+.2f}%)."
                )
            else:
                st.info(
                    "Need more overlapping sentiment + price history for a reliable insight "
                    "(runs accumulate data over time)."
                )
        except Exception as exc:
            st.error(f"News tab error: {exc}")

    # ----- Macro -----
    with tab_macro:
        try:
            st.subheader("Economic indicators (FRED)")
            series_id = st.selectbox(
                "Series",
                list(FRED_SERIES.keys()),
                format_func=lambda s: f"{s} — {FRED_SERIES[s]}",
            )
            data = _fred(series_id)
            if data.empty:
                st.warning(
                    "No FRED data in the database yet. Run:\n\n"
                    "`python -m src.pipeline --skip-av --skip-news`"
                )
            else:
                plot_df = data.dropna(subset=["value"]).copy()
                name = (
                    plot_df["series_name"].iloc[-1]
                    if "series_name" in plot_df.columns and not plot_df.empty
                    else series_id
                )
                fig = px.line(
                    plot_df,
                    x="obs_date",
                    y="value",
                    title=name,
                    labels={"obs_date": "Date", "value": "Value"},
                )
                fig.update_traces(line_color="#1e3a5f", line_width=2)
                fig.update_layout(
                    template="plotly_white",
                    height=420,
                    margin=dict(l=20, r=20, t=50, b=20),
                )
                st.plotly_chart(fig, use_container_width=True)
                latest = plot_df.iloc[-1]
                st.metric(
                    "Latest reading",
                    f"{float(latest['value']):.2f}",
                    help=str(latest["obs_date"]),
                )
        except Exception as exc:
            st.error(f"Macro tab error: {exc}")

    with st.sidebar:
        st.header("Controls")
        st.write("Watchlist")
        st.code(", ".join(watchlist), language=None)
        if st.button("Refresh caches"):
            st.cache_data.clear()
            st.rerun()
        st.markdown("---")
        st.markdown(
            "**Setup**\n\n"
            "1. Copy `.env.example` → `.env`\n"
            "2. Start MySQL: `docker compose up -d`\n"
            "3. `pip install -r requirements.txt`\n"
            "4. `python -m src.pipeline`\n"
            "5. `streamlit run dashboard/app.py`"
        )


if __name__ == "__main__":
    main()
