"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { STATUS_LABEL, type ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUSES: ProjectStatus[] = ["quote", "active", "done"];

export const STATUS_CUBE_CLASS: Record<ProjectStatus, string> = {
  active: "bg-emerald-600 text-white",
  quote: "bg-sky-200 text-sky-950",
  done: "bg-zinc-300 text-zinc-700",
};

export function StatusCube({ status, className }: { status: ProjectStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap",
        STATUS_CUBE_CLASS[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function StatusSwitcher({
  status,
  onChange,
}: {
  status: ProjectStatus;
  onChange: (status: ProjectStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const others = STATUSES.filter((item) => item !== status);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`סטטוס: ${STATUS_LABEL[status]}. לחצו לשינוי`}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap",
          STATUS_CUBE_CLASS[status],
        )}
      >
        {STATUS_LABEL[status]}
      </button>
      {open ? (
        <div className="absolute start-0 top-full z-40 mt-1 min-w-44 rounded-xl bg-popover p-1 shadow-lg ring-1 ring-foreground/10">
          {others.map((next) => (
            <button
              key={next}
              type="button"
              onClick={() => {
                onChange(next);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-right text-sm hover:bg-secondary"
            >
              <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
              <span className={cn("rounded-lg px-2 py-0.5 text-[11px] font-bold", STATUS_CUBE_CLASS[next])}>
                {STATUS_LABEL[next]}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
