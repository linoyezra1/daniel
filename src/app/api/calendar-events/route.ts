import { NextResponse } from "next/server";
import { loadState, mapEvent, upsertCalendarEvent } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { CalendarEvent } from "@/lib/types";

export async function GET() {
  const rows = await prisma.calendarEvent.findMany({ orderBy: { date: "asc" } });
  return NextResponse.json(rows.map(mapEvent));
}

export async function POST(request: Request) {
  const body = (await request.json()) as CalendarEvent;
  const saved = await upsertCalendarEvent(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
