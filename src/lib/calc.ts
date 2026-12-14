import type { DayCharge, Expense, FixedExpense, Project, Receipt } from "./types";
import { moneyParts, roundMoney, scaleMoney, sumMoney, type Money } from "./money";

export const DEFAULT_WORK_DAYS = 22;

export function billedUnits(expense: Expense) {
  if (expense.kind === "labor" && expense.payType === "hourly" && expense.hours && expense.hours > 0) {
    return expense.quantity * expense.hours;
  }
  return expense.quantity;
}

export function expenseMoney(expense: Expense): Money {
  return moneyParts(billedUnits(expense) * expense.unitPrice, expense.includesVat);
}

export function annualize(item: FixedExpense): Money {
  const base = moneyParts(item.amount, item.includesVat);
  const factor = item.frequency === "monthly" ? 12 : 1;
  return {
    net: base.net * factor,
    vat: base.vat * factor,
    gross: base.gross * factor,
  };
}

export function overheadSummary(fixed: FixedExpense[], workDays = DEFAULT_WORK_DAYS) {
  const annual = sumMoney(fixed.map(annualize));
  const monthly: Money = {
    net: roundMoney(annual.net / 12),
    vat: roundMoney(annual.vat / 12),
    gross: roundMoney(annual.gross / 12),
  };
  const days = normalizeWorkDays(workDays);
  const daily: Money = {
    net: roundMoney(monthly.net / days),
    vat: roundMoney(monthly.vat / days),
    gross: roundMoney(monthly.gross / days),
  };
  return { annual, monthly, daily, workDays: days };
}

export function normalizeWorkDays(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_WORK_DAYS;
  return Math.min(31, Math.max(1, Math.round(value)));
}

export function profitPercent(closingGross: number, expensesGross: number) {
  if (!(closingGross > 0)) return null;
  return Math.round((((closingGross - expensesGross) / closingGross) * 100) * 10) / 10;
}

export function projectTouchesRange(
  projectId: string,
  expenses: Expense[],
  receipts: Receipt[],
  from: string,
  to: string,
) {
  if (!from && !to) return true;
  const dates = [
    ...expenses.filter((expense) => expense.projectId === projectId).map((expense) => expense.date),
    ...receipts.filter((receipt) => receipt.projectId === projectId).map((receipt) => receipt.date),
  ];
  if (dates.length === 0) return false;
  return dates.some((date) => (!from || date >= from) && (!to || date <= to));
}

export function projectWorkDates(expenses: Expense[], projectId: string) {
  const dates = expenses
    .filter((expense) => expense.projectId === projectId && expense.kind === "labor" && expense.date)
    .map((expense) => expense.date);
  return [...new Set(dates)].sort();
}

/** One fixed work-day cost per calendar date, even if several projects had labor. */
export function overheadPlan(projects: Project[], expenses: Expense[], charges: DayCharge[] = []) {
  const byDate = new Map<string, string[]>();
  for (const expense of expenses) {
    if (expense.kind !== "labor" || !expense.projectId || !expense.date) continue;
    if (!projects.some((project) => project.id === expense.projectId)) continue;
    const list = byDate.get(expense.date) ?? [];
    if (!list.includes(expense.projectId)) list.push(expense.projectId);
    byDate.set(expense.date, list);
  }
  const chosen = new Map(charges.map((charge) => [charge.date, charge.projectId]));
  const owner = new Map<string, string>();
  for (const [date, ids] of byDate) {
    const preferred = chosen.get(date);
    if (preferred && ids.includes(preferred)) {
      owner.set(date, preferred);
      continue;
    }
    const ranked = [...ids].sort((a, b) => {
      const left = projects.find((project) => project.id === a);
      const right = projects.find((project) => project.id === b);
      if (left?.status === "quote" && right?.status !== "quote") return 1;
      if (right?.status === "quote" && left?.status !== "quote") return -1;
      return (left?.name ?? "").localeCompare(right?.name ?? "", "he");
    });
    owner.set(date, ranked[0]);
  }
  return owner;
}

export function projectFigures(
  project: Project,
  expenses: Expense[],
  receipts: Receipt[],
  dailyOverhead: Money,
  plan: Map<string, string> | null = null,
) {
  const directRows = expenses.filter((expense) => expense.projectId === project.id);
  const direct = sumMoney(directRows.map(expenseMoney));
  const workDates = projectWorkDates(expenses, project.id);
  const chargedDates = plan ? workDates.filter((date) => plan.get(date) === project.id) : workDates;
  const skipped = plan
    ? workDates
        .filter((date) => {
          const other = plan.get(date);
          return Boolean(other && other !== project.id);
        })
        .map((date) => ({ date, projectId: plan.get(date) as string }))
    : [];
  const allocated = scaleMoney(dailyOverhead, chargedDates.length);
  const closing = moneyParts(project.closingAmount, project.closingIncludesVat);
  const income = sumMoney(
    receipts
      .filter((receipt) => receipt.projectId === project.id)
      .map((receipt) => moneyParts(receipt.amount, receipt.includesVat)),
  );
  const profit: Money = {
    net: roundMoney(closing.net - direct.net - allocated.net),
    vat: roundMoney(closing.vat - direct.vat - allocated.vat),
    gross: roundMoney(closing.gross - direct.gross - allocated.gross),
  };
  return {
    direct,
    directCount: directRows.length,
    workDates,
    chargedDates,
    skipped,
    allocated,
    closing,
    income,
    profit,
    balanceNet: roundMoney(closing.net - income.net),
    balanceGross: roundMoney(closing.gross - income.gross),
  };
}

export function portfolio(
  projects: Project[],
  expenses: Expense[],
  receipts: Receipt[],
  dailyOverhead: Money,
  dayCharges: DayCharge[] = [],
) {
  const plan = overheadPlan(projects, expenses, dayCharges);
  const rows = projects.map((project) => ({
    project,
    ...projectFigures(project, expenses, receipts, dailyOverhead, plan),
  }));
  const counted = rows.filter((row) => row.project.status !== "quote");
  return {
    rows,
    closing: sumMoney(counted.map((row) => row.closing)),
    direct: sumMoney(counted.map((row) => row.direct)),
    allocated: sumMoney(counted.map((row) => row.allocated)),
    profit: sumMoney(counted.map((row) => row.profit)),
  };
}

export interface DayGroup {
  date: string;
  entries: Expense[];
  people: number;
}

export function groupLaborByDate(entries: Expense[]): DayGroup[] {
  const map = new Map<string, Expense[]>();
  for (const entry of entries) {
    const list = map.get(entry.date) ?? [];
    list.push(entry);
    map.set(entry.date, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list]) => ({
      date,
      entries: [...list].sort((a, b) => a.name.localeCompare(b.name, "he")),
      people: new Set(list.map((entry) => entry.employeeId || entry.name)).size,
    }));
}

export function employeeWork(employeeId: string, expenses: Expense[], projects: Project[]) {
  const quoteIds = new Set(projects.filter((project) => project.status === "quote").map((project) => project.id));
  const rows = expenses
    .filter(
      (expense) =>
        expense.kind === "labor" &&
        expense.employeeId === employeeId &&
        !(expense.projectId && quoteIds.has(expense.projectId)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, "he"));

  const keys = [...new Set(rows.map((row) => row.projectId ?? ""))];
  const groups = keys.map((key) => {
    const projectId = key || null;
    const subset = rows.filter((row) => (row.projectId ?? null) === projectId);
    const hours = subset.reduce((sum, row) => {
      if (row.payType === "hourly") return sum + (row.hours && row.hours > 0 ? row.quantity * row.hours : row.quantity);
      return sum + (row.hours ?? 0);
    }, 0);
    const days = subset
      .filter((row) => row.payType !== "hourly")
      .reduce((sum, row) => sum + row.quantity, 0);
    return {
      projectId,
      projectName: projectId
        ? (projects.find((project) => project.id === projectId)?.name ?? "פרויקט שנמחק")
        : "מסגרייה",
      hours,
      days,
      dates: new Set(subset.map((row) => row.date)).size,
      money: sumMoney(subset.map(expenseMoney)),
    };
  });

  groups.sort((a, b) => {
    if (a.projectId === null) return 1;
    if (b.projectId === null) return -1;
    return a.projectName.localeCompare(b.projectName, "he");
  });

  return { rows, groups, total: sumMoney(rows.map(expenseMoney)) };
}
