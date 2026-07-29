import { useMemo, useState } from "react";
import { useApi } from "@/hooks/useApi";
import type { Price, Movers, VolumeItem, NewsItem, MacroItem } from "@/lib/api";
import { Delta, fmt, compact, Skeleton } from "@/components/ui/format";
import { metaFor } from "@/lib/meta";
import { SymbolDetail } from "@/components/SymbolDetail";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";

export function DashboardPage({ search }: { search: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const prices = useApi<Price[]>("/prices");
  const movers = useApi<Movers>("/movers");
  const volume = useApi<VolumeItem[]>("/volume");
  const news = useApi<NewsItem[]>("/news?limit=12");
  const macro = useApi<MacroItem[]>("/macro");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (prices.data ?? []).filter((p) => {
      if (!q) return true;
      const m = metaFor(p.symbol);
      return p.symbol.toLowerCase().includes(q) || m.name.toLowerCase().includes(q);
    });
  }, [prices.data, search]);

  if (selected) return <SymbolDetail symbol={selected} onBack={() => setSelected(null)} />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Dashboard</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Markets, movers, volume, news, and macro — live from your Market Pulse API.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
        {(prices.loading ? Array.from({ length: 6 }).map((_, i) => ({ symbol: `S${i}` })) : filtered.slice(0, 12)).map(
          (p, i) =>
            prices.loading ? (
              <Skeleton key={i} className="h-16" />
            ) : (
              <button
                key={(p as Price).symbol}
                onClick={() => setSelected((p as Price).symbol)}
                className="panel px-3 py-2.5 text-left hover:border-accent/40 transition-colors"
              >
                <div className="text-[10px] text-muted-foreground uppercase">{(p as Price).symbol}</div>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-sm font-semibold tabular-nums">{fmt((p as Price).price)}</span>
                  <Delta value={(p as Price).changePct} className="text-xs" />
                </div>
              </button>
            ),
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="panel overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-gain" />
            <span className="text-sm font-medium">Top Gainers · 24H</span>
          </div>
          {movers.loading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
          ) : (
            <MoversList rows={movers.data?.gainers ?? []} onSelect={setSelected} />
          )}
        </div>
        <div className="panel overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-loss" />
            <span className="text-sm font-medium">Top Losers · 24H</span>
          </div>
          {movers.loading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
          ) : (
            <MoversList rows={movers.data?.losers ?? []} onSelect={setSelected} />
          )}
        </div>
        <div className="panel overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <Activity className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium">Most Traded</span>
          </div>
          {volume.loading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
          ) : (
            <div className="divide-y divide-border">
              {(volume.data ?? []).slice(0, 8).map((v) => (
                <button
                  key={v.symbol}
                  onClick={() => setSelected(v.symbol)}
                  className="w-full px-4 py-2.5 flex justify-between text-sm hover:bg-white/[0.03]"
                >
                  <span className="font-medium">{v.symbol}</span>
                  <span className="text-muted-foreground tabular-nums text-xs">{compact(v.volume)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="panel overflow-hidden">
          <div className="px-4 py-3 border-b border-border text-sm font-medium">Market News</div>
          <div className="divide-y divide-border max-h-[360px] overflow-y-auto">
            {news.loading &&
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 m-3" />)}
            {(news.data ?? []).map((n, i) => (
              <a
                key={i}
                href={n.url || "#"}
                target="_blank"
                rel="noreferrer"
                className="block px-4 py-3 hover:bg-white/[0.03]"
              >
                <div className="text-sm leading-snug">{n.title}</div>
                <div className="text-[11px] text-muted-foreground mt-1 flex gap-2">
                  {n.ticker && <span className="text-accent">{n.ticker}</span>}
                  <span>{n.source}</span>
                  {n.sentiment && <span className="capitalize">{n.sentiment}</span>}
                </div>
              </a>
            ))}
          </div>
        </div>
        <div className="panel overflow-hidden">
          <div className="px-4 py-3 border-b border-border text-sm font-medium">Macro</div>
          <div className="grid grid-cols-2 gap-2 p-3">
            {macro.loading &&
              Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
            {(macro.data ?? []).map((m) => (
              <div key={m.name} className="rounded-md border border-border bg-muted/15 p-3">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{m.name}</div>
                <div className="text-lg font-semibold tabular-nums mt-1">{m.value}</div>
                <Delta value={m.change} className="text-xs" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MoversList({ rows, onSelect }: { rows: Price[]; onSelect: (s: string) => void }) {
  return (
    <div className="divide-y divide-border">
      {rows.slice(0, 8).map((m) => (
        <button
          key={m.symbol}
          onClick={() => onSelect(m.symbol)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-sm hover:bg-white/[0.03]"
        >
          <div className="text-left">
            <div className="font-medium">{m.symbol}</div>
            <div className="text-[11px] text-muted-foreground truncate max-w-[140px]">
              {metaFor(m.symbol).name}
            </div>
          </div>
          <div className="text-right">
            <div className="tabular-nums text-xs text-muted-foreground">{fmt(m.price)}</div>
            <Delta value={m.changePct} className="text-xs" />
          </div>
        </button>
      ))}
    </div>
  );
}
