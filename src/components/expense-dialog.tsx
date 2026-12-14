"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/field";
import { HebrewDateField } from "@/components/hebrew-date-field";
import { HoursClock } from "@/components/hours-clock";
import { includesVatFromCheck, VatCheck } from "@/components/vat-check";
import { useStore } from "@/lib/store";
import { grossOf } from "@/lib/money";
import { KIND_LABEL, PAY_LABEL, type Expense, type ExpenseKind, type PayType } from "@/lib/types";
import { clockRangeHours, clockToHours, formatCurrency, formatQty, hoursToClock, normalizeName, parseAmount, todayISO, uid } from "@/lib/utils";

const KINDS: ExpenseKind[] = ["material", "labor", "fuel", "equipment", "other"];

interface FormState {
  kind: ExpenseKind;
  name: string;
  quantity: string;
  unitPrice: string;
  date: string;
  projectId: string;
  employeeId: string;
  newEmployee: boolean;
  newRole: string;
  payType: PayType;
  hours: string;
  fromTime: string;
  toTime: string;
  vatChecked: boolean;
}

function blank(opts: {
  projectId?: string | null;
  employeeId?: string;
  lockKind?: ExpenseKind;
}): FormState {
  return {
    kind: opts.lockKind ?? "material",
    name: "",
    quantity: "1",
    unitPrice: "",
    date: todayISO(),
    projectId: opts.projectId ?? "",
    employeeId: opts.employeeId ?? "",
    newEmployee: false,
    newRole: "",
    payType: "daily",
    hours: "",
    fromTime: "",
    toTime: "",
    vatChecked: false,
  };
}

export function ExpenseDialog({
  open,
  onClose,
  expense,
  projectId,
  lockProject = false,
  lockKind,
  employeeId,
}: {
  open: boolean;
  onClose: () => void;
  expense?: Expense | null;
  projectId?: string | null;
  lockProject?: boolean;
  lockKind?: ExpenseKind;
  employeeId?: string;
}) {
  const { state, saveExpense, saveEmployee } = useStore();
  const [form, setForm] = useState<FormState>(blank({}));
  const [error, setError] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [fromCatalog, setFromCatalog] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setFromCatalog(false);
    setListOpen(false);
    if (expense) {
      setForm({
        kind: expense.kind,
        name: expense.kind === "labor" ? "" : expense.name,
        quantity: String(expense.quantity),
        unitPrice: String(expense.unitPrice),
        date: expense.date,
        projectId: expense.projectId ?? "",
        employeeId: expense.employeeId ?? "",
        newEmployee: false,
        newRole: "",
        payType: expense.payType ?? "daily",
        hours: expense.kind === "labor" ? hoursToClock(expense.hours) : "",
        fromTime: expense.fromTime ?? "",
        toTime: expense.toTime ?? "",
        vatChecked: expense.kind === "labor" ? !expense.includesVat : expense.includesVat,
      });
      return;
    }
    const next = blank({ projectId, employeeId, lockKind });
    if (employeeId) {
      const employee = state.employees.find((item) => item.id === employeeId);
      if (employee) {
        next.kind = "labor";
        next.employeeId = employee.id;
        next.payType = employee.payType;
        next.unitPrice = String(employee.rate);
        next.vatChecked = !employee.includesVat;
      }
    }
    setForm(next);
    // Employees are read only when the dialog opens, so typing is not reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense, projectId, employeeId, lockKind]);

  const quantity = parseAmount(form.quantity);
  const unitPrice = parseAmount(form.unitPrice);
  const query = form.name.trim();
  const suggestions = useMemo(() => {
    const q = query.toLowerCase();
    return state.materials
      .filter((item) => !q || item.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, state.materials]);

  const exactMaterial = state.materials.find((item) => normalizeName(item.name) === normalizeName(form.name));

  function pickEmployee(id: string) {
    if (id === "new") {
      setForm((current) => ({ ...current, newEmployee: true, employeeId: "", name: "" }));
      return;
    }
    const employee = state.employees.find((item) => item.id === id);
    setForm((current) => ({
      ...current,
      newEmployee: false,
      employeeId: id,
      payType: employee?.payType ?? current.payType,
      unitPrice: employee ? String(employee.rate) : current.unitPrice,
      vatChecked: employee ? !employee.includesVat : false,
    }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const qty = parseAmount(form.quantity);
    const price = parseAmount(form.unitPrice);
    const parsedHours =
      form.kind === "labor" && form.payType === "hourly"
        ? clockRangeHours(form.fromTime, form.toTime)
        : clockToHours(form.hours);
    if (!form.date) {
      setError("בחרו תאריך");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError("הזינו מחיר");
      return;
    }
    if ((form.kind !== "labor" || form.payType === "daily" || form.payType === "hourly") && (!Number.isFinite(qty) || qty <= 0)) {
      setError("הכמות צריכה להיות גדולה מאפס");
      return;
    }

    let chosenProject: string | null = lockProject ? (projectId ?? null) : form.projectId || null;
    if (form.kind !== "labor" && !chosenProject) {
      setError("בחרו פרויקט");
      return;
    }

    let name = normalizeName(form.name);
    let linkedEmployee = form.employeeId;

    if (form.kind === "labor") {
      if (form.newEmployee) {
        if (!name) {
          setError("הזינו שם עובד");
          return;
        }
        linkedEmployee = uid();
        saveEmployee({
          id: linkedEmployee,
          name,
          role: form.newRole.trim(),
          payType: form.payType,
          rate: price,
          includesVat: includesVatFromCheck(form.vatChecked, true),
        });
      } else {
        const employee = state.employees.find((item) => item.id === form.employeeId);
        if (!employee) {
          setError("בחרו עובד");
          return;
        }
        name = employee.name;
        linkedEmployee = employee.id;
      }
    } else if (form.kind === "fuel") {
      name = "דלק";
    } else if (!name) {
      setError(form.kind === "material" ? "הזינו שם חומר" : "הזינו תיאור");
      return;
    }

    let quantity = qty;
    let payType = form.payType;
    let hours: number | undefined;
    if (form.kind === "labor") {
      payType = form.payType;
      quantity = qty;
      hours = Number.isFinite(parsedHours) ? parsedHours : undefined;
    }

    saveExpense({
      id: expense?.id ?? uid(),
      projectId: chosenProject,
      kind: form.kind,
      name,
      quantity,
      unitPrice: price,
      includesVat: includesVatFromCheck(form.vatChecked, form.kind === "labor"),
      date: form.date,
      employeeId: form.kind === "labor" ? linkedEmployee : undefined,
      payType: form.kind === "labor" ? payType : undefined,
      hours: form.kind === "labor" ? hours : undefined,
      fromTime: form.kind === "labor" && form.payType === "hourly" && hours ? form.fromTime : undefined,
      toTime: form.kind === "labor" && form.payType === "hourly" && hours ? form.toTime : undefined,
    });
    onClose();
  }

  const hourly = form.kind === "labor" && form.payType === "hourly";
  const clockHours = hourly ? clockRangeHours(form.fromTime, form.toTime) : clockToHours(form.hours);
  const qtyLabel = form.kind === "labor" && !hourly ? "מספר ימים" : "כמות";
  const priceLabel = form.kind === "labor" ? (hourly ? "תעריף לשעה" : "תעריף ליום") : "מחיר ליחידה";
  const lineIncludesVat = includesVatFromCheck(form.vatChecked, form.kind === "labor");
  const lineQty = hourly && Number.isFinite(clockHours) ? quantity * clockHours : quantity;
  const lineTotal =
    Number.isFinite(lineQty) && Number.isFinite(unitPrice) && lineQty > 0 && unitPrice > 0
      ? grossOf(lineQty * unitPrice, lineIncludesVat)
      : null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={expense ? "עריכת הוצאה" : "הוספת הוצאה"}
      description="הכמות מתחילה ב-1, והסכום מחושב אוטומטית"
    >
      <form onSubmit={submit} className="space-y-3">
        {!lockProject ? (
          <Field label="שיוך">
            <NativeSelect
              value={form.projectId}
              onChange={(event) => setForm((current) => ({ ...current, projectId: event.target.value }))}
            >
              <option value="">מסגרייה — ללא פרויקט</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}

        {lockKind ? null : (
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={form.kind === kind}
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    kind,
                    quantity: "1",
                    hours: "",
                    fromTime: "",
                    toTime: "",
                    vatChecked: false,
                    name: kind === "labor" || current.kind === "labor" ? "" : current.name,
                    newEmployee: kind === "labor" ? current.newEmployee : false,
                  }))
                }
                className={
                  form.kind === kind
                    ? "rounded-xl border border-primary bg-primary/10 px-3 py-2 text-sm font-medium text-primary"
                    : "rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
                }
              >
                {KIND_LABEL[kind]}
              </button>
            ))}
          </div>
        )}

        {form.kind === "labor" ? (
          <>
            <Field label="עובד">
              <NativeSelect
                value={form.newEmployee ? "new" : form.employeeId}
                onChange={(event) => pickEmployee(event.target.value)}
              >
                <option value="">בחירת עובד</option>
                {state.employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                    {employee.role ? ` · ${employee.role}` : ""}
                  </option>
                ))}
                {form.employeeId && !state.employees.some((employee) => employee.id === form.employeeId) ? (
                  <option value={form.employeeId}>{expense?.name ?? "עובד"}</option>
                ) : null}
                <option value="new">＋ עובד חדש</option>
              </NativeSelect>
            </Field>
            {form.newEmployee ? (
              <div className="grid grid-cols-2 gap-2">
                <Field label="שם">
                  <Input
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder="שם העובד"
                  />
                </Field>
                <Field label="תפקיד">
                  <Input
                    value={form.newRole}
                    onChange={(event) => setForm((current) => ({ ...current, newRole: event.target.value }))}
                    placeholder="מסגר, רתך, עוזר"
                  />
                </Field>
              </div>
            ) : null}
            <Field label="סוג העסקה">
              <div className="grid grid-cols-2 gap-2">
                {(["hourly", "daily"] as PayType[]).map((payType) => (
                  <button
                    key={payType}
                    type="button"
                    aria-pressed={form.payType === payType}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        payType,
                        quantity: payType === "daily" ? "1" : current.quantity || "1",
                      }))
                    }
                    className={
                      form.payType === payType
                        ? "rounded-xl border border-primary bg-primary/10 px-3 py-2 text-sm font-medium text-primary"
                        : "rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-muted-foreground"
                    }
                  >
                    {PAY_LABEL[payType]}
                  </button>
                ))}
              </div>
            </Field>
          </>
        ) : form.kind === "fuel" ? null : (
          <Field label={form.kind === "material" ? "שם החומר" : "שם / תיאור"}>
            <div className="relative">
              <Input
                value={form.name}
                autoComplete="off"
                placeholder={
                  form.kind === "material"
                    ? "ברזל, פאנלים, ברגים, פלטות"
                    : form.kind === "equipment"
                      ? "מנוף, במה, הובלה"
                      : "תיאור ההוצאה"
                }
                onFocus={() => setListOpen(form.kind === "material")}
                onBlur={() => setTimeout(() => setListOpen(false), 120)}
                onChange={(event) => {
                  setFromCatalog(false);
                  setForm((current) => ({ ...current, name: event.target.value }));
                  setListOpen(form.kind === "material");
                }}
              />
              {form.kind === "material" && listOpen && suggestions.length > 0 ? (
                <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-xl bg-popover p-1 shadow-lg ring-1 ring-foreground/10">
                  {suggestions.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-sm hover:bg-secondary"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setForm((current) => ({
                            ...current,
                            name: item.name,
                            unitPrice: String(item.lastUnitPrice),
                            vatChecked: item.includesVat,
                          }));
                          setFromCatalog(true);
                          setListOpen(false);
                        }}
                      >
                        <span>{item.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatCurrency(item.lastUnitPrice)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {form.kind === "material" && fromCatalog ? (
              <p className="text-[11px] text-muted-foreground">המחיר נלקח מהפעם הקודמת וניתן לעריכה</p>
            ) : null}
            {form.kind === "material" && query && !exactMaterial ? (
              <p className="text-[11px] text-muted-foreground">חומר חדש יישמר בקטלוג יחד עם המחיר</p>
            ) : null}
          </Field>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Field label={qtyLabel}>
            <Input
              inputMode="decimal"
              value={form.quantity}
              onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
            />
          </Field>
          <Field label={priceLabel}>
            <Input
              inputMode="decimal"
              value={form.unitPrice}
              onChange={(event) => {
                setFromCatalog(false);
                setForm((current) => ({ ...current, unitPrice: event.target.value }));
              }}
              placeholder="0"
            />
            <VatCheck
              labor={form.kind === "labor"}
              checked={form.vatChecked}
              onChange={(vatChecked) => setForm((current) => ({ ...current, vatChecked }))}
            />
          </Field>
        </div>

        {form.kind === "labor" && hourly ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="משעה">
              <HoursClock
                value={form.fromTime}
                onChange={(fromTime) => setForm((current) => ({ ...current, fromTime }))}
              />
            </Field>
            <Field label="עד שעה">
              <HoursClock
                value={form.toTime}
                onChange={(toTime) => setForm((current) => ({ ...current, toTime }))}
              />
            </Field>
            <p className="col-span-2 text-[11px] text-muted-foreground">
              לא חובה. אם ממלאים משעה עד שעה, הסכום הוא כמות × שעות × תעריף.
              {Number.isFinite(clockHours) ? ` משך ${formatQty(clockHours)} שעות.` : ""}
            </p>
          </div>
        ) : form.kind === "labor" ? (
          <Field label="שעות עבודה">
            <HoursClock
              value={form.hours}
              onChange={(hours) => setForm((current) => ({ ...current, hours }))}
            />
            <p className="text-[11px] text-muted-foreground">לא חובה ביום עבודה רגיל. נפתח שעון.</p>
          </Field>
        ) : null}

        {lineTotal != null ? (
          <p className="text-sm font-semibold tabular-nums">סה״כ {formatCurrency(lineTotal)}</p>
        ) : null}

        <Field label="תאריך">
          <HebrewDateField
            value={form.date}
            onChange={(date) => setForm((current) => ({ ...current, date }))}
          />
        </Field>

        {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="submit">{expense ? "שמירת שינויים" : "הוספה"}</Button>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
