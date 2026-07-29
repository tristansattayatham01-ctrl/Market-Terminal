export const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

export type Price = {
  symbol: string;
  price: number | null;
  change?: number | null;
  changePct?: number | null;
  pct1d?: number | null;
  pct1w?: number | null;
  pct1m?: number | null;
  pct3m?: number | null;
  pct1y?: number | null;
  volume?: number | null;
};

export type PriceDetail = {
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

export type NewsItem = {
  title: string;
  source?: string;
  url?: string;
  publishedAt?: string;
  ticker?: string;
  sentiment?: string;
  sentimentScore?: number | null;
};

export type MacroItem = { name: string; seriesId?: string; value: number | string; change?: number };
export type VolumeItem = { symbol: string; volume: number };
export type Movers = { gainers: Price[]; losers: Price[] };

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}
