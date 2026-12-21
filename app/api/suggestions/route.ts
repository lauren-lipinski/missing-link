import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const MAX_WORD_LENGTH = 32;
const MAX_NOTES_LENGTH = 200;
const RATE_LIMIT_WINDOW_MS = 10 * 60_000;
const RATE_LIMIT_MAX_REQUESTS = 5;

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
  return entry.count > RATE_LIMIT_MAX_REQUESTS;
}

function cleanWord(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    if (isRateLimited(getClientKey(req))) {
      return NextResponse.json(
        { error: "Too many suggestions right now. Try again later." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid suggestion payload." },
        { status: 400 }
      );
    }

    // Honeypot field: bots often fill hidden inputs; pretend success without saving
    const website = typeof body.website === "string" ? body.website.trim() : "";
    if (website.length > 0) {
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const wordA = cleanWord(body.wordA);
    const linkWord = cleanWord(body.linkWord);
    const wordB = cleanWord(body.wordB);
    const notesRaw = typeof body.notes === "string" ? body.notes.trim() : "";

    if (!wordA || !linkWord || !wordB) {
      return NextResponse.json(
        { error: "Please fill in top word, missing link, and bottom word." },
        { status: 400 }
      );
    }

    if (
      wordA.length > MAX_WORD_LENGTH ||
      linkWord.length > MAX_WORD_LENGTH ||
      wordB.length > MAX_WORD_LENGTH ||
      notesRaw.length > MAX_NOTES_LENGTH
    ) {
      return NextResponse.json(
        { error: "One or more fields are too long." },
        { status: 400 }
      );
    }

    const playerToken = req.cookies.get("ml_player")?.value ?? null;

    const { error } = await supabaseAdmin.from("puzzle_suggestions").insert({
      word_a: wordA,
      link_word: linkWord,
      word_b: wordB,
      notes: notesRaw || null,
      player_token: playerToken,
      status: "pending",
    });

    if (error) {
      return NextResponse.json(
        { error: "Could not save suggestion." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not save suggestion." },
      { status: 500 }
    );
  }
}
