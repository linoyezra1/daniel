"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { ExpenseDialog } from "@/components/expense-dialog";
import { EmployeeDialog } from "@/components/employees/employees-view";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { employeeWork, expenseMoney } from "@/lib/calc";
import { grossOf } from "@/lib/money";
import { useStore } from "@/lib/store";
import { PAY_LABEL, type Expense } from "@/lib/types";
import { formatCurrency, formatDate, formatQty } from "@/lib/utils";

export function EmployeeDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { ready, state, saveEmployee, removeEmployee, removeExpense } = useStore();
  const [editOpen, setEditOpen] = useState(false);
  const [workOpen, setWorkOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<Expense | null>(null);
  const [pendingWork, setPendingWork] = useState<Expense | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const employee = state.employees.find((item) => item.id === id);

  if (!ready) {
    return (
      <>
        <PageHeader title="עובד" back={<Back />} />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  if (!employee) {
    return (
      <>
        <PageHeader title="עובד" back={<Back />} />
        <PageBody>
          <p className="text-sm text-muted-foreground">העובד לא נמצא.</p>
        </PageBody>
      </>
    );
  }

  const report = employeeWork(employee.id, state.expenses, state.projects);
  const workshop = report.groups.find((group) => group.projectId === null);

  return (
    <>
      <PageHeader
        title={employee.name}
        subtitle={employee.role || "ללא תפקיד"}
        back={<Back />}
        action={
          <Button
            onClick={() => {
              setEditingWork(null);
              setWorkOpen(true);
            }}
          >
            <Plus />
            יום עבודה
          </Button>
        }
      />
      <PageBody>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="w-full rounded-2xl border border-border bg-card p-3 text-right hover:bg-secondary/40"
        >
          <p className="text-xs text-muted-foreground">תעריף ברירת מחדל · לחצו לעריכה</p>
          <p className="mt-1 text-sm font-semibold">
            {PAY_LABEL[employee.payType]} · {formatCurrency(grossOf(employee.rate, employee.includesVat))}
          </p>
        </button>

        <section className="space-y-2">
          <h2 className="text-sm font-bold">פילוח לפי פרויקטים</h2>
          {report.groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              אין עדיין ימי עבודה לעובד הזה
            </div>
          ) : (
            <ul className="space-y-2">
              {report.groups.map((group) => (
                <li key={group.projectId ?? "shop"} className="rounded-2xl border border-border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{group.projectName}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {group.dates} ימי נוכחות
                        {group.days ? ` · ${formatQty(group.days)} ימיות` : ""}
                        {group.hours ? ` · ${formatQty(group.hours)} שעות` : ""}
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold tabular-nums">{formatCurrency(group.money.gross)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {workshop ? (
            <p className="text-xs text-muted-foreground">
              במסגרייה, בלי שיוך לפרויקט: {workshop.dates === 1 ? "יום אחד" : `${workshop.dates} ימים`}.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">אין ימי עבודה כלליים במסגרייה בלי שיוך לפרויקט.</p>
          )}
        </section>

        <section className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-bold">היסטוריית עבודה</h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              סה״כ {formatCurrency(report.total.gross)}
            </p>
          </div>
          {report.rows.length === 0 ? null : (
            <>
              <ul className="space-y-2 md:hidden">
                {report.rows.map((row) => {
                  const money = expenseMoney(row);
                  const projectName = row.projectId
                    ? (state.projects.find((project) => project.id === row.projectId)?.name ?? "פרויקט")
                    : "מסגרייה";
                  return (
                    <li key={row.id} className="rounded-2xl border border-border bg-card p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium">{formatDate(row.date)}</p>
                          <p className="text-xs text-muted-foreground">
                            {projectName} · {row.payType === "hourly" ? `${formatQty(row.quantity)} שעות` : `${formatQty(row.quantity)} ימים`}
                          </p>
                        </div>
                      <p className="font-semibold tabular-nums">{formatCurrency(money.gross)}</p>
                    </div>
                    <WorkActions
                      onEdit={() => {
                        setEditingWork(row);
                        setWorkOpen(true);
                      }}
                      onDelete={() => setPendingWork(row)}
                    />
                  </li>
                  );
                })}
              </ul>
              <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
                <table className="w-full text-sm">
                  <thead className="bg-muted/70 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-right font-medium">תאריך</th>
                      <th className="px-3 py-2 text-right font-medium">פרויקט</th>
                      <th className="px-3 py-2 text-right font-medium">כמות</th>
                      <th className="px-3 py-2 text-right font-medium">סכום</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((row) => {
                      const money = expenseMoney(row);
                      const projectName = row.projectId
                        ? (state.projects.find((project) => project.id === row.projectId)?.name ?? "פרויקט")
                        : "מסגרייה";
                      return (
                        <tr key={row.id} className="border-t border-border">
                          <td className="px-3 py-2.5">{formatDate(row.date)}</td>
                          <td className="px-3 py-2.5">{projectName}</td>
                          <td className="px-3 py-2.5">
                            {row.payType === "hourly"
                              ? `${formatQty(row.quantity)} שעות`
                              : `${formatQty(row.quantity)} ימים`}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">{formatCurrency(money.gross)}</td>
                          <td className="px-3 py-2.5">
                            <WorkActions
                              onEdit={() => {
                                setEditingWork(row);
                                setWorkOpen(true);
                              }}
                              onDelete={() => setPendingWork(row)}
                            />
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

        <Button variant="ghost" className="text-destructive" onClick={() => setDeleteOpen(true)}>
          <Trash2 />
          מחיקת עובד
        </Button>
      </PageBody>

      <EmployeeDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={saveEmployee}
        employee={employee}
      />
      <ExpenseDialog
        open={workOpen}
        onClose={() => setWorkOpen(false)}
        expense={editingWork}
        lockKind="labor"
        employeeId={employee.id}
      />
      <ConfirmDialog
        open={Boolean(pendingWork)}
        title="מחיקת יום עבודה"
        body="למחוק את יום העבודה הזה?"
        onClose={() => setPendingWork(null)}
        onConfirm={() => {
          if (pendingWork) removeExpense(pendingWork.id);
          setPendingWork(null);
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        title="מחיקת עובד"
        body="העובד יוסר מהרשימה. ימי העבודה שכבר נרשמו יישארו בפרויקטים."
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          removeEmployee(employee.id);
          router.push("/employees");
        }}
      />
    </>
  );
}

function WorkActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="mt-2 flex gap-1 md:mt-0">
      <Button size="icon-sm" variant="ghost" aria-label="עריכה" onClick={onEdit}>
        <Pencil />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="מחיקה" onClick={onDelete}>
        <Trash2 />
      </Button>
    </div>
  );
}

function Back() {
  return (
    <Link
      href="/employees"
      aria-label="חזרה לעובדים"
      className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted"
    >
      <ChevronRight className="size-5" />
    </Link>
  );
}
