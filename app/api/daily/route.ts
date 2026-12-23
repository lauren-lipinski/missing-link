import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";

function getTodayDateString() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function computeStats(playDates: string[], today: string) {
  const uniqueDates = Array.from(new Set(playDates)).sort();
  const totalPlayed = uniqueDates.length;

  if (totalPlayed === 0) {
    return { currentStreak: 0, maxStreak: 0, totalPlayed: 0 };
  }

  let maxStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    if (uniqueDates[i] === addDays(uniqueDates[i - 1], 1)) {
      running += 1;
      if (running > maxStreak) maxStreak = running;
    } else {
      running = 1;
    }
  }

  const dateSet = new Set(uniqueDates);
  let cursor = dateSet.has(today)
    ? today
    : dateSet.has(addDays(today, -1))
    ? addDays(today, -1)
    : null;

  let currentStreak = 0;
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak, maxStreak, totalPlayed };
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

  // Note: swap `answer` to whatever your answer column is named in `puzzle_rounds` if different
  const { data: rounds, error: roundsError } = await supabaseAdmin
    .from("puzzle_rounds")
    .select("round_number, word_a, word_b, answer")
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

  let stats = { currentStreak: 0, maxStreak: 0, totalPlayed: 0 };

  if (!isNewToken) {
    const { data: history } = await supabaseAdmin
      .from("daily_runs")
      .select("puzzle_id")
      .eq("player_token", playerToken);

    if (history && history.length > 0) {
      const puzzleIds = history.map((h) => h.puzzle_id);
      const { data: puzzleDates } = await supabaseAdmin
        .from("daily_puzzles")
        .select("play_date")
        .in("id", puzzleIds);

      if (puzzleDates && puzzleDates.length > 0) {
        stats = computeStats(
          puzzleDates.map((p) => p.play_date),
          playDate
        );
      }
    }
  }

  // Only reveal answers + global solve % after this player has finished the puzzle
  let review:
    | {
        roundNumber: number;
        wordA: string;
        answer: string;
        wordB: string;
        percentCorrect: number;
      }[]
    | null = null;

  if (existingRun) {
    const { data: allRuns } = await supabaseAdmin
      .from("daily_runs")
      .select("results")
      .eq("puzzle_id", puzzle.id);

    const totalRuns = allRuns?.length ?? 0;

    review = rounds.map((r, idx) => {
      let correctCount = 0;
      if (allRuns && totalRuns > 0) {
        for (const run of allRuns) {
          if (Array.isArray(run.results) && run.results[idx] === true) {
            correctCount += 1;
          }
        }
      }
      return {
        roundNumber: r.round_number,
        wordA: r.word_a,
        answer: r.answer,
        wordB: r.word_b,
        percentCorrect:
          totalRuns > 0 ? Math.round((correctCount / totalRuns) * 100) : 0,
      };
    });
  }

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
    stats,
    review,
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
