"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import type { Expense, Project } from "@/lib/types";
import { daysLabel, formatDate, formatQty, peopleLabel, todayISO } from "@/lib/utils";

const WEEKDAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

function weekdayName(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(year, (month ?? 1) - 1, day ?? 1).getDay()] ?? "";
}

function monthLabel(year: number, month: number) {
  return new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric" }).format(
    new Date(year, month, 1),
  );
}

function shiftMonth(year: number, month: number, delta: number) {
  const next = new Date(year, month + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() };
}

function assignmentLabel(entry: Expense) {
  const quantity = formatQty(entry.quantity);
  if (entry.payType === "hourly") {
    return entry.quantity === 1 ? "שעה" : `${quantity} שעות`;
  }
  return entry.quantity === 1 ? "יום" : `${quantity} ימים`;
}

function calendarDays(entries: Expense[], projects: Project[]) {
  const byDate = new Map<string, Expense[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.date) ?? [];
    list.push(entry);
    byDate.set(entry.date, list);
  }

  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, dayEntries]) => {
      const byProject = new Map<string, Expense[]>();
      for (const entry of dayEntries) {
        const key = entry.projectId ?? "";
        const list = byProject.get(key) ?? [];
        list.push(entry);
        byProject.set(key, list);
      }
      const cubes = [...byProject.entries()]
        .map(([key, rows]) => {
          const project = key ? projects.find((item) => item.id === key) : null;
          return {
            projectId: key || null,
            name: project?.name ?? (key ? "פרויקט" : "מסגרייה"),
            client: project?.client ?? "",
            entries: [...rows].sort((a, b) => a.name.localeCompare(b.name, "he")),
          };
        })
        .sort((a, b) => {
          if (!a.projectId) return 1;
          if (!b.projectId) return -1;
          return a.name.localeCompare(b.name, "he");
        });
      const people = new Set(dayEntries.map((entry) => entry.employeeId || entry.name)).size;
      return { date, cubes, people };
    });
}

export function CalendarView() {
  const { ready, state } = useStore();
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const [year, month] = today.split("-").map(Number);
    return { year, month: (month ?? 1) - 1 };
  });

  const days = useMemo(() => {
    const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
    const entries = state.expenses.filter(
      (expense) => expense.kind === "labor" && expense.date.startsWith(prefix),
    );
    return calendarDays(entries, state.projects);
  }, [cursor.month, cursor.year, state.expenses, state.projects]);

  if (!ready) {
    return (
      <>
        <PageHeader title="יומן" />
        <PageBody>
          <p className="text-sm text-muted-foreground">טוען…</p>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="יומן"
        subtitle={days.length === 0 ? "אין שיבוצים בחודש הזה" : daysLabel(days.length)}
      />
      <PageBody>
        <div className="flex items-center justify-between gap-2 rounded-xl bg-card px-2 py-1.5 ring-1 ring-foreground/10">
          <Button
            variant="ghost"
            size="icon"
            aria-label="חודש קודם"
            onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))}
          >
            <ChevronRight />
          </Button>
          <p className="text-sm font-bold">{monthLabel(cursor.year, cursor.month)}</p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="חודש הבא"
            onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))}
          >
            <ChevronLeft />
          </Button>
        </div>

        {days.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
            אין עובדים משובצים בחודש הזה
          </div>
        ) : (
          <div className="space-y-5">
            {days.map((day) => (
              <section key={day.date}>
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <CalendarDays className="size-4 shrink-0 text-primary" />
                    <h2 className="truncate text-sm font-bold">
                      יום {weekdayName(day.date)}, {formatDate(day.date)}
                    </h2>
                    {day.date === today ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                        היום
                      </span>
                    ) : null}
                  </div>
                  <p className="shrink-0 text-[11px] text-muted-foreground">{peopleLabel(day.people)}</p>
                </div>
                <div className="space-y-2">
                  {day.cubes.map((cube) => (
                    <article
                      key={cube.projectId ?? "shop"}
                      className="rounded-2xl border border-border border-r-4 border-r-primary bg-card p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {cube.projectId ? (
                            <Link
                              href={`/projects/${cube.projectId}`}
                              className="block truncate text-sm font-semibold text-foreground"
                            >
                              {cube.name}
                            </Link>
                          ) : (
                            <p className="truncate text-sm font-semibold">{cube.name}</p>
                          )}
                          {cube.client ? (
                            <p className="truncate text-xs text-muted-foreground">{cube.client}</p>
                          ) : null}
                        </div>
                        <p className="shrink-0 text-[11px] text-muted-foreground">
                          {peopleLabel(new Set(cube.entries.map((entry) => entry.employeeId || entry.name)).size)}
                        </p>
                      </div>
                      <ul className="mt-2 space-y-1.5">
                        {cube.entries.map((entry) => (
                          <li key={entry.id} className="flex items-center justify-between gap-2 text-xs">
                            {entry.employeeId ? (
                              <Link href={`/employees/${entry.employeeId}`} className="min-w-0 truncate font-medium">
                                {entry.name}
                              </Link>
                            ) : (
                              <span className="min-w-0 truncate font-medium">{entry.name}</span>
                            )}
                            <span className="shrink-0 text-muted-foreground">{assignmentLabel(entry)}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </PageBody>
    </>
  );
}
