import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";

function getTodayDateString() {
  // Uses server local date; swap to UTC if you prefer global midnight rollover
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function GET(req: NextRequest) {
  const playDate = req.nextUrl.searchParams.get("date") || getTodayDateString();
  let playerToken = req.cookies.get("ml_player")?.value;
  const isNewToken = !playerToken;

  if (!playerToken) {
    playerToken = crypto.randomUUID();
  }

  const { data: puzzle, error: puzzleError } = await supabaseAdmin
    .from("daily_puzzles")
    .select("id, play_date, puzzle_number")
    .eq("play_date", playDate)
    .single();

  if (puzzleError || !puzzle) {
    return NextResponse.json({ error: "No puzzle for this date" }, { status: 404 });
  }

  const { data: rounds, error: roundsError } = await supabaseAdmin
    .from("puzzle_rounds")
    .select("round_number, word_a, word_b")
    .eq("puzzle_id", puzzle.id)
    .order("round_number", { ascending: true });

  if (roundsError || !rounds) {
    return NextResponse.json({ error: "Failed to load rounds" }, { status: 500 });
  }

  const { data: existingRun } = await supabaseAdmin
    .from("daily_runs")
    .select("results, completed_at")
    .eq("puzzle_id", puzzle.id)
    .eq("player_token", playerToken)
    .maybeSingle();

  const res = NextResponse.json({
    puzzleId: puzzle.id,
    puzzleNumber: puzzle.puzzle_number,
    playDate: puzzle.play_date,
    rounds: rounds.map((r) => ({
      roundNumber: r.round_number,
      wordA: r.word_a,
      wordB: r.word_b,
    })),
    completedRun: existingRun
      ? { results: existingRun.results, completedAt: existingRun.completed_at }
      : null,
  });

  if (isNewToken) {
    res.cookies.set("ml_player", playerToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return res;
}
