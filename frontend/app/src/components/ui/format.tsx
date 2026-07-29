import { cn } from "@/lib/utils";

export function Delta({ value, className }: { value?: number | null; className?: string }) {
  if (value == null || Number.isNaN(value)) {
    return <span className={cn("text-muted-foreground tabular-nums", className)}>—</span>;
  }
  const up = value >= 0;
  return (
    <span
      className={cn(
        "tabular-nums font-medium",
        up ? "text-gain" : "text-loss",
        className,
      )}
    >
      {up ? "+" : ""}
      {value.toFixed(2)}%
    </span>
  );
}

export function fmt(n: number | null | undefined, d = 2) {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function compact(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "—";
  return Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 2 }).format(n);
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={cn("skeleton rounded-md bg-muted/50", className)} />;
}
