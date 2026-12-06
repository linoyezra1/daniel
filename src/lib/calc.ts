import type { Expense, FixedExpense, Project, Receipt } from "./types";
import { moneyParts, roundMoney, scaleMoney, sumMoney, type Money } from "./money";

export function expenseMoney(expense: Expense): Money {
  return moneyParts(expense.quantity * expense.unitPrice, expense.includesVat);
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

export function overheadSummary(fixed: FixedExpense[]) {
  const annual = sumMoney(fixed.map(annualize));
  const monthly: Money = {
    net: roundMoney(annual.net / 12),
    vat: roundMoney(annual.vat / 12),
    gross: roundMoney(annual.gross / 12),
  };
  const daily365: Money = {
    net: roundMoney(annual.net / 365),
    vat: roundMoney(annual.vat / 365),
    gross: roundMoney(annual.gross / 365),
  };
  const daily30: Money = {
    net: roundMoney(monthly.net / 30),
    vat: roundMoney(monthly.vat / 30),
    gross: roundMoney(monthly.gross / 30),
  };
  return { annual, monthly, daily365, daily30 };
}

export function projectWorkDates(expenses: Expense[], projectId: string) {
  const dates = expenses
    .filter((expense) => expense.projectId === projectId && expense.kind === "labor" && expense.date)
    .map((expense) => expense.date);
  return [...new Set(dates)].sort();
}

export function projectFigures(
  project: Project,
  expenses: Expense[],
  receipts: Receipt[],
  dailyOverhead: Money,
) {
  const directRows = expenses.filter((expense) => expense.projectId === project.id);
  const direct = sumMoney(directRows.map(expenseMoney));
  const workDates = projectWorkDates(expenses, project.id);
  const allocated = scaleMoney(dailyOverhead, workDates.length);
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
) {
  const rows = projects.map((project) => ({
    project,
    ...projectFigures(project, expenses, receipts, dailyOverhead),
  }));
  return {
    rows,
    closing: sumMoney(rows.map((row) => row.closing)),
    direct: sumMoney(rows.map((row) => row.direct)),
    allocated: sumMoney(rows.map((row) => row.allocated)),
    profit: sumMoney(rows.map((row) => row.profit)),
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
  const rows = expenses
    .filter((expense) => expense.kind === "labor" && expense.employeeId === employeeId)
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, "he"));

  const keys = [...new Set(rows.map((row) => row.projectId ?? ""))];
  const groups = keys.map((key) => {
    const projectId = key || null;
    const subset = rows.filter((row) => (row.projectId ?? null) === projectId);
    const hours = subset
      .filter((row) => row.payType === "hourly")
      .reduce((sum, row) => sum + row.quantity, 0);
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
