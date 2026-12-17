"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Plus, Search } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { WorkDaysList } from "@/components/workdays-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/field";
import { StatCard } from "@/components/stat-card";
import { includesVatFromCheck, VatCheck } from "@/components/vat-check";
import { expenseMoney } from "@/lib/calc";
import { grossOf, sumMoney } from "@/lib/money";
import { useStore } from "@/lib/store";
import { PAY_LABEL, type Employee, type PayType } from "@/lib/types";
import { formatCurrency, parseAmount, uid } from "@/lib/utils";

export function EmployeesView() {
  const { ready, state, saveEmployee } = useStore();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("");

  const employees = state.employees.filter((employee) => {
    const hay = `${employee.name} ${employee.role}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });

  const journal = useMemo(() => {
    if (!projectId) return [];
    return state.expenses.filter(
      (expense) =>
        expense.kind === "labor" &&
        expense.projectId === projectId &&
        state.projects.find((project) => project.id === projectId)?.status !== "quote",
    );
  }, [projectId, state.expenses, state.projects]);

  if (!ready) {
    return (
      <>
        <PageHeader title="עובדים" />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="עובדים ויומן נוכחות"
        subtitle={`${state.employees.length} עובדים`}
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus />
            עובד
          </Button>
        }
      />
      <PageBody>
        <StatCard
          label="סה״כ שכר עובדים"
          amount={sumMoney(
            state.expenses
              .filter((expense) => {
                if (expense.kind !== "labor") return false;
                if (!expense.projectId) return true;
                return state.projects.find((project) => project.id === expense.projectId)?.status !== "quote";
              })
              .map(expenseMoney),
          ).gross}
        />
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="חיפוש לפי שם או תפקיד"
            className="pr-9"
          />
        </div>

        {employees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            {state.employees.length === 0 ? "אין עובדים עדיין" : "לא נמצאו עובדים"}
          </div>
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {employees.map((employee) => (
                <li key={employee.id}>
                  <EmployeeRow employee={employee} />
                </li>
              ))}
            </ul>
            <div className="hidden overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/70 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-right font-medium">שם</th>
                    <th className="px-3 py-2 text-right font-medium">תפקיד</th>
                    <th className="px-3 py-2 text-right font-medium">העסקה</th>
                    <th className="px-3 py-2 text-right font-medium">תעריף</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((employee) => (
                    <tr key={employee.id} className="border-t border-border hover:bg-secondary/40">
                      <td className="px-3 py-3 font-medium">
                        <Link href={`/employees/${employee.id}`}>{employee.name}</Link>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{employee.role || "—"}</td>
                      <td className="px-3 py-3">{PAY_LABEL[employee.payType]}</td>
                      <td className="px-3 py-3 tabular-nums">
                        {formatCurrency(grossOf(employee.rate, employee.includesVat))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <section className="space-y-2">
          <h2 className="text-sm font-bold">מבט לפי פרויקט</h2>
          <p className="text-xs text-muted-foreground">בחרו פרויקט כדי לראות כמה ימי עבודה היו, ומי עבד בכל יום.</p>
          <NativeSelect value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            <option value="">בחרו פרויקט</option>
            {state.projects
              .filter((project) => project.status !== "quote")
              .map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </NativeSelect>
          {projectId ? <WorkDaysList entries={journal} projects={state.projects} /> : null}
        </section>
      </PageBody>
      <EmployeeDialog open={open} onClose={() => setOpen(false)} onSave={saveEmployee} />
    </>
  );
}

function EmployeeRow({ employee }: { employee: Employee }) {
  return (
    <Link
      href={`/employees/${employee.id}`}
      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 hover:bg-secondary/40"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{employee.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{employee.role || "ללא תפקיד"}</p>
        <div className="mt-1.5 flex items-center gap-2 text-[11px]">
          <Badge tone="primary">{PAY_LABEL[employee.payType]}</Badge>
          <span className="font-medium tabular-nums">
            {formatCurrency(grossOf(employee.rate, employee.includesVat))}
          </span>
        </div>
      </div>
      <ChevronLeft className="size-4 text-muted-foreground" />
    </Link>
  );
}

export function EmployeeDialog({
  open,
  onClose,
  onSave,
  employee,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (employee: Employee) => void;
  employee?: Employee | null;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [payType, setPayType] = useState<PayType>("daily");
  const [rate, setRate] = useState("");
  const [addVat, setAddVat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = parseAmount(rate);

  useEffect(() => {
    if (!open) return;
    setName(employee?.name ?? "");
    setRole(employee?.role ?? "");
    setPayType(employee?.payType ?? "daily");
    setRate(employee ? String(employee.rate) : "");
    setAddVat(employee ? !employee.includesVat : false);
    setError(null);
  }, [open, employee]);

  return (
    <Dialog open={open} onClose={onClose} title={employee ? "עריכת עובד" : "עובד חדש"}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setError("הזינו שם");
            return;
          }
          if (!Number.isFinite(parsed) || parsed < 0) {
            setError("הזינו תעריף");
            return;
          }
          onSave({
            id: employee?.id ?? uid(),
            name: name.trim(),
            role: role.trim(),
            payType,
            rate: parsed,
            includesVat: includesVatFromCheck(addVat, true),
          });
          onClose();
        }}
      >
        <Field label="שם">
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="תפקיד">
          <Input
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder="מסגר, רתך, עוזר"
          />
        </Field>
        <Field label="סוג העסקה">
          <div className="grid grid-cols-2 gap-2">
            {(["hourly", "daily"] as PayType[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setPayType(value)}
                className={
                  payType === value
                    ? "rounded-xl border border-primary bg-primary/10 px-3 py-2 text-sm font-medium text-primary"
                    : "rounded-xl border border-border px-3 py-2 text-sm font-medium text-muted-foreground"
                }
              >
                {PAY_LABEL[value]}
              </button>
            ))}
          </div>
        </Field>
        <Field label={payType === "hourly" ? "תעריף לשעה" : "תעריף ליום"}>
          <Input inputMode="decimal" value={rate} onChange={(event) => setRate(event.target.value)} placeholder="0" />
          <VatCheck labor checked={addVat} onChange={setAddVat} />
          {Number.isFinite(parsed) && parsed > 0 ? (
            <p className="text-[11px] text-muted-foreground tabular-nums">
              סכום לחישוב {formatCurrency(grossOf(parsed, includesVatFromCheck(addVat, true)))}
            </p>
          ) : null}
        </Field>
        <p className="text-[11px] text-muted-foreground">התעריף ישמש כברירת מחדל בפעם הבאה. ימים קודמים לא משתנים.</p>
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
