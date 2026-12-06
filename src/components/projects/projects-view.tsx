"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Plus, Search } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/field";
import { overheadSummary, portfolio } from "@/lib/calc";
import { addMoney, grossOf } from "@/lib/money";
import { useStore } from "@/lib/store";
import { STATUS_LABEL, type Project, type ProjectStatus } from "@/lib/types";
import { cn, formatCurrency, parseAmount, uid } from "@/lib/utils";

const FILTERS: Array<{ id: "all" | ProjectStatus; label: string }> = [
  { id: "all", label: "הכל" },
  { id: "active", label: "פעיל" },
  { id: "quote", label: "הצעת מחיר" },
  { id: "done", label: "הסתיים" },
];

const STATUS_TONE = {
  active: "primary",
  quote: "warning",
  done: "neutral",
} as const;

export function ProjectsView() {
  const { ready, state, saveProject } = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [open, setOpen] = useState(false);

  const overhead = useMemo(() => overheadSummary(state.fixedExpenses), [state.fixedExpenses]);
  const board = useMemo(
    () => portfolio(state.projects, state.expenses, state.receipts, overhead.daily365),
    [overhead.daily365, state.expenses, state.projects, state.receipts],
  );

  const visible = board.rows.filter(({ project }) => {
    if (filter !== "all" && project.status !== filter) return false;
    const hay = `${project.name} ${project.client}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });

  if (!ready) {
    return (
      <>
        <PageHeader title="פרויקטים" />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="פרויקטים"
        subtitle={`${state.projects.length} פרויקטים`}
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus />
            <span className="hidden sm:inline">פרויקט חדש</span>
            <span className="sm:hidden">חדש</span>
          </Button>
        }
      />
      <PageBody>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
          <StatCard label="מחירי סגירה" amount={board.closing.gross} />
          <StatCard label="הוצאות ישירות" amount={board.direct.gross} />
          <StatCard label="העמסת קבועות" amount={board.allocated.gross} />
          <StatCard label="רווח נקי" amount={board.profit.gross} tone="profit" />
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          הסיכום כולל את כל הפרויקטים, גם הצעות מחיר. ההוצאות בכרטיס הן הוצאות ישירות ועוד העמסת הקבועות.
        </p>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="חיפוש לפי פרויקט או לקוח"
            className="pr-9"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium",
                filter === item.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
            {state.projects.length === 0 ? "אין פרויקטים עדיין" : "אין פרויקטים שתואמים לחיפוש"}
          </div>
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {visible.map((row) => (
                <li key={row.project.id}>
                  <ProjectCard row={row} />
                </li>
              ))}
            </ul>
            <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/70 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-right font-medium">פרויקט</th>
                    <th className="px-3 py-2 text-right font-medium">לקוח</th>
                    <th className="px-3 py-2 text-right font-medium">סטטוס</th>
                    <th className="px-3 py-2 text-right font-medium">מחיר סגירה</th>
                    <th className="px-3 py-2 text-right font-medium">הוצאות</th>
                    <th className="px-3 py-2 text-right font-medium">רווח / הפסד</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => {
                    const spent = addMoney(row.direct, row.allocated);
                    return (
                      <tr key={row.project.id} className="border-t border-border hover:bg-secondary/40">
                        <td className="px-3 py-3 font-medium">
                          <Link href={`/projects/${row.project.id}`}>{row.project.name}</Link>
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">{row.project.client}</td>
                        <td className="px-3 py-3">
                          <Badge tone={STATUS_TONE[row.project.status]}>{STATUS_LABEL[row.project.status]}</Badge>
                        </td>
                        <td className="px-3 py-3 tabular-nums">{formatCurrency(row.closing.gross)}</td>
                        <td className="px-3 py-3 tabular-nums">{formatCurrency(spent.gross)}</td>
                        <td className="px-3 py-3">
                          <ProfitText amount={row.profit.gross} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </PageBody>
      <ProjectDialog open={open} onClose={() => setOpen(false)} onSave={saveProject} />
    </>
  );
}

function ProjectCard({
  row,
}: {
  row: ReturnType<typeof portfolio>["rows"][number];
}) {
  const spent = addMoney(row.direct, row.allocated);
  return (
    <Link
      href={`/projects/${row.project.id}`}
      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:bg-secondary/40"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold">{row.project.name}</p>
          <Badge tone={STATUS_TONE[row.project.status]}>{STATUS_LABEL[row.project.status]}</Badge>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.project.client}</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
          <Metric label="סגירה" value={formatCurrency(row.closing.gross)} />
          <Metric label="הוצאות" value={formatCurrency(spent.gross)} />
          <Metric label={row.profit.gross < 0 ? "הפסד" : "רווח"} value={formatCurrency(Math.abs(row.profit.gross))} profit={row.profit.gross} />
        </div>
      </div>
      <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function Metric({ label, value, profit }: { label: string; value: string; profit?: number }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p
        className={cn(
          "font-semibold tabular-nums",
          profit == null ? "text-foreground" : profit > 0 ? "text-success" : profit < 0 ? "text-destructive" : "",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function ProfitText({ amount }: { amount: number }) {
  return (
    <p className={cn("font-semibold tabular-nums", amount > 0 ? "text-success" : amount < 0 ? "text-destructive" : "")}>
      {formatCurrency(amount)}
    </p>
  );
}

export function ProjectDialog({
  open,
  onClose,
  onSave,
  project,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (project: Project) => void;
  project?: Project | null;
}) {
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(project?.name ?? "");
    setClient(project?.client ?? "");
    setStatus(project?.status ?? "active");
    setAmount(project ? String(grossOf(project.closingAmount, project.closingIncludesVat)) : "");
    setError(null);
    // Snapshot the project only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const parsed = parseAmount(amount);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !client.trim()) {
      setError("הזינו שם פרויקט ושם לקוח");
      return;
    }
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError("הזינו מחיר סגירה");
      return;
    }
    onSave({
      id: project?.id ?? uid(),
      name: name.trim(),
      client: client.trim(),
      status,
      closingAmount: parsed,
      closingIncludesVat: true,
      notes: project?.notes ?? "",
    });
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title={project ? "עריכת פרויקט" : "פרויקט חדש"}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="שם הפרויקט">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="גדר, סככה, מדרגות" />
        </Field>
        <Field label="לקוח">
          <Input value={client} onChange={(event) => setClient(event.target.value)} placeholder="שם הלקוח" />
        </Field>
        <Field label="סטטוס">
          <NativeSelect value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>
            <option value="active">פעיל</option>
            <option value="quote">הצעת מחיר</option>
            <option value="done">הסתיים</option>
          </NativeSelect>
        </Field>
        <Field label="מחיר סגירה">
          <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
        </Field>
        {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="submit">שמירה</Button>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
