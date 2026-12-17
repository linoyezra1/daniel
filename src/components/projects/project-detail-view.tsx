"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { ExpenseDialog } from "@/components/expense-dialog";
import { WorkDaysList } from "@/components/workdays-list";
import { StatCard } from "@/components/stat-card";
import { ProjectDialog } from "@/components/projects/projects-view";
import { StatusSwitcher } from "@/components/projects/status-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/field";
import { HebrewDateField } from "@/components/hebrew-date-field";
import { VatCheck } from "@/components/vat-check";
import { expenseMoney, overheadPlan, overheadSummary, profitPercent, projectFigures } from "@/lib/calc";
import { addMoney, grossOf, sumMoney } from "@/lib/money";
import { useStore } from "@/lib/store";
import { KIND_LABEL, type Expense, type ExpenseKind, type Receipt } from "@/lib/types";
import { cn, daysLabel, formatCurrency, formatDate, formatPercent, formatQty, parseAmount, todayISO, uid } from "@/lib/utils";

const GENERAL_FILTERS: Array<{ id: "all" | ExpenseKind; label: string }> = [
  { id: "all", label: "הכל" },
  { id: "material", label: "חומרי גלם" },
  { id: "fuel", label: "דלק" },
  { id: "equipment", label: "ציוד" },
  { id: "other", label: "אחר" },
];

export function ProjectDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { ready, state, saveProject, removeProject, removeExpense, saveReceipt, removeReceipt, setDayCharge } = useStore();
  const [filter, setFilter] = useState<(typeof GENERAL_FILTERS)[number]["id"]>("all");
  const [lockKind, setLockKind] = useState<ExpenseKind | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);
  const [pendingReceipt, setPendingReceipt] = useState<Receipt | null>(null);
  const [viewQuote, setViewQuote] = useState(false);

  useEffect(() => {
    setViewQuote(false);
  }, [id]);

  const project = state.projects.find((item) => item.id === id);
  const overhead = useMemo(
    () => overheadSummary(state.fixedExpenses, state.workDays),
    [state.fixedExpenses, state.workDays],
  );
  const snapshot = project?.quoteSnapshot;
  const viewingQuote = Boolean(viewQuote && snapshot && project && project.status !== "quote");
  const viewProject =
    viewingQuote && project && snapshot
      ? {
          ...project,
          closingAmount: snapshot.closingAmount,
          closingIncludesVat: snapshot.closingIncludesVat,
          notes: snapshot.notes,
        }
      : project;
  const sourceExpenses = viewingQuote && snapshot ? snapshot.expenses : state.expenses;
  const sourceReceipts = viewingQuote && snapshot ? snapshot.receipts : state.receipts;
  const dailyOverhead = viewingQuote && snapshot ? snapshot.daily : overhead.daily;
  const figures = useMemo(() => {
    if (!viewProject) return null;
    const plan = viewingQuote ? null : overheadPlan(state.projects, state.expenses, state.dayCharges ?? []);
    return projectFigures(viewProject, sourceExpenses, sourceReceipts, dailyOverhead, plan);
  }, [dailyOverhead, sourceExpenses, sourceReceipts, state.dayCharges, state.expenses, state.projects, viewProject, viewingQuote]);

  if (!ready) {
    return (
      <>
        <PageHeader title="פרויקט" />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  if (!project || !figures) {
    return (
      <>
        <PageHeader title="פרויקט" back={<Back />} />
        <PageBody>
          <p className="text-sm text-muted-foreground">הפרויקט לא נמצא.</p>
        </PageBody>
      </>
    );
  }

  const projectExpenses = sourceExpenses.filter((expense) => expense.projectId === project.id);
  const generalRows = projectExpenses
    .filter((expense) => expense.kind !== "labor" && (filter === "all" || expense.kind === filter))
    .sort((a, b) => b.date.localeCompare(a.date));
  const labor = projectExpenses
    .filter((expense) => expense.kind === "labor")
    .sort((a, b) => b.date.localeCompare(a.date));
  const receipts = sourceReceipts
    .filter((receipt) => receipt.projectId === project.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const laborMoney = sumMoney(labor.map(expenseMoney));
  const generalMoney = sumMoney(projectExpenses.filter((expense) => expense.kind !== "labor").map(expenseMoney));
  const percent = profitPercent(figures.closing.gross, addMoney(figures.direct, figures.allocated).gross);

  const balanceHint =
    figures.balanceGross > 0.004
      ? `יתרה לגבייה ${formatCurrency(figures.balanceGross)}`
      : figures.balanceGross < -0.004
        ? `שולם ביתר ${formatCurrency(Math.abs(figures.balanceGross))}`
        : "התקבל במלואו";

  return (
    <>
      <PageHeader
        title={project.name}
        subtitle={project.client}
        badge={
          <StatusSwitcher
            status={project.status}
            onChange={(status) => saveProject({ ...project, status })}
          />
        }
        back={<Back />}
        action={
          viewingQuote ? null : (
            <div className="flex items-center gap-1.5">
              <Button size="icon" variant="ghost" aria-label="עריכת פרויקט" onClick={() => setEditOpen(true)}>
                <Pencil />
              </Button>
              <Button
                onClick={() => {
                  setEditingExpense(null);
                  setLockKind(undefined);
                  setExpenseOpen(true);
                }}
              >
                <Plus />
                הוצאה
              </Button>
            </div>
          )
        }
      />
      <PageBody className={viewingQuote ? "bg-zinc-100" : undefined}>
        {project.status !== "quote" && snapshot ? (
          <button
            type="button"
            onClick={() => setViewQuote((current) => !current)}
            className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-primary"
          >
            {viewingQuote ? "חזרה לנתונים בפועל" : "צפה בהצעת המחיר המקורית (סימולציה)"}
          </button>
        ) : null}
        {viewingQuote ? (
          <div className="rounded-xl bg-zinc-200 px-3 py-3 text-sm font-semibold text-zinc-800">
            מצב צפייה בהצעת המחיר המקורית - נתוני תחזית בלבד
          </div>
        ) : null}
        {project.status === "quote" ? (
          <div className="rounded-xl bg-sky-100 px-3 py-3 text-sm text-sky-950">
            הצעת מחיר — סימולציה. ההוצאות, ההכנסות ושיבוצי העובדים לא נכללים בדוחות ולא מופיעים ביומן.
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <StatCard
            label="מחיר סגירה"
            amount={figures.closing.gross}
            action={
              viewingQuote ? null : (
                <button type="button" className="text-[11px] font-medium text-primary" onClick={() => setEditOpen(true)}>
                  עריכה
                </button>
              )
            }
          />
          <StatCard label="הכנסות בפועל" amount={figures.income.gross} hint={balanceHint} />
          <StatCard label="הוצאות" amount={generalMoney.gross} />
          <StatCard label="הוצאות עובדים" amount={laborMoney.gross} />
          <StatCard
            label="עלות יום עבודה קבועה"
            amount={figures.allocated.gross}
            hint={`${daysLabel(figures.chargedDates.length)} · ${formatCurrency(dailyOverhead.gross)} ליום`}
          />
          <StatCard label="רווח נקי" amount={figures.profit.gross} tone="profit" />
          <StatCard
            label="אחוז רווח"
            amount={percent ?? 0}
            display={formatPercent(percent)}
            tone={percent == null ? "default" : "profit"}
          />
        </div>

        <div className="space-y-6">
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">הוצאות</h2>
              {viewingQuote ? null : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingExpense(null);
                    setLockKind(undefined);
                    setExpenseOpen(true);
                  }}
                >
                  <Plus />
                  הוצאה
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GENERAL_FILTERS.map((item) => (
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
            <ExpenseList
              expenses={generalRows}
              empty="אין הוצאות בקטגוריה הזו"
              readOnly={viewingQuote}
              onEdit={(expense) => {
                setLockKind(undefined);
                setEditingExpense(expense);
                setExpenseOpen(true);
              }}
              onDelete={setPendingDelete}
            />
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">עובדים</h2>
              {viewingQuote ? null : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingExpense(null);
                    setLockKind("labor");
                    setExpenseOpen(true);
                  }}
                >
                  <Plus />
                  עובד
                </Button>
              )}
            </div>
            <ExpenseList
              expenses={labor}
              empty="אין הוצאות עובדים"
              readOnly={viewingQuote}
              onEdit={(expense) => {
                setLockKind("labor");
                setEditingExpense(expense);
                setExpenseOpen(true);
              }}
              onDelete={setPendingDelete}
            />
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">תקבולים</h2>
              {viewingQuote ? null : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingReceipt(null);
                    setReceiptOpen(true);
                  }}
                >
                  <Plus />
                  תקבול
                </Button>
              )}
            </div>
            {receipts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
                עדיין לא נרשמו תקבולים מהלקוח
              </div>
            ) : (
              <>
                <ul className="space-y-2 md:hidden">
                  {receipts.map((receipt) => {
                    const money = expenseMoney({
                      id: receipt.id,
                      projectId: receipt.projectId,
                      kind: "other",
                      name: receipt.note,
                      quantity: 1,
                      unitPrice: receipt.amount,
                      includesVat: receipt.includesVat,
                      date: receipt.date,
                    });
                    return (
                      <li key={receipt.id} className="flex items-center gap-2 rounded-2xl border border-border bg-card p-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold tabular-nums">{formatCurrency(money.gross)}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatDate(receipt.date)}
                            {receipt.note ? ` · ${receipt.note}` : ""}
                          </p>
                        </div>
                        {viewingQuote ? null : (
                          <RowActions
                            onEdit={() => {
                              setEditingReceipt(receipt);
                              setReceiptOpen(true);
                            }}
                            onDelete={() => setPendingReceipt(receipt)}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/70 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-right font-medium">תאריך</th>
                        <th className="px-3 py-2 text-right font-medium">הערה</th>
                        <th className="px-3 py-2 text-right font-medium">סכום</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {receipts.map((receipt) => {
                        const money = expenseMoney({
                          id: receipt.id,
                          projectId: receipt.projectId,
                          kind: "other",
                          name: receipt.note,
                          quantity: 1,
                          unitPrice: receipt.amount,
                          includesVat: receipt.includesVat,
                          date: receipt.date,
                        });
                        return (
                          <tr key={receipt.id} className="border-t border-border">
                            <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(receipt.date)}</td>
                            <td className="px-3 py-2.5">{receipt.note || "—"}</td>
                            <td className="px-3 py-2.5 tabular-nums">{formatCurrency(money.gross)}</td>
                            <td className="px-3 py-2.5">
                              {viewingQuote ? null : (
                                <RowActions
                                  onEdit={() => {
                                    setEditingReceipt(receipt);
                                    setReceiptOpen(true);
                                  }}
                                  onDelete={() => setPendingReceipt(receipt)}
                                />
                              )}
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
        </div>

        {figures.skipped.length > 0 ? (
          <ul className="space-y-2">
            {figures.skipped.map((item) => {
              const other = state.projects.find((candidate) => candidate.id === item.projectId);
              return (
                <li key={item.date} className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">
                  <p>
                    ביום {formatDate(item.date)} לא נוספה עלות יום עבודה קבועה, כי באותו יום היא נוספה לפרויקט{" "}
                    {other?.name ?? "אחר"}.
                  </p>
                  {viewingQuote ? null : (
                    <button
                      type="button"
                      className="mt-1 font-medium text-primary"
                      onClick={() => setDayCharge({ date: item.date, projectId: project.id })}
                    >
                      רשום את העלות על הפרויקט הזה
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}

        <section className="space-y-2">
          <h2 className="text-sm font-bold">ימי עבודה בפרויקט</h2>
          <WorkDaysList entries={labor} projects={state.projects} />
        </section>

        <Lessons projectId={project.id} notes={viewingQuote && snapshot ? snapshot.notes : project.notes} readOnly={viewingQuote} />
      </PageBody>

      <ProjectDialog open={editOpen} onClose={() => setEditOpen(false)} onSave={saveProject} project={project} />
      <ExpenseDialog
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        expense={editingExpense}
        projectId={project.id}
        lockProject
        lockKind={lockKind}
      />
      <ReceiptDialog
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        projectId={project.id}
        receipt={editingReceipt}
        onSave={saveReceipt}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="מחיקת הוצאה"
        body={pendingDelete ? `למחוק את "${pendingDelete.name}"?` : ""}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) removeExpense(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(pendingReceipt)}
        title="מחיקת תקבול"
        body="למחוק את התקבול הזה?"
        onClose={() => setPendingReceipt(null)}
        onConfirm={() => {
          if (pendingReceipt) removeReceipt(pendingReceipt.id);
          setPendingReceipt(null);
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        title="מחיקת פרויקט"
        body="הפרויקט, ההוצאות והתקבולים שלו יימחקו. ימי עבודה במסגרייה לא יימחקו."
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          removeProject(project.id);
          router.push("/");
        }}
      />
      {viewingQuote ? null : (
        <div className="px-4 pb-4 md:mx-auto md:max-w-5xl md:px-6">
          <Button variant="ghost" className="text-destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            מחיקת פרויקט
          </Button>
        </div>
      )}
    </>
  );
}

function Back() {
  return (
    <Link
      href="/"
      aria-label="חזרה לפרויקטים"
      className="inline-flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-muted"
    >
      <ChevronRight className="size-5" />
    </Link>
  );
}

function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button size="icon-sm" variant="ghost" aria-label="עריכה" onClick={onEdit}>
        <Pencil />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="מחיקה" onClick={onDelete}>
        <Trash2 />
      </Button>
    </div>
  );
}

function ExpenseList({
  expenses,
  empty,
  readOnly,
  onEdit,
  onDelete,
}: {
  expenses: Expense[];
  empty: string;
  readOnly: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}) {
  if (expenses.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  }
  return (
    <>
      <ul className="space-y-2 md:hidden">
        {expenses.map((expense) => (
          <ExpenseCard
            key={expense.id}
            expense={expense}
            readOnly={readOnly}
            onEdit={() => onEdit(expense)}
            onDelete={() => onDelete(expense)}
          />
        ))}
      </ul>
      <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/70 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-right font-medium">תאריך</th>
              <th className="px-3 py-2 text-right font-medium">סוג</th>
              <th className="px-3 py-2 text-right font-medium">תיאור</th>
              <th className="px-3 py-2 text-right font-medium">כמות</th>
              <th className="px-3 py-2 text-right font-medium">סכום</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense) => {
              const money = expenseMoney(expense);
              return (
                <tr key={expense.id} className="border-t border-border">
                  <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(expense.date)}</td>
                  <td className="px-3 py-2.5">{KIND_LABEL[expense.kind]}</td>
                  <td className="px-3 py-2.5 font-medium">{expense.name}</td>
                  <td className="px-3 py-2.5 tabular-nums">{formatQty(expense.quantity)}</td>
                  <td className="px-3 py-2.5 tabular-nums">{formatCurrency(money.gross)}</td>
                  <td className="px-3 py-2.5">
                    {readOnly ? null : <RowActions onEdit={() => onEdit(expense)} onDelete={() => onDelete(expense)} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ExpenseCard({
  expense,
  onEdit,
  onDelete,
  readOnly = false,
}: {
  expense: Expense;
  onEdit: () => void;
  onDelete: () => void;
  readOnly?: boolean;
}) {
  const money = expenseMoney(expense);
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold">{expense.name}</p>
            <Badge tone="neutral">{KIND_LABEL[expense.kind]}</Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {formatDate(expense.date)} · {formatQty(expense.quantity)} ×{" "}
            {formatCurrency(grossOf(expense.unitPrice, expense.includesVat))}
          </p>
          <p className="mt-1 text-sm font-semibold tabular-nums">{formatCurrency(money.gross)}</p>
        </div>
        {readOnly ? null : <RowActions onEdit={onEdit} onDelete={onDelete} />}
      </div>
    </div>
  );
}

function Lessons({ projectId, notes, readOnly = false }: { projectId: string; notes: string; readOnly?: boolean }) {
  const { state, saveProject } = useStore();
  const [text, setText] = useState(notes);
  const [savedTick, setSavedTick] = useState(notes);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">מסקנות ולקחים</h2>
        <span className="text-[11px] text-muted-foreground">
          {readOnly ? "תצוגה בלבד" : text === savedTick ? "נשמר" : "לא נשמר"}
        </span>
      </div>
      <Textarea
        value={readOnly ? notes : text}
        readOnly={readOnly}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (readOnly) return;
          const project = state.projects.find((item) => item.id === projectId);
          if (!project) return;
          saveProject({ ...project, notes: text });
          setSavedTick(text);
        }}
        placeholder="תמחור לפעם הבאה, הערות לו״ז, ומה כדאי לזכור בסיום הפרויקט"
        className="min-h-28"
      />
    </section>
  );
}

function ReceiptDialog({
  open,
  onClose,
  projectId,
  receipt,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  receipt: Receipt | null;
  onSave: (receipt: Receipt) => void;
}) {
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO);
  const [note, setNote] = useState("");
  const [includesVat, setIncludesVat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseAmount(amount);

  useEffect(() => {
    if (!open) return;
    setAmount(receipt ? String(receipt.amount) : "");
    setIncludesVat(receipt?.includesVat ?? false);
    setDate(receipt?.date ?? todayISO());
    setNote(receipt?.note ?? "");
    setError(null);
  }, [open, receipt]);

  return (
    <Dialog open={open} onClose={onClose} title={receipt ? "עריכת תקבול" : "הוספת תקבול"}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!Number.isFinite(parsed) || parsed <= 0) {
            setError("הזינו סכום");
            return;
          }
          if (!date) {
            setError("בחרו תאריך");
            return;
          }
          onSave({
            id: receipt?.id ?? uid(),
            projectId,
            amount: parsed,
            includesVat,
            date,
            note: note.trim(),
          });
          onClose();
        }}
      >
        <Field label="סכום">
          <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
          <VatCheck checked={includesVat} onChange={setIncludesVat} />
          {Number.isFinite(parsed) && parsed > 0 ? (
            <p className="text-[11px] text-muted-foreground tabular-nums">
              סכום לחישוב {formatCurrency(grossOf(parsed, includesVat))}
            </p>
          ) : null}
        </Field>
        <Field label="תאריך">
          <HebrewDateField value={date} onChange={setDate} />
        </Field>
        <Field label="הערה">
          <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="מקדמה, תשלום שני..." />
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
