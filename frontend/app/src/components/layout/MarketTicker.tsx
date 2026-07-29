import { useApi } from "@/hooks/useApi";
import type { Price } from "@/lib/api";
import { Delta, fmt } from "@/components/ui/format";

const STRIP = [
  { symbol: "SPY", label: "S&P 500" },
  { symbol: "QQQ", label: "NASDAQ-100" },
  { symbol: "IWM", label: "Russell 2000" },
  { symbol: "NVDA", label: "NVIDIA" },
  { symbol: "AAPL", label: "Apple" },
  { symbol: "MSFT", label: "Microsoft" },
  { symbol: "TSLA", label: "Tesla" },
  { symbol: "META", label: "Meta" },
  { symbol: "AMZN", label: "Amazon" },
  { symbol: "GOOGL", label: "Alphabet" },
];

export function MarketTicker() {
  const { data } = useApi<Price[]>("/prices");
  const bySym = new Map((data ?? []).map((p) => [p.symbol, p]));

  return (
    <div className="border-b border-border bg-card/40 overflow-x-auto">
      <div className="flex items-stretch min-w-max">
        {STRIP.map((item) => {
          const p = bySym.get(item.symbol);
          return (
            <div
              key={item.symbol}
              className="px-4 py-2 border-r border-border/60 flex flex-col gap-0.5 min-w-[130px]"
            >
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</div>
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-semibold tabular-nums">{fmt(p?.price ?? null)}</span>
                <Delta value={p?.changePct} className="text-[11px]" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
