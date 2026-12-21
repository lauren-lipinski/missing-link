import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function POST(req: NextRequest) {
  try {
    const playerToken = req.cookies.get("ml_player")?.value;
    if (
      !playerToken ||
      typeof playerToken !== "string" ||
      playerToken.length > 128
    ) {
      return NextResponse.json(
        { error: "Missing or invalid player token." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid run payload." },
        { status: 400 }
      );
    }

    const puzzleId = Number(body.puzzleId);
    const results = body.results;

    if (
      !Number.isInteger(puzzleId) ||
      puzzleId <= 0 ||
      !Array.isArray(results) ||
      results.length !== 5 ||
      !results.every((v) => typeof v === "boolean")
    ) {
      return NextResponse.json(
        { error: "Invalid run payload." },
        { status: 400 }
      );
    }

    // Ensure the puzzle exists before recording a completed run
    const { data: puzzle, error: puzzleErr } = await supabaseAdmin
      .from("daily_puzzles")
      .select("id")
      .eq("id", puzzleId)
      .single();

    if (puzzleErr || !puzzle) {
      return NextResponse.json(
        { error: "Puzzle not found." },
        { status: 404 }
      );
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
      return NextResponse.json(
        { error: "Failed to save run." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Could not save run." },
      { status: 500 }
    );
  }
}
