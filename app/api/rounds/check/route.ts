import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const puzzleId = Number(body?.puzzleId);
    const roundNumber = Number(body?.roundNumber);
    const reveal = Boolean(body?.reveal);
    const guess = typeof body?.guess === "string" ? body.guess : "";

    if (!puzzleId || !roundNumber) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const { data: round, error } = await supabaseAdmin
      .from("puzzle_rounds")
      .select("answer, phrase_a, phrase_b")
      .eq("puzzle_id", puzzleId)
      .eq("round_number", roundNumber)
      .single();

    if (error || !round) {
      return NextResponse.json(
        { error: "Round not found." },
        { status: 404 }
      );
    }

    if (reveal) {
      return NextResponse.json({
        correct: false,
        answer: round.answer,
        phraseA: round.phrase_a ?? null,
        phraseB: round.phrase_b ?? null,
      });
    }

    const normalizedGuess = normalize(guess);
    const normalizedAnswer = normalize(round.answer);
    const correct =
      normalizedGuess.length > 0 && normalizedGuess === normalizedAnswer;

    return NextResponse.json({
      correct,
      ...(correct
        ? {
            answer: round.answer,
            phraseA: round.phrase_a ?? null,
            phraseB: round.phrase_b ?? null,
          }
        : {}),
    });
  } catch {
    return NextResponse.json(
      { error: "Could not check answer." },
      { status: 500 }
    );
  }
}
