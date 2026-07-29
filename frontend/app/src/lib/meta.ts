import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Building2,
  Newspaper,
  UserRound,
  Landmark,
  Briefcase,
  PieChart,
  Bitcoin,
  Megaphone,
  FileText,
  Bell,
  Sunrise,
  CalendarDays,
} from "lucide-react";

export type NavId =
  | "dashboard"
  | "companies"
  | "news"
  | "insiders"
  | "politicians"
  | "institutions"
  | "etfs"
  | "crypto"
  | "press"
  | "sec"
  | "alerts"
  | "premarket"
  | "calendar";

export const NAV_ITEMS: { id: NavId; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "companies", label: "Companies", icon: Building2 },
  { id: "news", label: "News", icon: Newspaper },
  { id: "insiders", label: "Insiders", icon: UserRound },
  { id: "politicians", label: "Politicians", icon: Landmark },
  { id: "institutions", label: "Institutions", icon: Briefcase },
  { id: "etfs", label: "ETFs", icon: PieChart },
  { id: "crypto", label: "Crypto", icon: Bitcoin },
  { id: "press", label: "Press Releases", icon: Megaphone },
  { id: "sec", label: "SEC Filings", icon: FileText },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "premarket", label: "Pre-Market", icon: Sunrise },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
];

export const ETF_SYMBOLS = new Set(["SPY", "QQQ", "IWM", "DIA", "VOO", "VTI", "ARKK", "XLF", "XLK", "XLE"]);

export const SECTORS = [
  "All Sectors",
  "Technology",
  "Consumer Discretionary",
  "Communication Services",
  "Financials",
  "Healthcare",
  "Industrials",
  "Energy",
  "Consumer Staples",
  "Utilities",
  "Real Estate",
  "Materials",
  "ETFs",
];

export const EXCHANGES = ["All Exchanges", "NASDAQ", "NYSE", "AMEX"];
export const MARKET_CAPS = ["Any Market Cap", "Mega (>$200B)", "Large ($10–200B)", "Mid ($2–10B)", "Small (<$2B)"];
export const INDUSTRIES = ["All Industries", "Software", "Semiconductors", "Internet", "Banks", "Biotech", "Retail", "Auto", "Oil & Gas"];
export const PRICE_RANGES = ["Any Price", "Under $25", "$25–$100", "$100–$250", "$250+"];
export const CHANGE_FILTERS = ["Any Change", "Up >1%", "Up >5%", "Down >1%", "Down >5%"];
export const VOLUME_FILTERS = ["Any Volume", ">1M", ">10M", ">50M"];

/** Lightweight display metadata for common tickers in the watchlist. */
export const COMPANY_META: Record<string, { name: string; sector: string; exchange: string }> = {
  AAPL: { name: "Apple Inc.", sector: "Technology", exchange: "NASDAQ" },
  MSFT: { name: "Microsoft Corp.", sector: "Technology", exchange: "NASDAQ" },
  GOOGL: { name: "Alphabet Inc.", sector: "Communication Services", exchange: "NASDAQ" },
  GOOG: { name: "Alphabet Inc.", sector: "Communication Services", exchange: "NASDAQ" },
  AMZN: { name: "Amazon.com, Inc.", sector: "Consumer Discretionary", exchange: "NASDAQ" },
  TSLA: { name: "Tesla, Inc.", sector: "Consumer Discretionary", exchange: "NASDAQ" },
  NVDA: { name: "NVIDIA Corp.", sector: "Technology", exchange: "NASDAQ" },
  META: { name: "Meta Platforms, Inc.", sector: "Communication Services", exchange: "NASDAQ" },
  NFLX: { name: "Netflix, Inc.", sector: "Communication Services", exchange: "NASDAQ" },
  AMD: { name: "Advanced Micro Devices", sector: "Technology", exchange: "NASDAQ" },
  INTC: { name: "Intel Corporation", sector: "Technology", exchange: "NASDAQ" },
  JPM: { name: "JPMorgan Chase & Co.", sector: "Financials", exchange: "NYSE" },
  BAC: { name: "Bank of America Corp.", sector: "Financials", exchange: "NYSE" },
  V: { name: "Visa Inc.", sector: "Financials", exchange: "NYSE" },
  MA: { name: "Mastercard Inc.", sector: "Financials", exchange: "NYSE" },
  JNJ: { name: "Johnson & Johnson", sector: "Healthcare", exchange: "NYSE" },
  UNH: { name: "UnitedHealth Group", sector: "Healthcare", exchange: "NYSE" },
  LLY: { name: "Eli Lilly & Co.", sector: "Healthcare", exchange: "NYSE" },
  XOM: { name: "Exxon Mobil", sector: "Energy", exchange: "NYSE" },
  CVX: { name: "Chevron Corp.", sector: "Energy", exchange: "NYSE" },
  WMT: { name: "Walmart Inc.", sector: "Consumer Staples", exchange: "NYSE" },
  COST: { name: "Costco Wholesale", sector: "Consumer Staples", exchange: "NASDAQ" },
  KO: { name: "Coca-Cola Co.", sector: "Consumer Staples", exchange: "NYSE" },
  PEP: { name: "PepsiCo, Inc.", sector: "Consumer Staples", exchange: "NASDAQ" },
  DIS: { name: "Walt Disney Co.", sector: "Communication Services", exchange: "NYSE" },
  BA: { name: "Boeing Co.", sector: "Industrials", exchange: "NYSE" },
  CAT: { name: "Caterpillar Inc.", sector: "Industrials", exchange: "NYSE" },
  HD: { name: "Home Depot, Inc.", sector: "Consumer Discretionary", exchange: "NYSE" },
  SPY: { name: "SPDR S&P 500 ETF", sector: "ETFs", exchange: "NYSE" },
  QQQ: { name: "Invesco QQQ Trust", sector: "ETFs", exchange: "NASDAQ" },
  IWM: { name: "iShares Russell 2000 ETF", sector: "ETFs", exchange: "NYSE" },
  PAYC: { name: "Paycom Software, Inc.", sector: "Technology", exchange: "NYSE" },
  CRM: { name: "Salesforce, Inc.", sector: "Technology", exchange: "NYSE" },
  ORCL: { name: "Oracle Corp.", sector: "Technology", exchange: "NYSE" },
  ADBE: { name: "Adobe Inc.", sector: "Technology", exchange: "NASDAQ" },
  CSCO: { name: "Cisco Systems, Inc.", sector: "Technology", exchange: "NASDAQ" },
  "BRK-B": { name: "Berkshire Hathaway", sector: "Financials", exchange: "NYSE" },
};

export function metaFor(symbol: string) {
  return (
    COMPANY_META[symbol] ?? {
      name: symbol,
      sector: ETF_SYMBOLS.has(symbol) ? "ETFs" : "Technology",
      exchange: "NASDAQ",
    }
  );
}

export const INDEX_TICKERS = [
  { id: "SPY", label: "S&P 500" },
  { id: "QQQ", label: "NASDAQ-100" },
  { id: "IWM", label: "Russell 2000" },
  { id: "DIA", label: "Dow Jones" },
] as const;
