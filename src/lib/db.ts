import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { normalizeName } from "./utils";
import { DEFAULT_WORK_DAYS, normalizeWorkDays } from "./calc";
import type {
  AppState,
  CalendarEvent,
  DayCharge,
  Employee,
  Expense,
  FixedExpense,
  Material,
  Project,
  QuoteSnapshot,
  Receipt,
} from "./types";

function asQuoteSnapshot(value: Prisma.JsonValue | null): QuoteSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as unknown as QuoteSnapshot;
}

export function mapProject(row: {
  id: string;
  name: string;
  client: string;
  status: string;
  closingAmount: number;
  closingIncludesVat: boolean;
  notes: string;
  quoteSnapshot: Prisma.JsonValue | null;
}): Project {
  return {
    id: row.id,
    name: row.name,
    client: row.client,
    status: row.status as Project["status"],
    closingAmount: row.closingAmount,
    closingIncludesVat: row.closingIncludesVat,
    notes: row.notes,
    quoteSnapshot: asQuoteSnapshot(row.quoteSnapshot),
  };
}

export function mapExpense(row: {
  id: string;
  projectId: string | null;
  kind: string;
  name: string;
  quantity: number;
  unitPrice: number;
  includesVat: boolean;
  date: string;
  employeeId: string | null;
  payType: string | null;
  hours: number | null;
  fromTime: string | null;
  toTime: string | null;
}): Expense {
  return {
    id: row.id,
    projectId: row.projectId,
    kind: row.kind as Expense["kind"],
    name: row.name,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
    includesVat: row.includesVat,
    date: row.date,
    employeeId: row.employeeId ?? undefined,
    payType: (row.payType as Expense["payType"]) ?? undefined,
    hours: row.hours ?? undefined,
    fromTime: row.fromTime ?? undefined,
    toTime: row.toTime ?? undefined,
  };
}

export function mapReceipt(row: {
  id: string;
  projectId: string;
  amount: number;
  includesVat: boolean;
  date: string;
  note: string;
}): Receipt {
  return {
    id: row.id,
    projectId: row.projectId,
    amount: row.amount,
    includesVat: row.includesVat,
    date: row.date,
    note: row.note,
  };
}

export function mapMaterial(row: { id: string; name: string; lastUnitPrice: number; includesVat: boolean }): Material {
  return {
    id: row.id,
    name: row.name,
    lastUnitPrice: row.lastUnitPrice,
    includesVat: row.includesVat,
  };
}

export function mapEmployee(row: {
  id: string;
  name: string;
  role: string;
  payType: string;
  rate: number;
  includesVat: boolean;
}): Employee {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    payType: row.payType as Employee["payType"],
    rate: row.rate,
    includesVat: row.includesVat,
  };
}

export function mapFixed(row: {
  id: string;
  name: string;
  category: string;
  frequency: string;
  amount: number;
  includesVat: boolean;
}): FixedExpense {
  return {
    id: row.id,
    name: row.name,
    category: row.category as FixedExpense["category"],
    frequency: row.frequency as FixedExpense["frequency"],
    amount: row.amount,
    includesVat: row.includesVat,
  };
}

export function mapEvent(row: {
  id: string;
  projectId: string;
  title: string;
  date: string;
  time: string;
  address: string;
  note: string;
}): CalendarEvent {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    date: row.date,
    time: row.time,
    address: row.address,
    note: row.note,
  };
}

export async function loadState(): Promise<AppState> {
  const [projects, expenses, receipts, materials, employees, fixedExpenses, calendarEvents, dayCharges, settings] =
    await Promise.all([
      prisma.project.findMany({ orderBy: { name: "asc" } }),
      prisma.expense.findMany({ orderBy: { date: "desc" } }),
      prisma.receipt.findMany({ orderBy: { date: "desc" } }),
      prisma.material.findMany({ orderBy: { name: "asc" } }),
      prisma.employee.findMany({ orderBy: { name: "asc" } }),
      prisma.fixedExpense.findMany({ orderBy: { name: "asc" } }),
      prisma.calendarEvent.findMany({ orderBy: { date: "asc" } }),
      prisma.dayCharge.findMany(),
      prisma.settings.findUnique({ where: { id: "default" } }),
    ]);

  return {
    projects: projects.map(mapProject),
    expenses: expenses.map(mapExpense),
    receipts: receipts.map(mapReceipt),
    materials: materials.map(mapMaterial),
    employees: employees.map(mapEmployee),
    fixedExpenses: fixedExpenses.map(mapFixed),
    calendarEvents: calendarEvents.map(mapEvent),
    dayCharges: dayCharges.map((row) => ({ date: row.date, projectId: row.projectId }) satisfies DayCharge),
    workDays: normalizeWorkDays(settings?.workDays ?? DEFAULT_WORK_DAYS),
  };
}

export async function upsertProject(project: Project) {
  const row = await prisma.project.upsert({
    where: { id: project.id },
    create: {
      id: project.id,
      name: project.name,
      client: project.client,
      status: project.status,
      closingAmount: project.closingAmount,
      closingIncludesVat: project.closingIncludesVat,
      notes: project.notes ?? "",
      quoteSnapshot: project.quoteSnapshot == null ? Prisma.JsonNull : (project.quoteSnapshot as unknown as Prisma.InputJsonValue),
    },
    update: {
      name: project.name,
      client: project.client,
      status: project.status,
      closingAmount: project.closingAmount,
      closingIncludesVat: project.closingIncludesVat,
      notes: project.notes ?? "",
      quoteSnapshot: project.quoteSnapshot == null ? Prisma.JsonNull : (project.quoteSnapshot as unknown as Prisma.InputJsonValue),
    },
  });
  return mapProject(row);
}

export async function deleteProject(id: string) {
  await prisma.expense.deleteMany({ where: { projectId: id } });
  await prisma.project.delete({ where: { id } });
}

export async function upsertExpense(expense: Expense) {
  const row = await prisma.expense.upsert({
    where: { id: expense.id },
    create: {
      id: expense.id,
      projectId: expense.projectId,
      kind: expense.kind,
      name: expense.name,
      quantity: expense.quantity,
      unitPrice: expense.unitPrice,
      includesVat: expense.includesVat,
      date: expense.date,
      employeeId: expense.employeeId ?? null,
      payType: expense.payType ?? null,
      hours: expense.hours ?? null,
      fromTime: expense.fromTime ?? null,
      toTime: expense.toTime ?? null,
    },
    update: {
      projectId: expense.projectId,
      kind: expense.kind,
      name: expense.name,
      quantity: expense.quantity,
      unitPrice: expense.unitPrice,
      includesVat: expense.includesVat,
      date: expense.date,
      employeeId: expense.employeeId ?? null,
      payType: expense.payType ?? null,
      hours: expense.hours ?? null,
      fromTime: expense.fromTime ?? null,
      toTime: expense.toTime ?? null,
    },
  });

  if (expense.kind === "material" && expense.name.trim()) {
    const name = normalizeName(expense.name);
    const existing = await prisma.material.findFirst({ where: { name } });
    if (existing) {
      await prisma.material.update({
        where: { id: existing.id },
        data: { lastUnitPrice: expense.unitPrice, includesVat: expense.includesVat },
      });
    } else {
      await prisma.material.create({
        data: {
          id: crypto.randomUUID(),
          name,
          lastUnitPrice: expense.unitPrice,
          includesVat: expense.includesVat,
        },
      });
    }
  }

  if (expense.kind === "labor" && expense.employeeId) {
    const related = await prisma.expense.findMany({
      where: { kind: "labor", employeeId: expense.employeeId },
    });
    const latest = related.reduce((best, item) => (item.date >= best.date ? item : best));
    if (latest.id === expense.id) {
      await prisma.employee.update({
        where: { id: expense.employeeId },
        data: {
          payType: expense.payType ?? undefined,
          rate: expense.unitPrice,
          includesVat: expense.includesVat,
        },
      });
    }
  }

  return mapExpense(row);
}

export async function upsertReceipt(receipt: Receipt) {
  const row = await prisma.receipt.upsert({
    where: { id: receipt.id },
    create: receipt,
    update: {
      projectId: receipt.projectId,
      amount: receipt.amount,
      includesVat: receipt.includesVat,
      date: receipt.date,
      note: receipt.note,
    },
  });
  return mapReceipt(row);
}

export async function upsertEmployee(employee: Employee) {
  const name = normalizeName(employee.name);
  const row = await prisma.employee.upsert({
    where: { id: employee.id },
    create: { ...employee, name, role: employee.role ?? "" },
    update: {
      name,
      role: employee.role ?? "",
      payType: employee.payType,
      rate: employee.rate,
      includesVat: employee.includesVat,
    },
  });
  return mapEmployee(row);
}

export async function upsertMaterial(material: Material) {
  const row = await prisma.material.upsert({
    where: { id: material.id },
    create: material,
    update: {
      name: material.name,
      lastUnitPrice: material.lastUnitPrice,
      includesVat: material.includesVat,
    },
  });
  return mapMaterial(row);
}

export async function upsertFixed(item: FixedExpense) {
  const row = await prisma.fixedExpense.upsert({
    where: { id: item.id },
    create: item,
    update: {
      name: item.name,
      category: item.category,
      frequency: item.frequency,
      amount: item.amount,
      includesVat: item.includesVat,
    },
  });
  return mapFixed(row);
}

export async function upsertCalendarEvent(event: CalendarEvent) {
  const row = await prisma.calendarEvent.upsert({
    where: { id: event.id },
    create: event,
    update: {
      projectId: event.projectId,
      title: event.title,
      date: event.date,
      time: event.time ?? "",
      address: event.address ?? "",
      note: event.note ?? "",
    },
  });
  return mapEvent(row);
}

export async function upsertDayCharge(charge: DayCharge) {
  const row = await prisma.dayCharge.upsert({
    where: { date: charge.date },
    create: charge,
    update: { projectId: charge.projectId },
  });
  return { date: row.date, projectId: row.projectId };
}

export async function upsertWorkDays(days: number) {
  const workDays = normalizeWorkDays(days);
  const row = await prisma.settings.upsert({
    where: { id: "default" },
    create: { id: "default", workDays },
    update: { workDays },
  });
  return row.workDays;
}
