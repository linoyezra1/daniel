"use client";

import Link from "next/link";
import { expenseMoney } from "@/lib/calc";
import { groupLaborByDate } from "@/lib/calc";
import type { Expense, Project } from "@/lib/types";
import { PAY_LABEL } from "@/lib/types";
import { daysLabel, formatCurrency, formatDate, formatQty, formatTimeRange, peopleLabel } from "@/lib/utils";

export function WorkDaysList({
  entries,
  projects,
  showProject = false,
}: {
  entries: Expense[];
  projects: Project[];
  showProject?: boolean;
}) {
  const groups = groupLaborByDate(entries);
  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        אין ימי עבודה עדיין
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{daysLabel(groups.length)}</p>
      <ul className="space-y-2">
        {groups.map((group) => (
          <li key={group.date} className="rounded-2xl border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{formatDate(group.date)}</p>
              <p className="text-xs text-muted-foreground">{peopleLabel(group.people)}</p>
            </div>
            <ul className="mt-2 space-y-1.5">
              {group.entries.map((entry) => {
                const money = expenseMoney(entry);
                const projectName = entry.projectId
                  ? projects.find((project) => project.id === entry.projectId)?.name
                  : "מסגרייה";
                const range = formatTimeRange(entry.fromTime, entry.toTime);
                const amountLabel =
                  entry.payType === "hourly" && range
                    ? `${range}${entry.hours ? ` · ${formatQty(entry.hours)} שע׳` : ""}`
                    : entry.payType === "hourly" && entry.hours && entry.hours > 0
                      ? `${formatQty(entry.quantity)} × ${formatQty(entry.hours)} שעות`
                      : entry.payType === "hourly"
                        ? `${formatQty(entry.quantity)} שעות`
                        : `${formatQty(entry.quantity)} ${entry.quantity === 1 ? "יום" : "ימים"}`;
                return (
                  <li key={entry.id} className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate">
                      {entry.employeeId ? (
                        <Link href={`/employees/${entry.employeeId}`} className="font-medium text-foreground">
                          {entry.name}
                        </Link>
                      ) : (
                        <span className="font-medium">{entry.name}</span>
                      )}
                      <span className="text-muted-foreground">
                        {" "}
                        · {amountLabel}
                        {entry.payType ? ` · ${PAY_LABEL[entry.payType]}` : ""}
                        {showProject && projectName ? ` · ${projectName}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatCurrency(money.gross)}</span>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
