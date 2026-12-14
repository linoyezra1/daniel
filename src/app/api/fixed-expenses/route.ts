import { NextResponse } from "next/server";
import { loadState, mapFixed, upsertFixed } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { FixedExpense } from "@/lib/types";

export async function GET() {
  const rows = await prisma.fixedExpense.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(rows.map(mapFixed));
}

export async function POST(request: Request) {
  const body = (await request.json()) as FixedExpense;
  const saved = await upsertFixed(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
