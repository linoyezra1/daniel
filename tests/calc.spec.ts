import assert from "node:assert/strict";
import { moneyParts } from "../src/lib/money.ts";
import { annualize, overheadSummary, projectFigures } from "../src/lib/calc.ts";
import { seedState } from "../src/lib/seed.ts";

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
const overhead = overheadSummary(state.fixedExpenses);
assert.ok(overhead.daily365.net > 0);
assert.ok(overhead.annual.net > overhead.monthly.net);

const fence = state.projects.find((project) => project.id === "prj-fence");
assert.ok(fence);
const figures = projectFigures(fence, state.expenses, state.receipts, overhead.daily365);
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
const quote = projectFigures(shed, state.expenses, state.receipts, overhead.daily365);
assert.equal(quote.workDates.length, 0);
assert.equal(quote.allocated.net, 0);

console.log("calc ok");
console.log(
  JSON.stringify(
    {
      annualNet: overhead.annual.net,
      dailyNet: overhead.daily365.net,
      fenceProfitNet: figures.profit.net,
      fenceBalance: figures.balanceGross,
    },
    null,
    2,
  ),
);
