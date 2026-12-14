import { NextResponse } from "next/server";
import { loadState, mapEvent, upsertCalendarEvent } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { CalendarEvent } from "@/lib/types";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.calendarEvent.findUnique({ where: { id } });
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(mapEvent(row));
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json()) as CalendarEvent;
  const saved = await upsertCalendarEvent({ ...body, id });
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.calendarEvent.delete({ where: { id } });
  const state = await loadState();
  return NextResponse.json({ ok: true, state });
}
