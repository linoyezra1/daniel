import { NextResponse } from "next/server";
import { loadState, upsertDayCharge } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { DayCharge } from "@/lib/types";

export async function GET(_: Request, { params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const row = await prisma.dayCharge.findUnique({ where: { date } });
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(row);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const body = (await request.json()) as DayCharge;
  const saved = await upsertDayCharge({ ...body, date });
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  await prisma.dayCharge.delete({ where: { date } });
  const state = await loadState();
  return NextResponse.json({ ok: true, state });
}
