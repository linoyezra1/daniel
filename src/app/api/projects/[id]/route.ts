import { NextResponse } from "next/server";
import { deleteProject, loadState, mapProject, upsertProject } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Project } from "@/lib/types";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.project.findUnique({ where: { id } });
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(mapProject(row));
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json()) as Project;
  const saved = await upsertProject({ ...body, id });
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteProject(id);
  const state = await loadState();
  return NextResponse.json({ ok: true, state });
}
