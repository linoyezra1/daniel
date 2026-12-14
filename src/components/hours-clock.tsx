"use client";

import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export function HoursClock({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className="relative">
      <Clock className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-primary" />
      <input
        type="time"
        step={60}
        dir="ltr"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="שעות עבודה"
        className={cn(
          "h-8 w-full rounded-lg border border-input bg-transparent py-1 pr-9 pl-2.5 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm",
          className,
        )}
      />
    </div>
  );
}
