"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/field";
import { HebrewDateField } from "@/components/hebrew-date-field";
import { useStore } from "@/lib/store";
import type { CalendarEvent, Expense, Project } from "@/lib/types";
import { daysLabel, formatDate, formatQty, parseAmount, peopleLabel, todayISO, uid } from "@/lib/utils";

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

function wazeUrl(address: string) {
  return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}

function WazeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="#33CCFF"
        d="M12 2.2c-5.4 0-9.8 3.9-9.8 8.7 0 2.8 1.5 5.3 3.8 6.9l-.8 3.6 4-2c.9.3 1.8.4 2.8.4 5.4 0 9.8-3.9 9.8-8.9S17.4 2.2 12 2.2z"
      />
      <circle cx="9" cy="10.6" r="1.15" fill="#16324F" />
      <circle cx="15" cy="10.6" r="1.15" fill="#16324F" />
      <path
        d="M8.3 13.5c1 1.35 2.3 2 3.7 2s2.7-.65 3.7-2"
        fill="none"
        stroke="#16324F"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HoursField({ entry, onCommit }: { entry: Expense; onCommit: (raw: string) => void }) {
  const shown = entry.payType === "hourly" ? String(entry.quantity) : entry.hours ? String(entry.hours) : "";
  const [value, setValue] = useState(shown);

  useEffect(() => {
    setValue(shown);
  }, [shown]);

  return (
    <Input
      inputMode="decimal"
      value={value}
      placeholder="שעות"
      aria-label={`שעות עבודה של ${entry.name}`}
      className="h-7 w-16 shrink-0 px-2 text-xs"
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => onCommit(value)}
    />
  );
}

function WazeLink({ address }: { address: string }) {
  return (
    <a
      href={wazeUrl(address)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="ניווט ב-Waze"
      title="ניווט ב-Waze"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted"
    >
      <WazeIcon className="size-5" />
    </a>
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
  const day = entry.quantity === 1 ? "יום" : `${quantity} ימים`;
  return entry.hours ? `${day} · ${formatQty(entry.hours)} שע׳` : day;
}

function commitHours(entry: Expense, raw: string): Expense {
  const trimmed = raw.trim();
  if (!trimmed) {
    if (entry.payType === "hourly") {
      return { ...entry, payType: "daily", quantity: 1, hours: undefined };
    }
    return { ...entry, hours: undefined };
  }
  const hours = parseAmount(trimmed);
  if (!Number.isFinite(hours) || hours <= 0) return entry;
  return { ...entry, payType: "hourly", quantity: hours, hours };
}

function calendarDays(entries: Expense[], events: CalendarEvent[], projects: Project[]) {
  const dates = new Set<string>([...entries.map((entry) => entry.date), ...events.map((event) => event.date)]);

  return [...dates]
    .sort((a, b) => a.localeCompare(b))
    .map((date) => {
      const dayEntries = entries.filter((entry) => entry.date === date);
      const dayEvents = events.filter((event) => event.date === date);
      const keys = new Set<string>([
        ...dayEntries.map((entry) => entry.projectId ?? ""),
        ...dayEvents.map((event) => event.projectId),
      ]);
      const cubes = [...keys]
        .map((key) => {
          const project = key ? projects.find((item) => item.id === key) : null;
          return {
            projectId: key || null,
            name: project?.name ?? (key ? "פרויקט" : "מסגרייה"),
            client: project?.client ?? "",
            entries: dayEntries
              .filter((entry) => (entry.projectId ?? "") === key)
              .sort((a, b) => a.name.localeCompare(b.name, "he")),
            events: dayEvents
              .filter((event) => event.projectId === key)
              .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99")),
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
  const { ready, state, saveCalendarEvent, removeCalendarEvent, saveExpense } = useStore();
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const [year, month] = today.split("-").map(Number);
    return { year, month: (month ?? 1) - 1 };
  });
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CalendarEvent | null>(null);

  const events = state.calendarEvents ?? [];
  const days = useMemo(() => {
    const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
    const quoteIds = new Set(
      state.projects.filter((project) => project.status === "quote").map((project) => project.id),
    );
    const labor = state.expenses.filter(
      (expense) =>
        expense.kind === "labor" &&
        expense.date.startsWith(prefix) &&
        !(expense.projectId && quoteIds.has(expense.projectId)),
    );
    const monthEvents = events.filter((event) => event.date.startsWith(prefix));
    return calendarDays(labor, monthEvents, state.projects);
  }, [cursor.month, cursor.year, events, state.expenses, state.projects]);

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
        subtitle={days.length === 0 ? "אין פריטים בחודש הזה" : daysLabel(days.length)}
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
          >
            <Plus />
            <span className="hidden sm:inline">פעולה</span>
            <span className="sm:hidden">חדש</span>
          </Button>
        }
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
            אין שיבוצים או פעולות בחודש הזה. אפשר להוסיף פגישה או פעולה לפרויקט.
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
                  {day.people > 0 ? (
                    <p className="shrink-0 text-[11px] text-muted-foreground">{peopleLabel(day.people)}</p>
                  ) : null}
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
                        {cube.entries.length > 0 ? (
                          <p className="shrink-0 text-[11px] text-muted-foreground">
                            {peopleLabel(new Set(cube.entries.map((entry) => entry.employeeId || entry.name)).size)}
                          </p>
                        ) : null}
                      </div>
                      {cube.events.length > 0 ? (
                        <ul className="mt-2 space-y-1.5">
                          {cube.events.map((event) => (
                            <li key={event.id} className="flex items-start gap-2 rounded-xl bg-primary/5 px-2 py-1.5">
                              <Clock className="mt-0.5 size-3.5 shrink-0 text-primary" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold">{event.title}</p>
                                {event.address ? (
                                  <div className="mt-0.5 flex items-center gap-1">
                                    <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                                      {event.address}
                                    </p>
                                    <WazeLink address={event.address} />
                                  </div>
                                ) : null}
                                {event.note ? (
                                  <p className="truncate text-[11px] text-muted-foreground">{event.note}</p>
                                ) : null}
                              </div>
                              {event.time ? (
                                <span className="shrink-0 text-[11px] font-medium text-primary">{event.time}</span>
                              ) : null}
                              <button
                                type="button"
                                aria-label="עריכת פעולה"
                                className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                                onClick={() => {
                                  setEditing(event);
                                  setEditorOpen(true);
                                }}
                              >
                                <Pencil className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="מחיקת פעולה"
                                className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                                onClick={() => setPendingDelete(event)}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {cube.entries.length > 0 ? (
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
                              <HoursField
                                entry={entry}
                                onCommit={(raw) => {
                                  const next = commitHours(entry, raw);
                                  if (
                                    next.quantity !== entry.quantity ||
                                    next.payType !== entry.payType ||
                                    next.hours !== entry.hours
                                  ) {
                                    saveExpense(next);
                                  }
                                }}
                              />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </PageBody>

      <EventDialog
        open={editorOpen}
        event={editing}
        projects={state.projects}
        defaultDate={today.startsWith(`${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`) ? today : `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-01`}
        onClose={() => setEditorOpen(false)}
        onSave={(event) => {
          saveCalendarEvent(event);
          const [year, month] = event.date.split("-").map(Number);
          if (year && month) setCursor({ year, month: month - 1 });
          setEditorOpen(false);
        }}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="מחיקת פעולה"
        body={pendingDelete ? `למחוק את "${pendingDelete.title}" מהיומן?` : ""}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) removeCalendarEvent(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </>
  );
}

function EventDialog({
  open,
  event,
  projects,
  defaultDate,
  onClose,
  onSave,
}: {
  open: boolean;
  event: CalendarEvent | null;
  projects: Project[];
  defaultDate: string;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
}) {
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProjectId(event?.projectId ?? projects[0]?.id ?? "");
    setTitle(event?.title ?? "");
    setDate(event?.date ?? defaultDate);
    setTime(event?.time ?? "");
    setAddress(event?.address ?? "");
    setNote(event?.note ?? "");
    setError(null);
  }, [open, event, projects, defaultDate]);

  return (
    <Dialog open={open} onClose={onClose} title={event ? "עריכת פעולה" : "פעולה ביומן"} description="פגישה, מדידה או כל דבר שקשור לפרויקט">
      <form
        className="space-y-3"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          if (!projectId) {
            setError("בחרו פרויקט");
            return;
          }
          if (!title.trim()) {
            setError("כתבו מה הפעולה");
            return;
          }
          if (!date) {
            setError("בחרו תאריך");
            return;
          }
          onSave({
            id: event?.id ?? uid(),
            projectId,
            title: title.trim(),
            date,
            time,
            address: address.trim(),
            note: note.trim(),
          });
        }}
      >
        <Field label="פרויקט">
          <NativeSelect value={projectId} onChange={(change) => setProjectId(change.target.value)}>
            <option value="">בחרו פרויקט</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
                {project.client ? ` · ${project.client}` : ""}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="פעולה">
          <Input
            value={title}
            onChange={(change) => setTitle(change.target.value)}
            placeholder="פגישה עם הלקוח"
          />
        </Field>
        <Field label="תאריך">
          <HebrewDateField value={date} onChange={setDate} />
        </Field>
        <Field label="שעה">
          <Input type="time" value={time} onChange={(change) => setTime(change.target.value)} />
        </Field>
        <Field label="כתובת">
          <div className="flex items-center gap-2">
            <Input
              value={address}
              onChange={(change) => setAddress(change.target.value)}
              placeholder="איפה נפגשים"
            />
            {address.trim() ? <WazeLink address={address.trim()} /> : null}
          </div>
        </Field>
        <Field label="הערה">
          <Input value={note} onChange={(change) => setNote(change.target.value)} placeholder="לא חובה" />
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
