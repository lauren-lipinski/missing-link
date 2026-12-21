import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  const playerToken = req.cookies.get("ml_player")?.value;
  if (!playerToken) {
    return NextResponse.json({ error: "Missing player token" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const puzzleId = Number(body?.puzzleId);
  const results = body?.results;

  if (
    !puzzleId ||
    !Array.isArray(results) ||
    results.length !== 5 ||
    !results.every((v) => typeof v === "boolean")
  ) {
    return NextResponse.json({ error: "Invalid run payload" }, { status: 400 });
  }

  const { error } = await supabaseAdmin.from("daily_runs").upsert(
    {
      puzzle_id: puzzleId,
      player_token: playerToken,
      results,
      completed_at: new Date().toISOString(),
    },
    { onConflict: "puzzle_id,player_token", ignoreDuplicates: true }
  );

  if (error) {
    return NextResponse.json({ error: "Failed to save run" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
