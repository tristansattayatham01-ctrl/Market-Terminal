import { useState } from "react";

type Col = { key: string; label: string };

function FilterBar({ filters }: { filters: { label: string; options: string[] }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {filters.map((f) => (
        <select
          key={f.label}
          aria-label={f.label}
          defaultValue={f.options[0]}
          className="h-9 rounded-md bg-muted/30 border border-border px-2 text-sm"
        >
          {f.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ))}
    </div>
  );
}

function DataTable({ columns, empty }: { columns: Col[]; empty: string }) {
  return (
    <div className="panel overflow-auto">
      <table className="w-full text-sm">
        <thead className="text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="text-left font-medium px-3 py-2.5 whitespace-nowrap">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={columns.length} className="px-3 py-12 text-center text-muted-foreground">
              {empty}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function InsidersPage() {
  const [tab, setTab] = useState<"recent" | "directory" | "cluster">("recent");
  return (
    <div className="space-y-4">
      <Header
        crumb="Insiders"
        title="Insider Trading Directory"
        subtitle="Form 4 buys & sells, cluster buying alerts, and insider P&L tracking."
      />
      <FilterBar
        filters={[
          { label: "Type", options: ["All", "Buys", "Sells"] },
          { label: "Role", options: ["All Roles", "CEO", "CFO", "Director", "10% Owner"] },
          { label: "Value", options: ["Any Value", ">$100K", ">$1M", ">$10M"] },
          { label: "Sector", options: ["All Sectors", "Technology", "Healthcare", "Financials"] },
          { label: "Window", options: ["Last 7 days", "Last 30 days", "Last 90 days"] },
        ]}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          ["recent", "Recent Transactions"],
          ["cluster", "Cluster Buying Alerts"],
          ["directory", "Insider Directory"],
        ]}
      />
      <DataTable
        columns={
          tab === "directory"
            ? [
                { key: "n", label: "Name" },
                { key: "r", label: "Roles" },
                { key: "c", label: "Companies" },
                { key: "t", label: "Transactions" },
                { key: "pnl", label: "Total / R / U PnL" },
                { key: "net", label: "Net Activity" },
                { key: "last", label: "Last Transaction" },
              ]
            : [
                { key: "d", label: "Date" },
                { key: "i", label: "Insider" },
                { key: "t", label: "Title" },
                { key: "c", label: "Company" },
                { key: "ty", label: "Type" },
                { key: "s", label: "Shares" },
                { key: "p", label: "Price" },
                { key: "v", label: "Value" },
              ]
        }
        empty="Connect an insider/Form 4 data source to populate this board."
      />
    </div>
  );
}

export function PoliticiansPage() {
  return (
    <div className="space-y-4">
      <Header
        crumb="Politicians"
        title="Congressional & Cabinet Trades"
        subtitle="STOCK Act disclosures, committee conflicts, and politician trade monitors."
      />
      <FilterBar
        filters={[
          { label: "Chamber", options: ["All", "Senate", "House", "Cabinet"] },
          { label: "Party", options: ["All Parties", "Democrat", "Republican", "Independent"] },
          { label: "Trade type", options: ["All", "Purchase", "Sale", "Exchange"] },
          { label: "Ticker", options: ["Any ticker"] },
          { label: "Window", options: ["Last 30 days", "Last 90 days", "YTD", "All time"] },
        ]}
      />
      <DataTable
        columns={[
          { key: "d", label: "Disclosure" },
          { key: "p", label: "Politician" },
          { key: "o", label: "Office" },
          { key: "t", label: "Ticker" },
          { key: "ty", label: "Type" },
          { key: "a", label: "Amount" },
          { key: "tr", label: "Trade Date" },
        ]}
        empty="No political trade feed connected yet."
      />
    </div>
  );
}

export function InstitutionsPage() {
  return (
    <div className="space-y-4">
      <Header
        crumb="Institutions"
        title="Institutional Holdings"
        subtitle="13F holdings, quarter-over-quarter changes, and activist 13D/13G stakes."
      />
      <FilterBar
        filters={[
          { label: "Filer", options: ["All filers", "Hedge funds", "Mutual funds", "Pensions"] },
          { label: "Change", options: ["Any change", "New positions", "Increased", "Decreased", "Sold out"] },
          { label: "AUM", options: ["Any AUM", ">$1B", ">$10B", ">$100B"] },
          { label: "Sector", options: ["All Sectors", "Technology", "Healthcare", "Financials"] },
        ]}
      />
      <DataTable
        columns={[
          { key: "i", label: "Institution" },
          { key: "t", label: "Ticker" },
          { key: "sh", label: "Shares" },
          { key: "v", label: "Value" },
          { key: "chg", label: "QoQ Change" },
          { key: "pct", label: "% Portfolio" },
          { key: "f", label: "Filing" },
        ]}
        empty="Connect 13F data to populate institution flows."
      />
    </div>
  );
}

export function CryptoPage() {
  return (
    <div className="space-y-4">
      <Header crumb="Crypto" title="Crypto Markets" subtitle="Top gainers/losers and crypto watchlist board." />
      <FilterBar
        filters={[
          { label: "Asset", options: ["All", "BTC", "ETH", "SOL", "Major alts"] },
          { label: "Change", options: ["Any Change", "Up >5%", "Down >5%"] },
          { label: "MCap", options: ["Any MCap", ">$1B", ">$10B"] },
          { label: "Window", options: ["24H", "1W", "1M"] },
        ]}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <DataTable
          columns={[
            { key: "t", label: "Ticker" },
            { key: "n", label: "Name" },
            { key: "p", label: "Price" },
            { key: "c", label: "Chg %" },
            { key: "m", label: "MCap" },
          ]}
          empty="Crypto quotes not in the current pipeline — UI ready for a crypto API."
        />
        <DataTable
          columns={[
            { key: "t", label: "Ticker" },
            { key: "n", label: "Name" },
            { key: "p", label: "Price" },
            { key: "c", label: "Chg %" },
            { key: "m", label: "MCap" },
          ]}
          empty="Top losers board awaits crypto market data."
        />
      </div>
    </div>
  );
}

export function AlertsPage() {
  const [enabled, setEnabled] = useState({
    price: true,
    insider: true,
    filing: false,
    politician: false,
    volume: true,
  });
  return (
    <div className="space-y-4">
      <Header crumb="Alerts" title="Alerts" subtitle="Configure notifications for price, volume, filings, and insider prints." />
      <div className="panel divide-y divide-border">
        {(
          [
            ["price", "Price moves", "Notify when a watchlist name moves >3%"],
            ["volume", "Unusual volume", "Notify on volume spikes vs 20-day average"],
            ["insider", "Insider buys", "Cluster or large Form 4 buys"],
            ["filing", "SEC filings", "8-K / S-1 / 424B5 hits on watchlist"],
            ["politician", "Political trades", "STOCK Act disclosures on held names"],
          ] as const
        ).map(([key, title, desc]) => (
          <label key={key} className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
            <div>
              <div className="text-sm font-medium">{title}</div>
              <div className="text-xs text-muted-foreground">{desc}</div>
            </div>
            <input
              type="checkbox"
              checked={enabled[key]}
              onChange={(e) => setEnabled((s) => ({ ...s, [key]: e.target.checked }))}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
        ))}
      </div>
      <FilterBar
        filters={[
          { label: "Delivery", options: ["In-app", "Email", "Webhook"] },
          { label: "Severity", options: ["All", "High", "Medium", "Low"] },
        ]}
      />
    </div>
  );
}

export function PremarketPage() {
  return (
    <div className="space-y-4">
      <Header
        crumb="Pre-Market"
        title="Pre-Market Monitor"
        subtitle="Gap scans, pre-market volume leaders, and session countdown."
      />
      <FilterBar
        filters={[
          { label: "Gap", options: ["Any gap", "Gap up >2%", "Gap down >2%", "Gap >5%"] },
          { label: "Volume", options: ["Any volume", ">$1M notional", ">$10M notional"] },
          { label: "Price", options: ["Any Price", "Under $25", "$25–$100", "$100+"] },
        ]}
      />
      <DataTable
        columns={[
          { key: "t", label: "Ticker" },
          { key: "last", label: "Last" },
          { key: "pm", label: "Pre-Mkt" },
          { key: "gap", label: "Gap %" },
          { key: "vol", label: "PM Vol" },
          { key: "news", label: "Headline" },
        ]}
        empty="Pre-market tape requires a realtime quote feed. Filters are ready."
      />
    </div>
  );
}

export function CalendarPage() {
  const [view, setView] = useState<"earnings" | "econ" | "splits">("earnings");
  return (
    <div className="space-y-4">
      <Header crumb="Calendar" title="Market Calendar" subtitle="Earnings, economic releases, and corporate actions." />
      <Tabs
        value={view}
        onChange={setView}
        items={[
          ["earnings", "Earnings"],
          ["econ", "Economic"],
          ["splits", "Splits / Dividends"],
        ]}
      />
      <FilterBar
        filters={[
          { label: "Window", options: ["This week", "Next week", "This month"] },
          { label: "Market cap", options: ["Any", "Mega", "Large", "Mid"] },
          { label: "Timing", options: ["Any", "BMO", "AMC"] },
        ]}
      />
      <DataTable
        columns={
          view === "econ"
            ? [
                { key: "d", label: "Date" },
                { key: "e", label: "Event" },
                { key: "c", label: "Country" },
                { key: "i", label: "Importance" },
                { key: "f", label: "Forecast" },
                { key: "p", label: "Prior" },
              ]
            : [
                { key: "d", label: "Date" },
                { key: "t", label: "Ticker" },
                { key: "n", label: "Name" },
                { key: "w", label: "When" },
                { key: "est", label: "EPS Est." },
                { key: "rev", label: "Rev Est." },
              ]
        }
        empty="Calendar events will appear here once an earnings/econ feed is connected."
      />
    </div>
  );
}

function Header({ crumb, title, subtitle }: { crumb: string; title: string; subtitle: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1">
        Home <span className="mx-1">›</span> {crumb}
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
    </div>
  );
}

function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: [T, string][];
}) {
  return (
    <div className="flex gap-4 border-b border-border">
      {items.map(([id, label]) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`pb-2 text-sm border-b-2 -mb-px ${
            value === id ? "border-accent text-accent" : "border-transparent text-muted-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
