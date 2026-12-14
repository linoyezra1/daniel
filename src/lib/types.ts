export type ProjectStatus = "active" | "quote" | "done";
export type ExpenseKind = "material" | "labor" | "fuel" | "equipment" | "other";
export type PayType = "hourly" | "daily";
export type FixedCategory = "fixed" | "vehicle";
export type FixedFrequency = "monthly" | "yearly" | "once";

export interface Project {
  id: string;
  name: string;
  client: string;
  status: ProjectStatus;
  closingAmount: number;
  closingIncludesVat: boolean;
  notes: string;
  quoteSnapshot?: QuoteSnapshot | null;
}

export interface QuoteSnapshot {
  capturedAt: string;
  closingAmount: number;
  closingIncludesVat: boolean;
  notes: string;
  expenses: Expense[];
  receipts: Receipt[];
  workDays: number;
  daily: { net: number; vat: number; gross: number };
  profitPercent: number | null;
}

export interface Expense {
  id: string;
  projectId: string | null;
  kind: ExpenseKind;
  name: string;
  quantity: number;
  unitPrice: number;
  includesVat: boolean;
  date: string;
  employeeId?: string;
  payType?: PayType;
  hours?: number;
  fromTime?: string;
  toTime?: string;
}

export interface Receipt {
  id: string;
  projectId: string;
  amount: number;
  includesVat: boolean;
  date: string;
  note: string;
}

export interface Material {
  id: string;
  name: string;
  lastUnitPrice: number;
  includesVat: boolean;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  payType: PayType;
  rate: number;
  includesVat: boolean;
}

export interface FixedExpense {
  id: string;
  name: string;
  category: FixedCategory;
  frequency: FixedFrequency;
  amount: number;
  includesVat: boolean;
}

export interface CalendarEvent {
  id: string;
  projectId: string;
  title: string;
  date: string;
  time: string;
  address: string;
  note: string;
}

export interface DayCharge {
  date: string;
  projectId: string;
}

export interface AppState {
  projects: Project[];
  expenses: Expense[];
  receipts: Receipt[];
  materials: Material[];
  employees: Employee[];
  fixedExpenses: FixedExpense[];
  calendarEvents: CalendarEvent[];
  workDays: number;
  dayCharges: DayCharge[];
}

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  active: "פעיל",
  quote: "הצעת מחיר",
  done: "הסתיים",
};

export const KIND_LABEL: Record<ExpenseKind, string> = {
  material: "חומרי גלם",
  labor: "עובדים",
  fuel: "דלק",
  equipment: "ציוד והובלות",
  other: "אחר",
};

export const PAY_LABEL: Record<PayType, string> = {
  hourly: "שעתי",
  daily: "יומי",
};

export const CATEGORY_LABEL: Record<FixedCategory, string> = {
  fixed: "הוצאות קבועות",
  vehicle: "הוצאות רכבים",
};

export const FREQUENCY_LABEL: Record<FixedFrequency, string> = {
  monthly: "חודשי",
  yearly: "שנתי",
  once: "חד-פעמי",
};
