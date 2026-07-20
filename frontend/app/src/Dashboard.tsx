import { useEffect, useState, type ReactNode } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Newspaper,
  Globe,
  LineChart,
  RefreshCw,
  Activity,
  ArrowUpRight,
  ArrowLeft,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

type Fetcher<T> = { data: T | null; loading: boolean; error: string | null; refetch: () => void };

function useApi<T>(path: string, enabled = true): Fetcher<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled || !path) {
      setLoading(false);
      setData(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`${API_BASE}${path}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        return r.json();
      })
      .then((json) => !cancelled && setData(json as T))
      .catch((e) => !cancelled && setError(e.message ?? "Request failed"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, nonce, enabled]);

  return { data, loading, error, refetch: () => setNonce((n) => n + 1) };
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`shimmer rounded-lg bg-muted/40 ${className}`} />;
}

function StateWrap({
  loading,
  error,
  onRetry,
  skeleton,
  children,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  if (loading) return <div className="animate-[fade-in_0.3s_ease-out]">{skeleton}</div>;
  if (error)
    return (
      <div className="card-elevated rounded-2xl p-10 text-center space-y-3 animate-[fade-in_0.4s_ease-out]">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <Activity className="h-5 w-5 text-destructive" />
        </div>
        <p className="text-sm font-medium">Unable to reach the market feed</p>
        <p className="text-xs text-muted-foreground">
          {error} · Ensure the API is live at <code className="text-foreground/80">{API_BASE}</code>
        </p>
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 text-xs px-4 py-2 rounded-full glass hover:bg-white/5 transition-colors"
        >
          <RefreshCw className="h-3 w-3" /> Retry
        </button>
      </div>
    );
  return <div className="animate-[slide-up_0.5s_cubic-bezier(0.16,1,0.3,1)]">{children}</div>;
}

type Price = { symbol: string; price: number; change?: number; changePct?: number };
type Volume = { symbol: string; volume: number };
type News = { title: string; source?: string; url?: string; publishedAt?: string };
type Macro = { name: string; value: number | string; change?: number };
type PriceDetail = {
  symbol: string;
  period: string;
  metrics: {
    price: number | null;
    "1D": number | null;
    "1W": number | null;
    "1M": number | null;
    "3M": number | null;
    "1Y": number | null;
  };
  history: { date: string; close: number | null; volume: number | null }[];
};

const CHART_PERIODS = ["1D", "1W", "1M", "3M", "1Y", "2Y"] as const;
const METRIC_KEYS = ["1D", "1W", "1M", "3M", "1Y"] as const;

const fmt = (n: number, d = 2) =>
  n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
const compact = (n: number) =>
  Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 2 }).format(n);

function DeltaPill({ value }: { value?: number }) {
  const up = (value ?? 0) >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium tabular-nums transition-colors ${
        up
          ? "bg-primary/10 text-primary"
          : "bg-destructive/10 text-destructive"
      }`}
    >
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {value != null ? `${up ? "+" : ""}${value.toFixed(2)}%` : "—"}
    </span>
  );
}

function PricesTab() {
  const { data, loading, error, refetch } = useApi<Price[]>("/prices");
  const [selected, setSelected] = useState<string | null>(null);
  const [chartPeriod, setChartPeriod] = useState<(typeof CHART_PERIODS)[number]>("1Y");
  const detail = useApi<PriceDetail>(
    selected ? `/prices/${selected}?period=${chartPeriod}` : "",
    !!selected,
  );

  if (selected) {
    return (
      <div className="space-y-5 animate-[slide-up_0.4s_cubic-bezier(0.16,1,0.3,1)]">
        <button
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full glass hover:bg-white/5 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to watchlist
        </button>

        <StateWrap
          loading={detail.loading}
          error={detail.error}
          onRetry={detail.refetch}
          skeleton={<Skeleton className="h-[420px]" />}
        >
          {detail.data && "symbol" in detail.data && (
            <div className="card-elevated rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                    {detail.data.symbol}
                  </div>
                  <div className="text-3xl font-semibold tabular-nums mt-1">
                    {detail.data.metrics.price != null ? fmt(detail.data.metrics.price) : "—"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CHART_PERIODS.map((p) => (
                    <button
                      key={p}
                      onClick={() => setChartPeriod(p)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        chartPeriod === p
                          ? "bg-primary text-primary-foreground shadow-[0_0_16px_-4px_var(--primary)]"
                          : "glass hover:bg-white/5 text-muted-foreground"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {METRIC_KEYS.map((key) => {
                  const val = detail.data!.metrics[key];
                  return (
                    <div key={key} className="rounded-xl bg-muted/30 border border-border/40 px-3 py-3">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                        {key}
                      </div>
                      <div className="mt-1.5">
                        <DeltaPill value={val ?? undefined} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="h-[320px] w-full">
                {(detail.data.history ?? []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                    No history for this timeframe
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={detail.data.history} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="oklch(0.72 0.19 155)" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="oklch(0.72 0.19 155)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="oklch(1 0 0 / 6%)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: "oklch(0.65 0.02 260)", fontSize: 11 }}
                        tickFormatter={(d: string) =>
                          new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                        }
                        axisLine={false}
                        tickLine={false}
                        minTickGap={40}
                      />
                      <YAxis
                        domain={["auto", "auto"]}
                        tick={{ fill: "oklch(0.65 0.02 260)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={56}
                        tickFormatter={(v: number) => fmt(v, 0)}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "oklch(0.18 0.025 260)",
                          border: "1px solid oklch(1 0 0 / 10%)",
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                        labelFormatter={(d) => new Date(String(d)).toLocaleDateString()}
                        formatter={(value: number | string) => [fmt(Number(value)), "Close"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="close"
                        stroke="oklch(0.72 0.19 155)"
                        strokeWidth={2}
                        fill="url(#priceFill)"
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}
        </StateWrap>
      </div>
    );
  }

  return (
    <StateWrap
      loading={loading}
      error={error}
      onRetry={refetch}
      skeleton={
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data ?? []).map((p, i) => (
          <button
            type="button"
            key={p.symbol}
            onClick={() => {
              setChartPeriod("1Y");
              setSelected(p.symbol);
            }}
            className="card-elevated rounded-2xl p-5 group hover:-translate-y-0.5 hover:shadow-[var(--shadow-glow)] cursor-pointer relative overflow-hidden text-left"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
            <div className="relative flex items-start justify-between">
              <div>
                <div className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  {p.symbol}
                </div>
                <div className="text-2xl font-semibold tabular-nums mt-1">{fmt(p.price)}</div>
              </div>
              <DeltaPill value={p.changePct ?? p.change} />
            </div>
          </button>
        ))}
      </div>
    </StateWrap>
  );
}

function MoversTab() {
  const { data, loading, error, refetch } = useApi<{ gainers: Price[]; losers: Price[] }>("/movers");
  return (
    <StateWrap
      loading={loading}
      error={error}
      onRetry={refetch}
      skeleton={
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(["gainers", "losers"] as const).map((k) => {
          const up = k === "gainers";
          return (
            <div key={k} className="card-elevated rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      up ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
                    }`}
                  >
                    {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  </div>
                  <h3 className="text-sm font-semibold capitalize">{k}</h3>
                </div>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Top 5
                </span>
              </div>
              <div className="divide-y divide-border/50">
                {(data?.[k] ?? []).map((m) => (
                  <div
                    key={m.symbol}
                    className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                  >
                    <span className="font-medium text-sm">{m.symbol}</span>
                    <div className="flex items-center gap-4">
                      <span className="tabular-nums text-sm text-muted-foreground">
                        {fmt(m.price)}
                      </span>
                      <DeltaPill value={m.changePct ?? m.change} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </StateWrap>
  );
}

function VolumeTab() {
  const { data, loading, error, refetch } = useApi<Volume[]>("/volume");
  const max = Math.max(1, ...(data ?? []).map((v) => v.volume));
  return (
    <StateWrap
      loading={loading}
      error={error}
      onRetry={refetch}
      skeleton={<Skeleton className="h-96" />}
    >
      <div className="card-elevated rounded-2xl p-6 space-y-4">
        {(data ?? []).map((v, i) => (
          <div key={v.symbol} className="space-y-1.5" style={{ animationDelay: `${i * 30}ms` }}>
            <div className="flex justify-between text-sm">
              <span className="font-medium">{v.symbol}</span>
              <span className="tabular-nums text-muted-foreground text-xs">{compact(v.volume)}</span>
            </div>
            <div className="h-2 bg-muted/40 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000 ease-out"
                style={{
                  width: `${(v.volume / max) * 100}%`,
                  background: "var(--gradient-primary)",
                  boxShadow: "0 0 12px oklch(0.72 0.19 155 / 0.5)",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </StateWrap>
  );
}

function NewsTab() {
  const { data, loading, error, refetch } = useApi<News[]>("/news");
  return (
    <StateWrap
      loading={loading}
      error={error}
      onRetry={refetch}
      skeleton={
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      }
    >
      <div className="space-y-3">
        {(data ?? []).map((n, i) => (
          <a
            key={i}
            href={n.url}
            target="_blank"
            rel="noreferrer"
            className="card-elevated rounded-2xl p-5 block group hover:-translate-y-0.5 hover:border-primary/30"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-medium leading-snug group-hover:text-gradient transition-all">
                  {n.title}
                </h3>
                <div className="text-xs text-muted-foreground mt-2 flex items-center gap-2">
                  {n.source && <span className="font-medium">{n.source}</span>}
                  {n.publishedAt && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-muted-foreground/50" />
                      <span>{new Date(n.publishedAt).toLocaleString()}</span>
                    </>
                  )}
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all shrink-0" />
            </div>
          </a>
        ))}
      </div>
    </StateWrap>
  );
}

function MacroTab() {
  const { data, loading, error, refetch } = useApi<Macro[]>("/macro");
  return (
    <StateWrap
      loading={loading}
      error={error}
      onRetry={refetch}
      skeleton={
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {(data ?? []).map((m) => {
          const up = (m.change ?? 0) >= 0;
          return (
            <div
              key={m.name}
              className="card-elevated rounded-2xl p-5 hover:-translate-y-0.5 relative overflow-hidden group"
            >
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                {m.name}
              </div>
              <div className="text-xl font-semibold tabular-nums mt-2">{m.value}</div>
              {m.change != null && (
                <div
                  className={`text-xs tabular-nums mt-1 font-medium ${
                    up ? "text-primary" : "text-destructive"
                  }`}
                >
                  {up ? "▲" : "▼"} {Math.abs(m.change)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </StateWrap>
  );
}

const TABS = [
  { id: "prices", label: "Prices", icon: LineChart },
  { id: "movers", label: "Movers", icon: TrendingUp },
  { id: "volume", label: "Volume", icon: BarChart3 },
  { id: "news", label: "News", icon: Newspaper },
  { id: "macro", label: "Macro", icon: Globe },
];

export function Dashboard() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 glass border-b border-border/50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-glow flex items-center justify-center shadow-[0_0_20px_-4px_var(--primary)]">
                <Activity className="h-4 w-4 text-primary-foreground" />
              </div>
              <div className="absolute inset-0 rounded-xl bg-primary/40 blur-xl -z-10" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight">Market Terminal</h1>
              <p className="text-[11px] text-muted-foreground font-mono">{API_BASE}</p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            Live
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="mb-8 animate-[fade-in_0.6s_ease-out]">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            The market, <span className="text-gradient">at a glance</span>
          </h2>
          <p className="text-sm text-muted-foreground mt-2">
            Prices, movers, volume, news, and macro — streaming in real time.
          </p>
        </div>

        <Tabs defaultValue="prices" className="space-y-6">
          <TabsList className="glass h-auto p-1.5 rounded-full flex flex-wrap gap-1 justify-start w-fit">
            {TABS.map((t) => (
              <TabsTrigger
                key={t.id}
                value={t.id}
                className="rounded-full px-4 py-2 text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[0_0_20px_-4px_var(--primary)] transition-all"
              >
                <t.icon className="h-3.5 w-3.5 mr-1.5" />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="prices"><PricesTab /></TabsContent>
          <TabsContent value="movers"><MoversTab /></TabsContent>
          <TabsContent value="volume"><VolumeTab /></TabsContent>
          <TabsContent value="news"><NewsTab /></TabsContent>
          <TabsContent value="macro"><MacroTab /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
