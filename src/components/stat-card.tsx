import { cn, formatCurrency } from "@/lib/utils";

export function StatCard({
  label,
  amount,
  hint,
  tone = "default",
  action,
  display,
}: {
  label: string;
  amount: number;
  hint?: string;
  tone?: "default" | "profit";
  action?: React.ReactNode;
  display?: string;
}) {
  const colored =
    tone === "profit"
      ? amount > 0
        ? "text-success"
        : amount < 0
          ? "text-destructive"
          : "text-foreground"
      : "text-foreground";

  return (
    <div className="rounded-xl bg-card p-3 ring-1 ring-foreground/10 md:p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {action}
      </div>
      <p className={cn("mt-2 text-lg font-bold tabular-nums leading-none md:text-xl", colored)}>
        {display ?? formatCurrency(amount)}
      </p>
      {hint ? <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
