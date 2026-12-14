import { NextResponse } from "next/server";
import { loadState, mapReceipt, upsertReceipt } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Receipt } from "@/lib/types";

export async function GET() {
  const rows = await prisma.receipt.findMany({ orderBy: { date: "desc" } });
  return NextResponse.json(rows.map(mapReceipt));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Receipt;
  const saved = await upsertReceipt(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
