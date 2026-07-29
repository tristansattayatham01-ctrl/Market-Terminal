import { useMemo, useState } from "react";
import { useApi } from "@/hooks/useApi";
import type { NewsItem } from "@/lib/api";
import { Skeleton } from "@/components/ui/format";

const PRESETS = ["Last 24 hours", "Last 7 days", "Last 30 days", "Bullish only", "Bearish only", "All"];
const SENTIMENTS = ["All sentiments", "positive", "negative", "neutral"];

function Column({
  title,
  items,
  loading,
}: {
  title: string;
  items: NewsItem[];
  loading: boolean;
}) {
  return (
    <div className="panel flex flex-col min-h-[480px] overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-medium">{title}</h3>
        <span className="text-[11px] text-muted-foreground">{items.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-border">
        {loading &&
          Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 m-3" />)}
        {!loading && items.length === 0 && (
          <div className="p-6 text-sm text-muted-foreground">No items for this view yet.</div>
        )}
        {items.map((n, i) => (
          <a
            key={i}
            href={n.url || "#"}
            target="_blank"
            rel="noreferrer"
            className="block px-4 py-3 hover:bg-white/[0.03]"
          >
            <div className="text-sm leading-snug">{n.title}</div>
            <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
              {n.ticker && <span className="text-accent font-medium">{n.ticker}</span>}
              <span>{n.source || "Wire"}</span>
              {n.sentiment && (
                <span
                  className={
                    n.sentiment === "positive"
                      ? "text-gain"
                      : n.sentiment === "negative"
                        ? "text-loss"
                        : ""
                  }
                >
                  {n.sentiment}
                </span>
              )}
              {n.publishedAt && <span>{new Date(n.publishedAt).toLocaleString()}</span>}
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

export function NewsPage({
  search,
  mode = "news",
}: {
  search: string;
  mode?: "news" | "press" | "sec";
}) {
  const { data, loading, error, refetch } = useApi<NewsItem[]>("/news?limit=80");
  const [preset, setPreset] = useState(PRESETS[1]);
  const [sentiment, setSentiment] = useState(SENTIMENTS[0]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let items = data ?? [];
    if (q) {
      items = items.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.ticker || "").toLowerCase().includes(q) ||
          (n.source || "").toLowerCase().includes(q),
      );
    }
    if (sentiment !== "All sentiments") {
      items = items.filter((n) => (n.sentiment || "").toLowerCase() === sentiment);
    }
    if (preset === "Bullish only") items = items.filter((n) => n.sentiment === "positive");
    if (preset === "Bearish only") items = items.filter((n) => n.sentiment === "negative");
    // date presets approximate using publishedAt when present
    const now = Date.now();
    const day = 86400000;
    if (preset === "Last 24 hours") {
      items = items.filter((n) => n.publishedAt && now - new Date(n.publishedAt).getTime() <= day);
    } else if (preset === "Last 7 days") {
      items = items.filter((n) => n.publishedAt && now - new Date(n.publishedAt).getTime() <= 7 * day);
    } else if (preset === "Last 30 days") {
      items = items.filter((n) => n.publishedAt && now - new Date(n.publishedAt).getTime() <= 30 * day);
    }
    return items;
  }, [data, search, sentiment, preset]);

  const press = filtered.filter(
    (n) =>
      /globe|businesswire|accesswire|pr newswire|press/i.test(n.source || "") ||
      /announce|reports|earning/i.test(n.title),
  );
  const market = filtered.filter((n) => !press.includes(n));
  const sec = filtered.filter((n) => /8-k|10-k|10-q|sec|filing|form 4/i.test(n.title));

  const title =
    mode === "press" ? "Press Releases" : mode === "sec" ? "SEC Filings" : "Live Financial News";

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xs text-muted-foreground mb-1">
          Home <span className="mx-1">›</span> {title}
        </div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Bloomberg-style monitor with presets, sentiment filters, and three-stream triage.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground mr-1">Presets</span>
        {PRESETS.map((p) => (
          <button
            key={p}
            onClick={() => setPreset(p)}
            className={`px-2.5 py-1 rounded-md text-xs border ${
              preset === p
                ? "border-accent/50 bg-accent/10 text-accent"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {p}
          </button>
        ))}
        <select
          value={sentiment}
          onChange={(e) => setSentiment(e.target.value)}
          className="h-8 rounded-md bg-muted/30 border border-border px-2 text-xs"
          aria-label="Sentiment filter"
        >
          {SENTIMENTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          className="text-xs text-muted-foreground hover:text-foreground ml-auto"
          onClick={() => {
            setPreset(PRESETS[1]);
            setSentiment(SENTIMENTS[0]);
          }}
        >
          Clear
        </button>
      </div>

      {error && (
        <div className="text-sm text-loss">
          {error}{" "}
          <button className="underline text-accent" onClick={refetch}>
            Retry
          </button>
        </div>
      )}

      {mode === "news" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <Column title="Press Releases" items={press} loading={loading} />
          <Column title="Market News" items={market} loading={loading} />
          <Column title="SEC Filings" items={sec} loading={loading} />
        </div>
      ) : mode === "press" ? (
        <Column title="Press Releases" items={press.length ? press : filtered} loading={loading} />
      ) : (
        <Column title="SEC Filings" items={sec.length ? sec : filtered} loading={loading} />
      )}
    </div>
  );
}
