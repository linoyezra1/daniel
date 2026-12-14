import assert from "node:assert/strict";
import { moneyParts, roundMoney } from "../src/lib/money.ts";
import { annualize, billedUnits, overheadPlan, overheadSummary, portfolio, profitPercent, projectFigures } from "../src/lib/calc.ts";
import { seedState } from "../src/lib/seed.ts";
import type { Expense, Project } from "../src/lib/types.ts";

const included = moneyParts(118, true);
assert.equal(included.net, 100);
assert.equal(included.vat, 18);
assert.equal(included.gross, 118);

const excluded = moneyParts(100, false);
assert.equal(excluded.net, 100);
assert.equal(excluded.vat, 18);
assert.equal(excluded.gross, 118);

const split = moneyParts(100, true);
assert.equal(split.gross, 100);
assert.equal(Math.round((split.net + split.vat) * 100) / 100, 100);

const rent = annualize({
  id: "x",
  name: "שכירות",
  category: "fixed",
  frequency: "monthly",
  amount: 1180,
  includesVat: true,
});
assert.equal(rent.net, 1000 * 12);
assert.equal(rent.gross, 1180 * 12);

const once = annualize({
  id: "y",
  name: "חד פעמי",
  category: "fixed",
  frequency: "once",
  amount: 100,
  includesVat: false,
});
assert.equal(once.gross, 118);

const state = seedState();
const overhead = overheadSummary(state.fixedExpenses, state.workDays);
assert.equal(overhead.workDays, 22);
assert.equal(overhead.daily.gross, roundMoney(overhead.monthly.gross / 22));
assert.ok(overhead.annual.net > overhead.monthly.net);
assert.equal(profitPercent(1000, 645), 35.5);
assert.equal(profitPercent(0, 10), null);

const fence = state.projects.find((project) => project.id === "prj-fence");
assert.ok(fence);
const figures = projectFigures(fence, state.expenses, state.receipts, overhead.daily);
assert.equal(figures.workDates.length, 4);
assert.ok(figures.direct.net > 0);
assert.ok(figures.allocated.net > 0);
assert.equal(
  Math.round(figures.profit.net * 100) / 100,
  Math.round((figures.closing.net - figures.direct.net - figures.allocated.net) * 100) / 100,
);
assert.ok(figures.balanceGross > 0);

const shed = state.projects.find((project) => project.id === "prj-shed");
assert.ok(shed);
const quote = projectFigures(shed, state.expenses, state.receipts, overhead.daily);
assert.equal(quote.workDates.length, 0);
assert.equal(quote.allocated.net, 0);

const board = portfolio(state.projects, state.expenses, state.receipts, overhead.daily);
assert.equal(board.closing.gross, moneyParts(56000, false).gross + moneyParts(32000, false).gross);
assert.ok(board.rows.some((row) => row.project.id === "prj-shed"));

const sharedProjects = [
  { id: "p1", name: "אלף", client: "", status: "active", closingAmount: 1000, closingIncludesVat: true, notes: "" },
  { id: "p2", name: "בית", client: "", status: "active", closingAmount: 1000, closingIncludesVat: true, notes: "" },
] satisfies Project[];
const sharedExpenses = [
  { id: "a", projectId: "p1", kind: "labor", name: "א", quantity: 1, unitPrice: 100, includesVat: true, date: "2026-12-01", payType: "daily" },
  { id: "b", projectId: "p2", kind: "labor", name: "ב", quantity: 1, unitPrice: 100, includesVat: true, date: "2026-12-01", payType: "daily" },
] satisfies Expense[];
const plan = overheadPlan(sharedProjects, sharedExpenses, []);
assert.equal(plan.get("2026-12-01"), "p1");
const daily = { net: 10, vat: 0, gross: 10 };
const first = projectFigures(sharedProjects[0], sharedExpenses, [], daily, plan);
const second = projectFigures(sharedProjects[1], sharedExpenses, [], daily, plan);
assert.equal(first.chargedDates.length, 1);
assert.equal(first.allocated.gross, 10);
assert.equal(second.chargedDates.length, 0);
assert.equal(second.allocated.gross, 0);
assert.equal(second.skipped[0]?.projectId, "p1");
const moved = overheadPlan(sharedProjects, sharedExpenses, [{ date: "2026-12-01", projectId: "p2" }]);
assert.equal(moved.get("2026-12-01"), "p2");
assert.equal(
  billedUnits({
    id: "h",
    projectId: "p1",
    kind: "labor",
    name: "א",
    quantity: 2,
    unitPrice: 90,
    includesVat: true,
    date: "2026-12-01",
    payType: "hourly",
    hours: 4,
  }),
  8,
);

console.log("calc ok");
console.log(
  JSON.stringify(
    {
      annualNet: overhead.annual.net,
      dailyNet: overhead.daily.net,
      fenceProfitNet: figures.profit.net,
      fenceBalance: figures.balanceGross,
    },
    null,
    2,
  ),
);
