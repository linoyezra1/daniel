"use client";

import { useMemo, useState } from "react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/field";
import { annualize, expenseMoney } from "@/lib/calc";
import { sumMoney } from "@/lib/money";
import { useStore } from "@/lib/store";
import { FREQUENCY_LABEL, KIND_LABEL, type ExpenseKind } from "@/lib/types";
import { cn, formatCurrency, formatDate, todayISO } from "@/lib/utils";

const MONTHS = [
  "ינואר",
  "פברואר",
  "מרץ",
  "אפריל",
  "מאי",
  "יוני",
  "יולי",
  "אוגוסט",
  "ספטמבר",
  "אוקטובר",
  "נובמבר",
  "דצמבר",
];

type KindFilter = "all" | "labor" | "general" | ExpenseKind | "fixed";

const KIND_FILTERS: Array<{ id: KindFilter; label: string }> = [
  { id: "all", label: "הכל" },
  { id: "labor", label: "עובדים" },
  { id: "general", label: "הוצאות כלליות" },
  { id: "material", label: "חומרי גלם" },
  { id: "fuel", label: "דלק" },
  { id: "equipment", label: "ציוד והובלות" },
  { id: "other", label: "אחר" },
  { id: "fixed", label: "קבועות" },
];

function currentMonth() {
  return todayISO().slice(5, 7);
}

function currentYear() {
  return todayISO().slice(0, 4);
}

export function RecordedExpensesView() {
  const { ready, state } = useStore();
  const [kind, setKind] = useState<KindFilter>("all");
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);
  const [projectId, setProjectId] = useState("");

  const years = useMemo(() => {
    const now = Number(currentYear());
    return [now - 2, now - 1, now, now + 1, now + 2].map(String);
  }, []);

  const rows = useMemo(() => {
    const monthKey = month ? `${year}-${month}` : "";
    const dated = state.expenses
      .filter((expense) => {
        if (kind === "fixed") return false;
        if (kind === "labor" && expense.kind !== "labor") return false;
        if (kind === "general" && expense.kind === "labor") return false;
        if (kind !== "all" && kind !== "labor" && kind !== "general" && expense.kind !== kind) return false;
        if (projectId && expense.projectId !== projectId) return false;
        if (monthKey && !expense.date.startsWith(monthKey)) return false;
        return true;
      })
      .map((expense) => {
        const money = expenseMoney(expense);
        const project = expense.projectId
          ? state.projects.find((item) => item.id === expense.projectId)
          : null;
        return {
          id: expense.id,
          date: expense.date,
          name: expense.name,
          typeLabel: KIND_LABEL[expense.kind],
          projectName: project?.name ?? (expense.projectId ? "פרויקט" : "מסגרייה"),
          amount: money.gross,
          vatNote: expense.includesVat ? "כולל מע״מ" : "לפני מע״מ",
        };
      });

    const fixed =
      kind === "all" || kind === "fixed"
        ? state.fixedExpenses
            .filter(() => !projectId)
            .map((item) => {
              const yearly = annualize(item);
              const amount = month ? yearly.gross / 12 : yearly.gross;
              return {
                id: `fixed-${item.id}`,
                date: month ? `${year}-${month}-01` : "",
                name: item.name,
                typeLabel: "קבועות",
                projectName: FREQUENCY_LABEL[item.frequency],
                amount,
                vatNote: item.includesVat ? "כולל מע״מ" : "לפני מע״מ",
              };
            })
        : [];

    return [...dated, ...fixed].sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.name.localeCompare(b.name, "he"));
  }, [kind, month, projectId, state.expenses, state.fixedExpenses, state.projects, year]);

  const total = sumMoney(rows.map((row) => ({ net: 0, vat: 0, gross: row.amount }))).gross;

  if (!ready) {
    return (
      <>
        <PageHeader title="הוצאות שנרשמו" />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader title="הוצאות שנרשמו" subtitle="לפי תאריך, סוג ופרויקט" />
      <PageBody>
        <StatCard label="סה״כ לפי הסינון" amount={total} hint={`${rows.length} שורות`} />

        <div className="flex flex-wrap gap-1.5">
          {KIND_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium",
                kind === item.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <Field label="חודש">
            <NativeSelect value={month} onChange={(event) => setMonth(event.target.value)}>
              <option value="">כל החודשים</option>
              {MONTHS.map((name, index) => {
                const value = String(index + 1).padStart(2, "0");
                return (
                  <option key={name} value={value}>
                    {name} {value}
                  </option>
                );
              })}
            </NativeSelect>
          </Field>
          <Field label="שנה">
            <NativeSelect value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="פרויקט">
            <NativeSelect value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              <option value="">כל הפרויקטים</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
            אין הוצאות לפי הסינון הזה
          </div>
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {rows.map((row) => (
                <li key={row.id} className="rounded-2xl border border-border bg-card p-3">
                  <p className="text-sm font-semibold">{row.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {row.date ? formatDate(row.date) : "—"} · {row.typeLabel} · {row.projectName} · {row.vatNote}
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums">{formatCurrency(row.amount)}</p>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/70 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-right font-medium">תאריך</th>
                    <th className="px-3 py-2 text-right font-medium">תיאור</th>
                    <th className="px-3 py-2 text-right font-medium">סוג</th>
                    <th className="px-3 py-2 text-right font-medium">שיוך</th>
                    <th className="px-3 py-2 text-right font-medium">סכום</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t border-border">
                      <td className="px-3 py-2.5 whitespace-nowrap">{row.date ? formatDate(row.date) : "—"}</td>
                      <td className="px-3 py-2.5 font-medium">{row.name}</td>
                      <td className="px-3 py-2.5">
                        {row.typeLabel}
                        <span className="block text-[11px] text-muted-foreground">{row.vatNote}</span>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">{row.projectName}</td>
                      <td className="px-3 py-2.5 tabular-nums">{formatCurrency(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </PageBody>
    </>
  );
}
