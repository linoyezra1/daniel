import { NextResponse } from "next/server";
import { loadState, mapReceipt, upsertReceipt } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Receipt } from "@/lib/types";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.receipt.findUnique({ where: { id } });
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(mapReceipt(row));
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json()) as Receipt;
  const saved = await upsertReceipt({ ...body, id });
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.receipt.delete({ where: { id } });
  const state = await loadState();
  return NextResponse.json({ ok: true, state });
}
