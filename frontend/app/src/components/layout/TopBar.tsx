import { Search } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { useApi } from "@/hooks/useApi";

type StatusPayload = {
  status: string;
  serverTime?: string;
  pollSeconds?: number;
  priceRefreshMinutes?: number;
  prices?: { lastIngestAt?: string | null; latestTradeDate?: string | null; rows?: number };
  news?: { lastIngestAt?: string | null; rows?: number };
  error?: string;
};

function ago(iso?: string | null) {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  return `${Math.floor(sec / 3600)}h ago`;
}

export function TopBar({
  title,
  query,
  onQuery,
}: {
  title: string;
  query: string;
  onQuery: (v: string) => void;
}) {
  const { data } = useApi<StatusPayload>("/status", true, { refreshIntervalMs: 15_000 });
  const live = data?.status === "ok";

  return (
    <header className="h-14 border-b border-border bg-background/80 backdrop-blur sticky top-0 z-30 px-4 flex items-center gap-4">
      <h1 className="text-sm font-semibold tracking-tight hidden sm:block min-w-[100px]">{title}</h1>
      <div className="flex-1 max-w-xl mx-auto relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search companies, insiders, institutions, ETFs..."
          className="w-full h-9 pl-9 pr-16 rounded-full bg-muted/40 border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/30"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5">
          ⌘K
        </kbd>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-2 text-xs">
          <span className="relative flex h-2 w-2">
            {live && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gain opacity-60" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${live ? "bg-gain" : "bg-loss"}`}
            />
          </span>
          <div className="leading-tight">
            <div className="font-medium">{live ? "Live" : "Offline"}</div>
            <div className="text-[10px] text-muted-foreground">
              prices {ago(data?.prices?.lastIngestAt)} · news {ago(data?.news?.lastIngestAt)}
            </div>
          </div>
        </div>
        <div className="text-[11px] text-muted-foreground font-mono hidden lg:block truncate max-w-[140px]">
          {API_BASE.replace("http://", "")}
        </div>
      </div>
    </header>
  );
}
