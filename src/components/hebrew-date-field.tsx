"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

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

const WEEKDAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const WEEK_SHORT = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

function parseIso(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return { year, month: month - 1, day };
}

function toIso(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatHebrew(value: string, emptyLabel: string) {
  const parsed = parseIso(value);
  if (!parsed) return emptyLabel;
  const date = new Date(parsed.year, parsed.month, parsed.day);
  return `יום ${WEEKDAYS[date.getDay()]}, ${parsed.day} ב${MONTHS[parsed.month]} ${parsed.year}`;
}

export function HebrewDateField({
  value,
  onChange,
  emptyLabel = "בחרו תאריך",
}: {
  value: string;
  onChange: (value: string) => void;
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const parsed = parseIso(value);
  const today = new Date();
  const [cursor, setCursor] = useState(() => ({
    year: parsed?.year ?? today.getFullYear(),
    month: parsed?.month ?? today.getMonth(),
  }));

  useEffect(() => {
    if (!open) return;
    const current = parseIso(value);
    if (current) setCursor({ year: current.year, month: current.month });
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
    // Open the month of the current value only when the picker opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-right text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm",
          parsed ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {formatHebrew(value, emptyLabel)}
      </button>
      {open ? (
        <div className="mt-1 rounded-xl border border-border bg-popover p-2 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="חודש קודם"
              className="inline-flex size-7 items-center justify-center rounded-lg hover:bg-secondary"
              onClick={() =>
                setCursor((current) => {
                  const next = new Date(current.year, current.month - 1, 1);
                  return { year: next.getFullYear(), month: next.getMonth() };
                })
              }
            >
              <ChevronRight className="size-4" />
            </button>
            <p className="text-sm font-bold">
              {MONTHS[cursor.month]} {cursor.year}
            </p>
            <button
              type="button"
              aria-label="חודש הבא"
              className="inline-flex size-7 items-center justify-center rounded-lg hover:bg-secondary"
              onClick={() =>
                setCursor((current) => {
                  const next = new Date(current.year, current.month + 1, 1);
                  return { year: next.getFullYear(), month: next.getMonth() };
                })
              }
            >
              <ChevronLeft className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEK_SHORT.map((day) => (
              <span key={day} className="py-1 text-[11px] font-medium text-muted-foreground">
                {day}
              </span>
            ))}
            {cells.map((day, index) => {
              if (!day) return <span key={`empty-${index}`} />;
              const iso = toIso(cursor.year, cursor.month, day);
              const selected = iso === value;
              const isToday = toIso(today.getFullYear(), today.getMonth(), today.getDate()) === iso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={cn(
                    "h-8 rounded-lg text-sm tabular-nums",
                    selected
                      ? "bg-primary font-bold text-primary-foreground"
                      : "hover:bg-secondary",
                    isToday && !selected && "ring-1 ring-primary",
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
