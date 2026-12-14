import { NextResponse } from "next/server";
import { loadState, upsertDayCharge } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { DayCharge } from "@/lib/types";

export async function GET() {
  const rows = await prisma.dayCharge.findMany();
  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  const body = (await request.json()) as DayCharge;
  const saved = await upsertDayCharge(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
