"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/field";
import { VatCheck } from "@/components/vat-check";
import { annualize, normalizeWorkDays, overheadSummary } from "@/lib/calc";
import { grossOf } from "@/lib/money";
import { useStore } from "@/lib/store";
import {
  CATEGORY_LABEL,
  FREQUENCY_LABEL,
  type FixedCategory,
  type FixedExpense,
  type FixedFrequency,
} from "@/lib/types";
import { cn, formatCurrency, parseAmount, uid } from "@/lib/utils";

export function FixedExpensesView() {
  const { ready, state, saveFixed, removeFixed, setWorkDays } = useStore();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FixedExpense | null>(null);
  const [pending, setPending] = useState<FixedExpense | null>(null);
  const [daysDraft, setDaysDraft] = useState<string | null>(null);
  const overhead = useMemo(
    () => overheadSummary(state.fixedExpenses, state.workDays),
    [state.fixedExpenses, state.workDays],
  );

  if (!ready) {
    return (
      <>
        <PageHeader title="הוצאות קבועות" />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  const fixed = state.fixedExpenses.filter((item) => item.category === "fixed");
  const vehicles = state.fixedExpenses.filter((item) => item.category === "vehicle");

  return (
    <>
      <PageHeader
        title="הוצאות קבועות ורכבים"
        subtitle="הפריסה היומית נטענת אוטומטית לפרויקטים"
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus />
            <span className="hidden sm:inline">הוצאה קבועה</span>
            <span className="sm:hidden">חדש</span>
          </Button>
        }
      />
      <PageBody>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
          <StatCard label="סה״כ שנתי" amount={overhead.annual.gross} />
          <StatCard label="לחודש" amount={overhead.monthly.gross} hint="השנתי חלקי 12" />
          <StatCard
            label="עלות יום עבודה קבועה"
            amount={overhead.daily.gross}
            hint="החודש חלקי ימי העבודה, וזה הסכום שנכנס לכל יום עבודה בפרויקט"
            action={
              daysDraft == null ? (
                <button
                  type="button"
                  className="text-[11px] font-medium text-primary"
                  onClick={() => setDaysDraft(String(state.workDays))}
                >
                  עריכה
                </button>
              ) : null
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card px-3 py-2 text-xs ring-1 ring-foreground/10">
          <span>חלוקה ל-</span>
          {daysDraft == null ? (
            <span className="font-semibold tabular-nums">{state.workDays}</span>
          ) : (
            <Input
              inputMode="numeric"
              value={daysDraft}
              autoFocus
              className="h-7 w-16"
              onChange={(event) => setDaysDraft(event.target.value)}
              onBlur={() => {
                const next = normalizeWorkDays(Number(daysDraft));
                setWorkDays(next);
                setDaysDraft(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
            />
          )}
          <span>ימי עבודה בחודש</span>
          {daysDraft == null ? (
            <button
              type="button"
              className="font-medium text-primary"
              onClick={() => setDaysDraft(String(state.workDays))}
            >
              עריכה
            </button>
          ) : null}
        </div>
        <p className="rounded-xl bg-primary/5 px-3 py-3 text-xs leading-relaxed ring-1 ring-primary/10">
          עלות יום עבודה קבועה בפרויקט = ימי העבודה בפועל × {formatCurrency(overhead.daily.gross)} ליום. חד-פעמי
          נספר פעם אחת בסיכום השנתי.
        </p>
        <ExpenseGroup
          title="הוצאות קבועות"
          items={fixed}
          onEdit={(item) => {
            setEditing(item);
            setOpen(true);
          }}
          onDelete={setPending}
        />
        <ExpenseGroup
          title="הוצאות רכבים"
          items={vehicles}
          onEdit={(item) => {
            setEditing(item);
            setOpen(true);
          }}
          onDelete={setPending}
        />
      </PageBody>
      <FixedDialog
        open={open}
        item={editing}
        onClose={() => setOpen(false)}
        onSave={(item) => {
          saveFixed(item);
          setOpen(false);
        }}
      />
      <ConfirmDialog
        open={Boolean(pending)}
        title="מחיקת הוצאה"
        body={pending ? `למחוק את "${pending.name}"?` : ""}
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending) removeFixed(pending.id);
          setPending(null);
        }}
      />
    </>
  );
}

function ExpenseGroup({
  title,
  items,
  onEdit,
  onDelete,
}: {
  title: string;
  items: FixedExpense[];
  onEdit: (item: FixedExpense) => void;
  onDelete: (item: FixedExpense) => void;
}) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-bold">{title}</h2>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          אין רשומות בקבוצה הזו
        </div>
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {items.map((item) => {
              const entered = grossOf(item.amount, item.includesVat);
              const year = annualize(item);
              return (
                <li key={item.id} className="rounded-2xl border border-border bg-card p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{FREQUENCY_LABEL[item.frequency]}</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums">{formatCurrency(entered)}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        שווי שנתי {formatCurrency(year.gross)}
                      </p>
                    </div>
                    <Actions onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/70 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-right font-medium">שם</th>
                  <th className="px-3 py-2 text-right font-medium">תדירות</th>
                  <th className="px-3 py-2 text-right font-medium">סכום</th>
                  <th className="px-3 py-2 text-right font-medium">שווי שנתי</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const entered = grossOf(item.amount, item.includesVat);
                  const year = annualize(item);
                  return (
                    <tr key={item.id} className="border-t border-border">
                      <td className="px-3 py-2.5 font-medium">{item.name}</td>
                      <td className="px-3 py-2.5">{FREQUENCY_LABEL[item.frequency]}</td>
                      <td className="px-3 py-2.5 tabular-nums">{formatCurrency(entered)}</td>
                      <td className="px-3 py-2.5 tabular-nums">{formatCurrency(year.gross)}</td>
                      <td className="px-3 py-2.5">
                        <Actions onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function Actions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex shrink-0 gap-1">
      <Button size="icon-sm" variant="ghost" aria-label="עריכה" onClick={onEdit}>
        <Pencil />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="מחיקה" onClick={onDelete}>
        <Trash2 />
      </Button>
    </div>
  );
}

function FixedDialog({
  open,
  item,
  onClose,
  onSave,
}: {
  open: boolean;
  item: FixedExpense | null;
  onClose: () => void;
  onSave: (item: FixedExpense) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<FixedCategory>("fixed");
  const [frequency, setFrequency] = useState<FixedFrequency>("monthly");
  const [amount, setAmount] = useState("");
  const [includesVat, setIncludesVat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseAmount(amount);

  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? "");
    setCategory(item?.category ?? "fixed");
    setFrequency(item?.frequency ?? "monthly");
    setAmount(item ? String(item.amount) : "");
    setIncludesVat(item?.includesVat ?? false);
    setError(null);
  }, [open, item]);

  return (
    <Dialog open={open} onClose={onClose} title={item ? "עריכת הוצאה קבועה" : "הוספת הוצאה קבועה"}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setError("הזינו שם להוצאה");
            return;
          }
          if (!Number.isFinite(parsed) || parsed <= 0) {
            setError("הזינו סכום");
            return;
          }
          onSave({
            id: item?.id ?? uid(),
            name: name.trim(),
            category,
            frequency,
            amount: parsed,
            includesVat,
          });
        }}
      >
        <Field label="שם ההוצאה">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="שכירות, ביטוח, הלוואה, דלק"
          />
        </Field>
        <Field label="קטגוריה">
          <div className="grid grid-cols-2 gap-2">
            {(["fixed", "vehicle"] as FixedCategory[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setCategory(value)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-sm font-medium",
                  category === value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground",
                )}
              >
                {CATEGORY_LABEL[value]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="תדירות">
          <div className="grid grid-cols-3 gap-2">
            {(["monthly", "yearly", "once"] as FixedFrequency[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFrequency(value)}
                className={cn(
                  "rounded-xl border px-2 py-2 text-xs font-medium",
                  frequency === value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground",
                )}
              >
                {FREQUENCY_LABEL[value]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="סכום">
          <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
          <VatCheck checked={includesVat} onChange={setIncludesVat} />
          {Number.isFinite(parsed) && parsed > 0 ? (
            <p className="text-[11px] text-muted-foreground tabular-nums">
              סכום לחישוב {formatCurrency(grossOf(parsed, includesVat))}
            </p>
          ) : null}
        </Field>
        {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          <Button type="submit">שמירה</Button>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
