import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid() {
  return crypto.randomUUID();
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDate(iso: string) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!d || !m || !y) return iso;
  return `${d}.${m}.${y}`;
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return "—";
  const hasCents = Math.abs(amount - Math.round(amount)) > 0.001;
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatPercent(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString("he-IL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function formatQty(n: number) {
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function hoursToClock(hours?: number | null) {
  if (hours == null || !Number.isFinite(hours) || hours <= 0) return "";
  const total = Math.round(hours * 60);
  const hour = Math.min(23, Math.floor(total / 60));
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function clockToHours(value: string) {
  if (!value || value === "00:00") return NaN;
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return NaN;
  const hours = hour + minute / 60;
  return hours > 0 ? hours : NaN;
}

export function clockRangeHours(from: string, to: string) {
  if (!from || !to) return NaN;
  const endRaw = clockToMinutes(to);
  const startRaw = clockToMinutes(from);
  if (!Number.isFinite(endRaw) || !Number.isFinite(startRaw)) return NaN;
  let minutes = endRaw - startRaw;
  if (minutes <= 0) minutes += 24 * 60;
  return minutes / 60;
}

function clockToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return NaN;
  return hour * 60 + minute;
}

export function formatTimeRange(from?: string, to?: string) {
  if (from && to) return `${from}–${to}`;
  return "";
}

export function parseAmount(raw: string): number {
  const n = Number(raw.trim().replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export function daysLabel(n: number) {
  if (n === 1) return "יום עבודה אחד";
  return `${n} ימי עבודה`;
}

export function peopleLabel(n: number) {
  if (n === 1) return "עובד אחד";
  return `${n} עובדים`;
}
