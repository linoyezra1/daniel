import { NextResponse } from "next/server";
import { loadState, mapMaterial, upsertMaterial } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Material } from "@/lib/types";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.material.findUnique({ where: { id } });
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(mapMaterial(row));
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json()) as Material;
  const saved = await upsertMaterial({ ...body, id });
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.material.delete({ where: { id } });
  const state = await loadState();
  return NextResponse.json({ ok: true, state });
}
