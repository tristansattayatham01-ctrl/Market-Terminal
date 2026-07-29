import { useMemo, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { MarketTicker } from "@/components/layout/MarketTicker";
import { NAV_ITEMS, type NavId } from "@/lib/meta";
import { DashboardPage } from "@/pages/DashboardPage";
import { CompaniesPage } from "@/pages/CompaniesPage";
import { NewsPage } from "@/pages/NewsPage";
import {
  AlertsPage,
  CalendarPage,
  CryptoPage,
  InsidersPage,
  InstitutionsPage,
  PoliticiansPage,
  PremarketPage,
} from "@/pages/DirectoryPages";

export function App() {
  const [page, setPage] = useState<NavId>("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");

  const title = useMemo(
    () => NAV_ITEMS.find((n) => n.id === page)?.label ?? "Market Terminal",
    [page],
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <Sidebar
        active={page}
        onNavigate={setPage}
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar title={title} query={query} onQuery={setQuery} />
        <MarketTicker />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{renderPage(page, query)}</main>
      </div>
    </div>
  );
}

function renderPage(page: NavId, search: string) {
  switch (page) {
    case "dashboard":
      return <DashboardPage search={search} />;
    case "companies":
      return <CompaniesPage search={search} />;
    case "etfs":
      return <CompaniesPage search={search} etfOnly />;
    case "news":
      return <NewsPage search={search} mode="news" />;
    case "press":
      return <NewsPage search={search} mode="press" />;
    case "sec":
      return <NewsPage search={search} mode="sec" />;
    case "insiders":
      return <InsidersPage />;
    case "politicians":
      return <PoliticiansPage />;
    case "institutions":
      return <InstitutionsPage />;
    case "crypto":
      return <CryptoPage />;
    case "alerts":
      return <AlertsPage />;
    case "premarket":
      return <PremarketPage />;
    case "calendar":
      return <CalendarPage />;
    default:
      return <DashboardPage search={search} />;
  }
}
