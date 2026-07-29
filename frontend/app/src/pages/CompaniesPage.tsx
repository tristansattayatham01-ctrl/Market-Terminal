import { useMemo, useState } from "react";
import { useApi } from "@/hooks/useApi";
import type { Price } from "@/lib/api";
import {
  SECTORS,
  EXCHANGES,
  MARKET_CAPS,
  INDUSTRIES,
  PRICE_RANGES,
  CHANGE_FILTERS,
  VOLUME_FILTERS,
  ETF_SYMBOLS,
  metaFor,
} from "@/lib/meta";
import { Delta, fmt, compact, Skeleton } from "@/components/ui/format";
import { SymbolDetail } from "@/components/SymbolDetail";

function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  label: string;
}) {
  return (
    <label className="text-xs text-muted-foreground flex flex-col gap-1 min-w-[140px]">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md bg-muted/30 border border-border px-2 text-sm text-foreground focus:outline-none focus:border-accent/50"
        aria-label={label}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CompaniesPage({
  search,
  etfOnly = false,
}: {
  search: string;
  etfOnly?: boolean;
}) {
  const { data, loading, error, refetch } = useApi<Price[]>("/prices");
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"market" | "float">("market");
  const [sector, setSector] = useState(SECTORS[0]);
  const [exchange, setExchange] = useState(EXCHANGES[0]);
  const [mcap, setMcap] = useState(MARKET_CAPS[0]);
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [priceRange, setPriceRange] = useState(PRICE_RANGES[0]);
  const [changeFilter, setChangeFilter] = useState(CHANGE_FILTERS[0]);
  const [volumeFilter, setVolumeFilter] = useState(VOLUME_FILTERS[0]);
  const [localQ, setLocalQ] = useState("");

  const rows = useMemo(() => {
    const q = (localQ || search).trim().toLowerCase();
    return (data ?? []).filter((p) => {
      const m = metaFor(p.symbol);
      if (etfOnly && !ETF_SYMBOLS.has(p.symbol) && m.sector !== "ETFs") return false;
      if (!etfOnly && ETF_SYMBOLS.has(p.symbol)) {
        /* still allow in companies */
      }
      if (q && !(p.symbol.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))) return false;
      if (sector !== "All Sectors" && m.sector !== sector) return false;
      if (exchange !== "All Exchanges" && m.exchange !== exchange) return false;
      if (priceRange === "Under $25" && (p.price ?? 0) >= 25) return false;
      if (priceRange === "$25–$100" && ((p.price ?? 0) < 25 || (p.price ?? 0) > 100)) return false;
      if (priceRange === "$100–$250" && ((p.price ?? 0) < 100 || (p.price ?? 0) > 250)) return false;
      if (priceRange === "$250+" && (p.price ?? 0) < 250) return false;
      const chg = p.changePct ?? 0;
      if (changeFilter === "Up >1%" && chg <= 1) return false;
      if (changeFilter === "Up >5%" && chg <= 5) return false;
      if (changeFilter === "Down >1%" && chg >= -1) return false;
      if (changeFilter === "Down >5%" && chg >= -5) return false;
      const vol = p.volume ?? 0;
      if (volumeFilter === ">1M" && vol <= 1_000_000) return false;
      if (volumeFilter === ">10M" && vol <= 10_000_000) return false;
      if (volumeFilter === ">50M" && vol <= 50_000_000) return false;
      // industry / mcap are UI-parity filters (metadata incomplete)
      void industry;
      void mcap;
      return true;
    });
  }, [
    data,
    search,
    localQ,
    sector,
    exchange,
    priceRange,
    changeFilter,
    volumeFilter,
    industry,
    mcap,
    etfOnly,
  ]);

  if (selected) return <SymbolDetail symbol={selected} onBack={() => setSelected(null)} />;

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xs text-muted-foreground mb-1">
          Home <span className="mx-1">›</span> {etfOnly ? "ETFs" : "Companies"}
        </div>
        <h2 className="text-xl font-semibold">{etfOnly ? "ETFs & ETVs Directory" : "Public Companies Directory"}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {etfOnly
            ? "Tickers, prices & volume for ETF/ETV names in your watchlist."
            : "SEC-ready company screener with sector, exchange, price, and volume filters."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <input
          value={localQ}
          onChange={(e) => setLocalQ(e.target.value)}
          placeholder="Search ticker or company..."
          className="h-9 min-w-[220px] flex-1 rounded-md bg-muted/30 border border-border px-3 text-sm focus:outline-none focus:border-accent/50"
        />
        <Select label="Sector" value={sector} onChange={setSector} options={SECTORS} />
        <Select label="Exchange" value={exchange} onChange={setExchange} options={EXCHANGES} />
        <Select label="Market Cap" value={mcap} onChange={setMcap} options={MARKET_CAPS} />
      </div>

      <div className="flex gap-4 border-b border-border">
        {(
          [
            ["market", "Market Data"],
            ["float", "Float & Structure"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`pb-2 text-sm border-b-2 -mb-px ${
              tab === id ? "border-accent text-accent" : "border-transparent text-muted-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "market" && (
        <div className="flex flex-wrap gap-2">
          <Select label="Industry" value={industry} onChange={setIndustry} options={INDUSTRIES} />
          <Select label="Price Range" value={priceRange} onChange={setPriceRange} options={PRICE_RANGES} />
          <Select label="Change % (1D)" value={changeFilter} onChange={setChangeFilter} options={CHANGE_FILTERS} />
          <Select label="Volume (1D)" value={volumeFilter} onChange={setVolumeFilter} options={VOLUME_FILTERS} />
        </div>
      )}

      {error && (
        <div className="text-sm text-loss">
          {error}{" "}
          <button className="underline text-accent" onClick={refetch}>
            Retry
          </button>
        </div>
      )}

      <div className="panel overflow-auto">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
            <tr>
              {(tab === "market"
                ? ["Ticker", "Name", "Exchange", "Price", "Chg %", "Sector", "Vol", "1W", "1M", "1Y"]
                : ["Ticker", "Name", "Exchange", "Price", "Float", "S/O", "Sector"]
              ).map((h) => (
                <th key={h} className="text-left font-medium px-3 py-2.5 whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={10} className="px-3 py-2">
                    <Skeleton className="h-6" />
                  </td>
                </tr>
              ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-10 text-center text-muted-foreground">
                  No companies match these filters.
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((p) => {
                const m = metaFor(p.symbol);
                return (
                  <tr
                    key={p.symbol}
                    className="border-b border-border/60 hover:bg-white/[0.03] cursor-pointer"
                    onClick={() => setSelected(p.symbol)}
                  >
                    <td className="px-3 py-2.5 font-semibold text-accent">{p.symbol}</td>
                    <td className="px-3 py-2.5 text-muted-foreground max-w-[200px] truncate">{m.name}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{m.exchange}</td>
                    <td className="px-3 py-2.5 tabular-nums">{fmt(p.price)}</td>
                    {tab === "market" ? (
                      <>
                        <td className="px-3 py-2.5">
                          <Delta value={p.changePct} />
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">{m.sector}</td>
                        <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{compact(p.volume)}</td>
                        <td className="px-3 py-2.5">
                          <Delta value={p.pct1w} />
                        </td>
                        <td className="px-3 py-2.5">
                          <Delta value={p.pct1m} />
                        </td>
                        <td className="px-3 py-2.5">
                          <Delta value={p.pct1y} />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-3 py-2.5 text-muted-foreground">—</td>
                        <td className="px-3 py-2.5 text-muted-foreground">—</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{m.sector}</td>
                      </>
                    )}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-muted-foreground">{rows.length} results</div>
    </div>
  );
}
