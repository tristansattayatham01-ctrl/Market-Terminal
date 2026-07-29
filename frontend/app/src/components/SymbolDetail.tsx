import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { ArrowLeft } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import type { PriceDetail } from "@/lib/api";
import { Delta, fmt, Skeleton } from "@/components/ui/format";
import { metaFor } from "@/lib/meta";

const CHART_PERIODS = ["1D", "1W", "1M", "3M", "1Y", "2Y"] as const;
const METRIC_KEYS = ["1D", "1W", "1M", "3M", "1Y"] as const;

export function SymbolDetail({ symbol, onBack }: { symbol: string; onBack: () => void }) {
  const [period, setPeriod] = useState<(typeof CHART_PERIODS)[number]>("1Y");
  const { data, loading, error, refetch } = useApi<PriceDetail>(
    `/prices/${symbol}?period=${period}`,
    true,
  );
  const meta = metaFor(symbol);

  return (
    <div className="space-y-4">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      {loading && <Skeleton className="h-[420px]" />}
      {error && (
        <div className="panel p-6 text-sm">
          {error}{" "}
          <button className="text-accent underline ml-2" onClick={refetch}>
            Retry
          </button>
        </div>
      )}
      {data && (
        <div className="panel p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs text-muted-foreground">{meta.name}</div>
              <div className="flex items-baseline gap-3 mt-1">
                <h2 className="text-2xl font-semibold">{data.symbol}</h2>
                <span className="text-2xl font-semibold tabular-nums">{fmt(data.metrics.price)}</span>
                <Delta value={data.metrics["1D"]} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {CHART_PERIODS.map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded text-xs border ${
                    period === p
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {METRIC_KEYS.map((key) => (
              <div key={key} className="rounded-md border border-border bg-muted/20 px-3 py-2">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{key}</div>
                <Delta value={data.metrics[key]} className="text-sm" />
              </div>
            ))}
          </div>

          <div className="h-[300px]">
            {(data.history ?? []).length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                No history for this timeframe
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.history}>
                  <defs>
                    <linearGradient id="fillCyan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#9ca3af", fontSize: 11 }}
                    tickFormatter={(d: string) =>
                      new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                    }
                    axisLine={false}
                    tickLine={false}
                    minTickGap={40}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    tick={{ fill: "#9ca3af", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v: number) => fmt(v, 0)}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#121418",
                      border: "1px solid #2a2e36",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    labelFormatter={(d) => new Date(String(d)).toLocaleDateString()}
                    formatter={(value) => [fmt(Number(value)), "Close"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="close"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    fill="url(#fillCyan)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function useFilteredPrices(search: string) {
  const { data, loading, error, refetch } = useApi<import("@/lib/api").Price[]>("/prices");
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((p) => {
      if (!q) return true;
      const m = metaFor(p.symbol);
      return (
        p.symbol.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.sector.toLowerCase().includes(q)
      );
    });
  }, [data, search]);
  return { rows, loading, error, refetch, all: data ?? [] };
}
