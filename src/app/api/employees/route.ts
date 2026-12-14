import { NextResponse } from "next/server";
import { loadState, mapEmployee, upsertEmployee } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Employee } from "@/lib/types";

export async function GET() {
  const rows = await prisma.employee.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(rows.map(mapEmployee));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Employee;
  const saved = await upsertEmployee(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
