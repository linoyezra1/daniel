import { NextResponse } from "next/server";
import { loadState, mapExpense, upsertExpense } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Expense } from "@/lib/types";

export async function GET() {
  const rows = await prisma.expense.findMany({ orderBy: { date: "desc" } });
  return NextResponse.json(rows.map(mapExpense));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Expense;
  const saved = await upsertExpense(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
