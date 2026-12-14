"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { normalizeName } from "./utils";
import { normalizeState, seedState, STORAGE_KEY } from "./seed";
import { normalizeWorkDays, overheadSummary, profitPercent, projectFigures } from "./calc";
import type { AppState, CalendarEvent, DayCharge, Employee, Expense, FixedExpense, Material, Project, Receipt } from "./types";
import { addMoney } from "./money";

interface StoreValue {
  ready: boolean;
  state: AppState;
  saveProject: (project: Project) => void;
  removeProject: (id: string) => void;
  saveExpense: (expense: Expense) => void;
  removeExpense: (id: string) => void;
  saveReceipt: (receipt: Receipt) => void;
  removeReceipt: (id: string) => void;
  saveEmployee: (employee: Employee) => void;
  removeEmployee: (id: string) => void;
  saveFixed: (item: FixedExpense) => void;
  removeFixed: (id: string) => void;
  saveCalendarEvent: (event: CalendarEvent) => void;
  removeCalendarEvent: (id: string) => void;
  setWorkDays: (days: number) => void;
  setDayCharge: (charge: DayCharge) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

const EMPTY: AppState = {
  projects: [],
  expenses: [],
  receipts: [],
  materials: [],
  employees: [],
  fixedExpenses: [],
  calendarEvents: [],
  workDays: 22,
  dayCharges: [],
};

function upsert<T extends { id: string }>(list: T[], item: T, prepend: boolean) {
  const exists = list.some((row) => row.id === item.id);
  if (exists) return list.map((row) => (row.id === item.id ? item : row));
  return prepend ? [item, ...list] : [...list, item];
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setState(normalizeState(JSON.parse(raw)));
        setReady(true);
        return;
      } catch {
        /* keep going and seed */
      }
    }
    setState(seedState());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [ready, state]);

  const api = useMemo<Omit<StoreValue, "ready" | "state">>(() => {
    return {
      saveProject(project) {
        setState((prev) => {
          const previous = prev.projects.find((item) => item.id === project.id);
          let next = project;
          if (previous?.quoteSnapshot && !next.quoteSnapshot) {
            next = { ...next, quoteSnapshot: previous.quoteSnapshot };
          }
          if (previous && previous.status === "quote" && project.status !== "quote" && !previous.quoteSnapshot) {
            const overhead = overheadSummary(prev.fixedExpenses, prev.workDays);
            const figures = projectFigures(previous, prev.expenses, prev.receipts, overhead.daily);
            const spent = addMoney(figures.direct, figures.allocated).gross;
            next = {
              ...next,
              quoteSnapshot: {
                capturedAt: new Date().toISOString(),
                closingAmount: previous.closingAmount,
                closingIncludesVat: previous.closingIncludesVat,
                notes: previous.notes,
                expenses: prev.expenses
                  .filter((expense) => expense.projectId === project.id)
                  .map((expense) => ({ ...expense })),
                receipts: prev.receipts
                  .filter((receipt) => receipt.projectId === project.id)
                  .map((receipt) => ({ ...receipt })),
                workDays: overhead.workDays,
                daily: overhead.daily,
                profitPercent: profitPercent(figures.closing.gross, spent),
              },
            };
          }
          return { ...prev, projects: upsert(prev.projects, next, true) };
        });
      },
      removeProject(id) {
        setState((prev) => ({
          ...prev,
          projects: prev.projects.filter((project) => project.id !== id),
          expenses: prev.expenses.filter((expense) => expense.projectId !== id),
          receipts: prev.receipts.filter((receipt) => receipt.projectId !== id),
          calendarEvents: (prev.calendarEvents ?? []).filter((event) => event.projectId !== id),
        }));
      },
      saveExpense(expense) {
        setState((prev) => {
          const expenses = upsert(prev.expenses, expense, true);
          let materials = prev.materials;
          if (expense.kind === "material" && expense.name.trim()) {
            const name = normalizeName(expense.name);
            const idx = materials.findIndex((item) => normalizeName(item.name) === name);
            const material: Material = {
              id: idx >= 0 ? materials[idx].id : crypto.randomUUID(),
              name,
              lastUnitPrice: expense.unitPrice,
              includesVat: expense.includesVat,
            };
            materials =
              idx >= 0
                ? materials.map((item, index) => (index === idx ? material : item))
                : [...materials, material].sort((a, b) => a.name.localeCompare(b.name, "he"));
          }
          let employees = prev.employees;
          if (expense.kind === "labor" && expense.employeeId) {
            const related = expenses.filter(
              (row) => row.kind === "labor" && row.employeeId === expense.employeeId,
            );
            const latest = related.reduce((best, row) => (row.date >= best.date ? row : best));
            if (latest.id === expense.id) {
              employees = employees.map((employee) =>
                employee.id === expense.employeeId
                  ? {
                      ...employee,
                      payType: expense.payType ?? employee.payType,
                      rate: expense.unitPrice,
                      includesVat: expense.includesVat,
                    }
                  : employee,
              );
            }
          }
          return { ...prev, expenses, materials, employees };
        });
      },
      removeExpense(id) {
        setState((prev) => ({ ...prev, expenses: prev.expenses.filter((expense) => expense.id !== id) }));
      },
      saveReceipt(receipt) {
        setState((prev) => ({ ...prev, receipts: upsert(prev.receipts, receipt, true) }));
      },
      removeReceipt(id) {
        setState((prev) => ({ ...prev, receipts: prev.receipts.filter((receipt) => receipt.id !== id) }));
      },
      saveEmployee(employee) {
        setState((prev) => ({
          ...prev,
          employees: upsert(prev.employees, { ...employee, name: normalizeName(employee.name) }, true),
        }));
      },
      removeEmployee(id) {
        setState((prev) => ({ ...prev, employees: prev.employees.filter((employee) => employee.id !== id) }));
      },
      saveFixed(item) {
        setState((prev) => ({ ...prev, fixedExpenses: upsert(prev.fixedExpenses, item, true) }));
      },
      removeFixed(id) {
        setState((prev) => ({
          ...prev,
          fixedExpenses: prev.fixedExpenses.filter((item) => item.id !== id),
        }));
      },
      saveCalendarEvent(event) {
        setState((prev) => ({ ...prev, calendarEvents: upsert(prev.calendarEvents ?? [], event, true) }));
      },
      removeCalendarEvent(id) {
        setState((prev) => ({
          ...prev,
          calendarEvents: (prev.calendarEvents ?? []).filter((event) => event.id !== id),
        }));
      },
      setWorkDays(days) {
        setState((prev) => ({ ...prev, workDays: normalizeWorkDays(days) }));
      },
      setDayCharge(charge) {
        setState((prev) => {
          const rest = (prev.dayCharges ?? []).filter((item) => item.date !== charge.date);
          return { ...prev, dayCharges: [...rest, charge] };
        });
      },
    };
  }, []);

  const value = useMemo<StoreValue>(() => ({ ready, state, ...api }), [api, ready, state]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used within StoreProvider");
  return value;
}
