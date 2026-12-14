import { NextResponse } from "next/server";
import { loadState } from "@/lib/db";

export async function GET() {
  try {
    const state = await loadState();
    return NextResponse.json(state);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "failed to load state" }, { status: 500 });
  }
}
