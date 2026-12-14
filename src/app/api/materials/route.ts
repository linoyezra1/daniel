import { NextResponse } from "next/server";
import { loadState, mapMaterial, upsertMaterial } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Material } from "@/lib/types";

export async function GET() {
  const rows = await prisma.material.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(rows.map(mapMaterial));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Material;
  const saved = await upsertMaterial(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
