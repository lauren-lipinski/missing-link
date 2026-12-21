import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const MAX_GUESS_LENGTH = 64;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 45;

// Lightweight in-memory limiter (resets on cold starts; good baseline protection)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function getClientKey(req: NextRequest): string {
  const token = req.cookies.get("ml_player")?.value;
  if (token) return `t:${token.slice(0, 64)}`;
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0]?.trim() : "unknown";
  return `ip:${ip}`;
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  entry.count += 1;
  if (entry.count > RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  return false;
}

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    if (isRateLimited(getClientKey(req))) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const puzzleId = Number(body.puzzleId);
    const roundNumber = Number(body.roundNumber);
    const reveal = body.reveal === true;
    const rawGuess = typeof body.guess === "string" ? body.guess : "";

    if (
      !Number.isInteger(puzzleId) ||
      puzzleId <= 0 ||
      !Number.isInteger(roundNumber) ||
      roundNumber < 1 ||
      roundNumber > 5
    ) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    if (!reveal && rawGuess.length > MAX_GUESS_LENGTH) {
      return NextResponse.json(
        { error: "Guess is too long." },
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

    const normalizedGuess = normalize(rawGuess);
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
