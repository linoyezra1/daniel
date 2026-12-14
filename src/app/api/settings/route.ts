import { NextResponse } from "next/server";
import { loadState, upsertWorkDays } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import { DEFAULT_WORK_DAYS, normalizeWorkDays } from "@/lib/calc";

export async function GET() {
  const settings = await prisma.settings.findUnique({ where: { id: "default" } });
  return NextResponse.json({ workDays: normalizeWorkDays(settings?.workDays ?? DEFAULT_WORK_DAYS) });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { workDays: number };
  const workDays = await upsertWorkDays(body.workDays);
  const state = await loadState();
  return NextResponse.json({ workDays, state });
}

export async function PATCH(request: Request) {
  return POST(request);
}
