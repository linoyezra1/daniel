import { normalizeWorkDays } from "./calc";
import type { AppState, CalendarEvent, DayCharge } from "./types";

export const STORAGE_KEY = "metal-shop-crm-v1";

export function seedState(): AppState {
  return {
    employees: [
      { id: "emp-yossi", name: "יוסי לוי", role: "מסגר", payType: "daily", rate: 750, includesVat: true },
      { id: "emp-ahmad", name: "אחמד חסן", role: "רתך", payType: "hourly", rate: 90, includesVat: true },
      { id: "emp-roei", name: "רועי מזרחי", role: "עוזר", payType: "daily", rate: 480, includesVat: true },
    ],
    materials: [
      { id: "mat-iron", name: "ברזל", lastUnitPrice: 18.5, includesVat: false },
      { id: "mat-panel", name: "פאנלים", lastUnitPrice: 420, includesVat: false },
      { id: "mat-screw", name: "ברגים", lastUnitPrice: 75, includesVat: false },
      { id: "mat-plate", name: "פלטות", lastUnitPrice: 260, includesVat: false },
      { id: "mat-profile", name: "פרופיל מגולוון", lastUnitPrice: 52, includesVat: false },
    ],
    projects: [
      {
        id: "prj-fence",
        name: "גדר היקפית",
        client: "מחסני הצפון",
        status: "active",
        closingAmount: 56000,
        closingIncludesVat: false,
        notes: "",
      },
      {
        id: "prj-shed",
        name: "סככת פלדה",
        client: "מוסך אור",
        status: "quote",
        closingAmount: 94000,
        closingIncludesVat: false,
        notes: "",
      },
      {
        id: "prj-stairs",
        name: "מדרגות חירום",
        client: "בניין הדר",
        status: "done",
        closingAmount: 32000,
        closingIncludesVat: false,
        notes: "בפעם הבאה לתמחר את הבמה בנפרד. הלו״ז נדחה ביומיים כי הפרופילים הגיעו מאוחר.",
      },
    ],
    fixedExpenses: [
      { id: "fix-rent", name: "שכירות מבנה", category: "fixed", frequency: "monthly", amount: 8000, includesVat: false },
      { id: "fix-ins", name: "ביטוח עסק", category: "fixed", frequency: "yearly", amount: 3600, includesVat: false },
      { id: "fix-loan", name: "החזר הלוואה", category: "fixed", frequency: "monthly", amount: 2500, includesVat: false },
      { id: "veh-fuel", name: "דלק", category: "vehicle", frequency: "monthly", amount: 1800, includesVat: false },
      { id: "veh-ins", name: "ביטוח רכב", category: "vehicle", frequency: "yearly", amount: 4800, includesVat: false },
      { id: "veh-test", name: "טסט ורישוי", category: "vehicle", frequency: "yearly", amount: 1200, includesVat: false },
    ],
    receipts: [
      { id: "rec-fence-1", projectId: "prj-fence", amount: 20000, includesVat: false, date: "2026-12-02", note: "מקדמה" },
      { id: "rec-fence-2", projectId: "prj-fence", amount: 15000, includesVat: false, date: "2026-12-05", note: "תשלום שני" },
      { id: "rec-stairs-1", projectId: "prj-stairs", amount: 32000, includesVat: false, date: "2026-11-27", note: "תשלום מלא" },
    ],
    expenses: [
      { id: "exp-f1", projectId: "prj-fence", kind: "labor", name: "יוסי לוי", quantity: 1, unitPrice: 750, includesVat: true, date: "2026-12-01", employeeId: "emp-yossi", payType: "daily" },
      { id: "exp-f2", projectId: "prj-fence", kind: "labor", name: "אחמד חסן", quantity: 8, unitPrice: 90, includesVat: true, date: "2026-12-01", employeeId: "emp-ahmad", payType: "hourly" },
      { id: "exp-f3", projectId: "prj-fence", kind: "labor", name: "יוסי לוי", quantity: 1, unitPrice: 750, includesVat: true, date: "2026-12-02", employeeId: "emp-yossi", payType: "daily" },
      { id: "exp-f4", projectId: "prj-fence", kind: "labor", name: "רועי מזרחי", quantity: 1, unitPrice: 480, includesVat: true, date: "2026-12-02", employeeId: "emp-roei", payType: "daily" },
      { id: "exp-f5", projectId: "prj-fence", kind: "labor", name: "אחמד חסן", quantity: 7, unitPrice: 90, includesVat: true, date: "2026-12-03", employeeId: "emp-ahmad", payType: "hourly" },
      { id: "exp-f6", projectId: "prj-fence", kind: "material", name: "ברזל", quantity: 60, unitPrice: 18.5, includesVat: false, date: "2026-12-03" },
      { id: "exp-f7", projectId: "prj-fence", kind: "labor", name: "יוסי לוי", quantity: 1, unitPrice: 750, includesVat: true, date: "2026-12-04", employeeId: "emp-yossi", payType: "daily" },
      { id: "exp-f8", projectId: "prj-fence", kind: "material", name: "פאנלים", quantity: 8, unitPrice: 420, includesVat: false, date: "2026-12-04" },
      { id: "exp-f9", projectId: "prj-fence", kind: "material", name: "ברגים", quantity: 2, unitPrice: 75, includesVat: false, date: "2026-12-04" },
      { id: "exp-f10", projectId: "prj-fence", kind: "equipment", name: "מנוף", quantity: 1, unitPrice: 1800, includesVat: false, date: "2026-12-04" },
      { id: "exp-s1", projectId: "prj-shed", kind: "material", name: "ברזל", quantity: 20, unitPrice: 18.5, includesVat: false, date: "2026-12-06" },
      { id: "exp-t1", projectId: "prj-stairs", kind: "labor", name: "יוסי לוי", quantity: 1, unitPrice: 750, includesVat: true, date: "2026-11-24", employeeId: "emp-yossi", payType: "daily" },
      { id: "exp-t2", projectId: "prj-stairs", kind: "labor", name: "יוסי לוי", quantity: 1, unitPrice: 750, includesVat: true, date: "2026-11-25", employeeId: "emp-yossi", payType: "daily" },
      { id: "exp-t3", projectId: "prj-stairs", kind: "labor", name: "אחמד חסן", quantity: 6, unitPrice: 90, includesVat: true, date: "2026-11-25", employeeId: "emp-ahmad", payType: "hourly" },
      { id: "exp-t4", projectId: "prj-stairs", kind: "labor", name: "יוסי לוי", quantity: 1, unitPrice: 750, includesVat: true, date: "2026-11-26", employeeId: "emp-yossi", payType: "daily" },
      { id: "exp-t5", projectId: "prj-stairs", kind: "material", name: "פרופיל מגולוון", quantity: 40, unitPrice: 52, includesVat: false, date: "2026-11-24" },
      { id: "exp-t6", projectId: "prj-stairs", kind: "material", name: "פלטות", quantity: 2, unitPrice: 260, includesVat: false, date: "2026-11-24" },
      { id: "exp-t7", projectId: "prj-stairs", kind: "equipment", name: "במה", quantity: 1, unitPrice: 900, includesVat: false, date: "2026-11-26" },
      { id: "exp-shop", projectId: null, kind: "labor", name: "רועי מזרחי", quantity: 1, unitPrice: 480, includesVat: true, date: "2026-12-05", employeeId: "emp-roei", payType: "daily" },
    ],
    workDays: 22,
    dayCharges: [],
    calendarEvents: [
      {
        id: "evt-fence-meet",
        projectId: "prj-fence",
        title: "פגישה עם הלקוח",
        date: "2026-12-09",
        time: "10:00",
        address: "מחסני הצפון, אזור התעשייה",
        note: "תיאום המשך הגדר במחסן",
      },
    ] satisfies CalendarEvent[],
  };
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") as T[] : [];
}

export function normalizeState(input: unknown): AppState {
  const data = (input && typeof input === "object" ? input : {}) as Partial<AppState>;
  return {
    projects: asArray(data.projects),
    expenses: asArray(data.expenses),
    receipts: asArray(data.receipts),
    materials: asArray(data.materials),
    employees: asArray(data.employees),
    fixedExpenses: asArray(data.fixedExpenses),
    calendarEvents: asArray(data.calendarEvents),
    workDays: normalizeWorkDays(Number(data.workDays)),
    dayCharges: asArray<DayCharge>(data.dayCharges).filter(
      (item) => typeof item.date === "string" && typeof item.projectId === "string",
    ),
  };
}
