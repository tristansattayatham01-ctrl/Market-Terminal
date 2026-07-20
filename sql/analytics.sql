-- Reference SQL for interview-ready analytics (MySQL 8+).
-- These queries power the Python helpers in src/analytics/queries.py.

-- =============================================================================
-- % change by day / week / month / 3M / 1Y
-- =============================================================================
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
ORDER BY pct_1d DESC;

-- =============================================================================
-- Latest volume per ticker (most traded)
-- =============================================================================
WITH ranked AS (
    SELECT
        ticker, trade_date, close, volume,
        ROW_NUMBER() OVER (PARTITION BY ticker ORDER BY trade_date DESC) AS rn
    FROM stock_prices
    WHERE volume IS NOT NULL
)
SELECT ticker, trade_date, close, volume
FROM ranked
WHERE rn = 1
ORDER BY volume DESC;

-- =============================================================================
-- Sentiment → next-day return insight
-- =============================================================================
WITH daily AS (
    SELECT
        p.ticker,
        p.trade_date,
        p.close,
        LEAD(p.close) OVER (PARTITION BY p.ticker ORDER BY p.trade_date) AS next_close
    FROM stock_prices p
),
joined AS (
    SELECT
        d.ticker,
        d.trade_date,
        s.avg_score,
        ((d.next_close - d.close) / d.close) * 100.0 AS next_day_pct
    FROM daily d
    JOIN daily_sentiment s
      ON s.ticker = d.ticker
     AND s.sentiment_date = d.trade_date
    WHERE d.next_close IS NOT NULL AND d.close <> 0
)
SELECT
    ticker,
    SUM(CASE WHEN avg_score < -0.3 THEN 1 ELSE 0 END) AS n_low_sentiment,
    AVG(CASE WHEN avg_score < -0.3 THEN next_day_pct END) AS avg_next_when_sentiment_low,
    AVG(next_day_pct) AS avg_next_overall
FROM joined
GROUP BY ticker
HAVING SUM(CASE WHEN avg_score < -0.3 THEN 1 ELSE 0 END) >= 3
ORDER BY ticker;
