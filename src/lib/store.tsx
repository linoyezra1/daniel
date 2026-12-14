"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { overheadSummary, profitPercent, projectFigures } from "./calc";
import type { AppState, CalendarEvent, DayCharge, Employee, Expense, FixedExpense, Project, Receipt } from "./types";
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

async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    throw new Error(`${method} ${path} failed`);
  }
  return response.json() as Promise<T>;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  const queueRef = useRef(Promise.resolve());
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/state")
      .then((response) => {
        if (!response.ok) throw new Error("failed to load");
        return response.json() as Promise<AppState>;
      })
      .then((next) => {
        if (!cancelled) {
          setState({
            ...EMPTY,
            ...next,
            calendarEvents: next.calendarEvents ?? [],
            dayCharges: next.dayCharges ?? [],
            workDays: next.workDays || 22,
          });
        }
      })
      .catch((error) => {
        console.error(error);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const apiFns = useMemo<Omit<StoreValue, "ready" | "state">>(() => {
    const run = (work: () => Promise<void>) => {
      queueRef.current = queueRef.current.then(work).catch((error) => console.error(error));
    };
    const apply = (payload: { state?: AppState }) => {
      if (payload.state) setState(payload.state);
    };
    const current = () => stateRef.current;

    return {
      saveProject(project) {
        run(async () => {
          const snapshot = current();
          let next = project;
          const previous = snapshot.projects.find((item) => item.id === project.id);
          if (previous?.quoteSnapshot && !next.quoteSnapshot) {
            next = { ...next, quoteSnapshot: previous.quoteSnapshot };
          }
          if (previous && previous.status === "quote" && project.status !== "quote" && !previous.quoteSnapshot) {
            const overhead = overheadSummary(snapshot.fixedExpenses, snapshot.workDays);
            const figures = projectFigures(previous, snapshot.expenses, snapshot.receipts, overhead.daily);
            const spent = addMoney(figures.direct, figures.allocated).gross;
            next = {
              ...next,
              quoteSnapshot: {
                capturedAt: new Date().toISOString(),
                closingAmount: previous.closingAmount,
                closingIncludesVat: previous.closingIncludesVat,
                notes: previous.notes,
                expenses: snapshot.expenses
                  .filter((expense) => expense.projectId === project.id)
                  .map((expense) => ({ ...expense })),
                receipts: snapshot.receipts
                  .filter((receipt) => receipt.projectId === project.id)
                  .map((receipt) => ({ ...receipt })),
                workDays: overhead.workDays,
                daily: overhead.daily,
                profitPercent: profitPercent(figures.closing.gross, spent),
              },
            };
          }
          const exists = snapshot.projects.some((item) => item.id === project.id);
          apply(
            await api(exists ? `/api/projects/${project.id}` : "/api/projects", exists ? "PATCH" : "POST", next),
          );
        });
      },
      removeProject(id) {
        run(async () => apply(await api(`/api/projects/${id}`, "DELETE")));
      },
      saveExpense(expense) {
        run(async () => {
          const exists = current().expenses.some((item) => item.id === expense.id);
          apply(
            await api(exists ? `/api/expenses/${expense.id}` : "/api/expenses", exists ? "PATCH" : "POST", expense),
          );
        });
      },
      removeExpense(id) {
        run(async () => apply(await api(`/api/expenses/${id}`, "DELETE")));
      },
      saveReceipt(receipt) {
        run(async () => {
          const exists = current().receipts.some((item) => item.id === receipt.id);
          apply(
            await api(exists ? `/api/receipts/${receipt.id}` : "/api/receipts", exists ? "PATCH" : "POST", receipt),
          );
        });
      },
      removeReceipt(id) {
        run(async () => apply(await api(`/api/receipts/${id}`, "DELETE")));
      },
      saveEmployee(employee) {
        run(async () => {
          const exists = current().employees.some((item) => item.id === employee.id);
          apply(
            await api(exists ? `/api/employees/${employee.id}` : "/api/employees", exists ? "PATCH" : "POST", employee),
          );
        });
      },
      removeEmployee(id) {
        run(async () => apply(await api(`/api/employees/${id}`, "DELETE")));
      },
      saveFixed(item) {
        run(async () => {
          const exists = current().fixedExpenses.some((row) => row.id === item.id);
          apply(
            await api(exists ? `/api/fixed-expenses/${item.id}` : "/api/fixed-expenses", exists ? "PATCH" : "POST", item),
          );
        });
      },
      removeFixed(id) {
        run(async () => apply(await api(`/api/fixed-expenses/${id}`, "DELETE")));
      },
      saveCalendarEvent(event) {
        run(async () => {
          const exists = (current().calendarEvents ?? []).some((item) => item.id === event.id);
          apply(
            await api(
              exists ? `/api/calendar-events/${event.id}` : "/api/calendar-events",
              exists ? "PATCH" : "POST",
              event,
            ),
          );
        });
      },
      removeCalendarEvent(id) {
        run(async () => apply(await api(`/api/calendar-events/${id}`, "DELETE")));
      },
      setWorkDays(days) {
        run(async () => apply(await api("/api/settings", "PATCH", { workDays: days })));
      },
      setDayCharge(charge) {
        run(async () => apply(await api("/api/day-charges", "POST", charge)));
      },
    };
  }, []);

  const value = useMemo<StoreValue>(() => ({ ready, state, ...apiFns }), [apiFns, ready, state]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used within StoreProvider");
  return value;
}
