import { NextResponse } from "next/server";
import { loadState, mapProject, upsertProject } from "@/lib/db";
import { prisma } from "@/lib/prisma";
import type { Project } from "@/lib/types";

export async function GET() {
  const projects = await prisma.project.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(projects.map(mapProject));
}

export async function POST(request: Request) {
  const body = (await request.json()) as Project;
  const saved = await upsertProject(body);
  const state = await loadState();
  return NextResponse.json({ item: saved, state });
}
