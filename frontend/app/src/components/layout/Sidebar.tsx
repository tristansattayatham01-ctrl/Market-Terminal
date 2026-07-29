import type { NavId } from "@/lib/meta";
import { NAV_ITEMS } from "@/lib/meta";
import { cn } from "@/lib/utils";
import { PanelLeftClose, PanelLeft } from "lucide-react";

export function Sidebar({
  active,
  onNavigate,
  collapsed,
  onToggle,
}: {
  active: NavId;
  onNavigate: (id: NavId) => void;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside
      className={cn(
        "h-screen sticky top-0 border-r border-border bg-sidebar flex flex-col shrink-0 transition-all duration-200",
        collapsed ? "w-[64px]" : "w-[220px]",
      )}
    >
      <div className="h-14 px-3 flex items-center justify-between border-b border-border">
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-md bg-accent/20 border border-accent/40 flex items-center justify-center text-accent font-bold text-xs">
              MT
            </div>
            <span className="font-semibold text-sm tracking-tight truncate">Market Terminal</span>
          </div>
        )}
        <button
          onClick={onToggle}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/5"
          aria-label="Collapse sidebar"
        >
          {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={cn(
                "w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors",
                isActive
                  ? "bg-accent/10 text-accent border border-accent/25"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04] border border-transparent",
                collapsed && "justify-center px-0",
              )}
              title={item.label}
            >
              <Icon className={cn("h-4 w-4 shrink-0", isActive && "text-accent")} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
