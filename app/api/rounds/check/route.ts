import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, "");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const puzzleId = Number(body?.puzzleId);
  const roundNumber = Number(body?.roundNumber);
  const guess = typeof body?.guess === "string" ? body.guess : "";

  if (!puzzleId || !roundNumber || !guess.trim()) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { data: round, error } = await supabaseAdmin
    .from("puzzle_rounds")
    .select("answer, alt_answers")
    .eq("puzzle_id", puzzleId)
    .eq("round_number", roundNumber)
    .single();

  if (error || !round) {
    return NextResponse.json({ error: "Round not found" }, { status: 404 });
  }

  const normalizedGuess = normalize(guess);
  const validAnswers = [round.answer, ...(round.alt_answers ?? [])].map(normalize);
  const correct = validAnswers.includes(normalizedGuess);

  return NextResponse.json({ correct });
}
