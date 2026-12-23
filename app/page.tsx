"use client";

import { useState, useEffect, useRef, FormEvent } from "react";
import Link from "next/link";

type RoundData = {
  roundNumber: number;
  wordA: string;
  wordB: string;
};

type PlayerStats = {
  currentStreak: number;
  maxStreak: number;
  totalPlayed: number;
};

type RoundReview = {
  roundNumber: number;
  wordA: string;
  answer: string;
  wordB: string;
  percentCorrect: number;
};

type DailyPayload = {
  puzzleId: number;
  puzzleNumber: number;
  playDate: string;
  rounds: RoundData[];
  completedRun: { results: boolean[]; completedAt: string } | null;
  stats?: PlayerStats;
  review?: RoundReview[] | null;
};

const ROUND_SECONDS = 40;

type Phase = "loading" | "error" | "intro" | "playing" | "roundEnd" | "summary";

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d)
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
}

function ChainConnector({
  state,
}: {
  state: "idle" | "solved" | "missed";
}) {
  const lineColor =
    state === "solved"
      ? "bg-emerald-500"
      : state === "missed"
      ? "bg-rose-400"
      : "bg-stone-300";

  const pillColor =
    state === "solved"
      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
      : state === "missed"
      ? "border-rose-400 bg-rose-50 text-rose-600"
      : "border-stone-300 bg-[#FAF8F5] text-zinc-500";

  return (
    <div className="w-full flex flex-col items-center justify-center -my-1 relative z-10 pointer-events-none">
      <div className={`w-0.5 h-2 transition-colors duration-300 ${lineColor}`} />
      <div
        className={`h-6 w-6 rounded-full border flex items-center justify-center text-[11px] font-bold leading-none transition-colors duration-300 ${pillColor}`}
      >
        {state === "solved" ? (
          "✓"
        ) : state === "missed" ? (
          "×"
        ) : (
          <svg
            viewBox="0 0 12 12"
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 2v8M3.8 4.2 6 2l2.2 2.2M3.8 7.8 6 10l2.2-2.2" />
          </svg>
        )}
      </div>
      <div className={`w-0.5 h-2 transition-colors duration-300 ${lineColor}`} />
    </div>
  );
}

export default function Home() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [puzzle, setPuzzle] = useState<DailyPayload | null>(null);
  const [stats, setStats] = useState<PlayerStats>({
    currentStreak: 0,
    maxStreak: 0,
    totalPlayed: 0,
  });
  const [review, setReview] = useState<RoundReview[] | null>(null);

  const [roundIdx, setRoundIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);

  const [input, setInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [lastSolvedWord, setLastSolvedWord] = useState("");
  const [revealedAnswer, setRevealedAnswer] = useState("");
  const [revealedPhrases, setRevealedPhrases] = useState<{
    a: string;
    b: string;
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Suggestion box state (queued for manual approval in Supabase)
  const [suggestionOpen, setSuggestionOpen] = useState(false);
  const [wordAInput, setWordAInput] = useState("");
  const [linkWordInput, setLinkWordInput] = useState("");
  const [wordBInput, setWordBInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submittingIdea, setSubmittingIdea] = useState(false);
  const [ideaFeedback, setIdeaFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = puzzle?.rounds[roundIdx];
  const totalRounds = puzzle?.rounds.length ?? 5;
  const solvedCount = results.filter(Boolean).length;

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2200);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    async function loadDaily() {
      try {
        const res = await fetch("/api/daily", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data?.error || "Could not load today's puzzle.");
          setPhase("error");
          return;
        }
        setPuzzle(data);
        if (data.stats) {
          setStats(data.stats);
        }
        if (Array.isArray(data.review)) {
          setReview(data.review);
        }
        if (data.completedRun?.results) {
          setResults(data.completedRun.results);
          setPhase("summary");
        } else {
          setPhase("intro");
        }
      } catch {
        setErrorMsg("Network error loading today's puzzle.");
        setPhase("error");
      }
    }
    loadDaily();
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;

    if (timeLeft <= 0) {
      handleTimeout();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeLeft]);

  useEffect(() => {
    if (phase !== "roundEnd") return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Enter") {
        e.preventDefault();
        nextRound();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIdx, puzzle, results]);

  function startGame() {
    setRoundIdx(0);
    setResults([]);
    setTimeLeft(ROUND_SECONDS);
    setInput("");
    setLastSolvedWord("");
    setRevealedAnswer("");
    setRevealedPhrases(null);
    setWrongFlash(false);
    setReview(null);
    setPhase("playing");
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  async function handleTimeout() {
    if (!puzzle || !current || phase !== "playing") return;

    let answer = "";
    let phrases: { a: string; b: string } | null = null;
    try {
      const res = await fetch("/api/rounds/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleId: puzzle.puzzleId,
          roundNumber: current.roundNumber,
          reveal: true,
        }),
      });
      const data = await res.json();
      if (typeof data?.answer === "string") {
        answer = data.answer;
      }
      if (typeof data?.phraseA === "string" && typeof data?.phraseB === "string") {
        phrases = { a: data.phraseA, b: data.phraseB };
      }
    } catch {
      // Ignore network hiccup on reveal
    }

    setLastSolvedWord("");
    setRevealedAnswer(answer);
    setRevealedPhrases(phrases);
    setResults((prev) => [...prev, false]);
    setPhase("roundEnd");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (phase !== "playing" || !input.trim() || !puzzle || !current || checking) return;

    const guess = input.trim();
    setChecking(true);

    try {
      const res = await fetch("/api/rounds/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleId: puzzle.puzzleId,
          roundNumber: current.roundNumber,
          guess,
        }),
      });
      const data = await res.json();

      if (data?.correct) {
        const canonical = typeof data?.answer === "string" ? data.answer : guess;
        setLastSolvedWord(canonical);
        setRevealedAnswer(canonical);
        if (typeof data?.phraseA === "string" && typeof data?.phraseB === "string") {
          setRevealedPhrases({ a: data.phraseA, b: data.phraseB });
        } else {
          setRevealedPhrases(null);
        }
        setResults((prev) => [...prev, true]);
        setPhase("roundEnd");
      } else {
        setInput("");
        setWrongFlash(true);
        setTimeout(() => setWrongFlash(false), 380);
        inputRef.current?.focus();
      }
    } finally {
      setChecking(false);
    }
  }

  async function nextRound() {
    if (!puzzle) return;

    if (roundIdx + 1 >= totalRounds) {
      setStats((prev) => {
        const nextStreak = prev.currentStreak + 1;
        return {
          currentStreak: nextStreak,
          maxStreak: Math.max(prev.maxStreak, nextStreak),
          totalPlayed: prev.totalPlayed + 1,
        };
      });
      setPhase("summary");
      await fetch("/api/runs/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleId: puzzle.puzzleId,
          results,
        }),
      }).catch(() => {});

      // Refresh daily payload so answers + % solved appear immediately
      try {
        const refreshRes = await fetch("/api/daily", { cache: "no-store" });
        const refreshData = await refreshRes.json();
        if (Array.isArray(refreshData?.review)) {
          setReview(refreshData.review);
        }
      } catch {
        // Ignore refresh hiccup
      }
    } else {
      setRoundIdx((i) => i + 1);
      setTimeLeft(ROUND_SECONDS);
      setInput("");
      setLastSolvedWord("");
      setRevealedAnswer("");
      setRevealedPhrases(null);
      setWrongFlash(false);
      setPhase("playing");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }

  async function handleShare() {
    const grid = results.map((ok) => (ok ? "🟩" : "🟥")).join("");
    const num = puzzle?.puzzleNumber ?? 1;
    const url = typeof window !== "undefined" ? window.location.origin : "";
    const streakLine =
      stats.currentStreak >= 2 ? `\n🔥 ${stats.currentStreak}-day streak` : "";
    const text = `The Missing Link #${num} — ${solvedCount}/${totalRounds}${streakLine}\n${grid}\n${url}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        showToast("Share sheet opened");
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
      showToast("Copied to clipboard");
    } catch {
      showToast("Couldn't copy automatically");
    }
  }

  async function handleCopyLink() {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast("Link copied!");
    } catch {
      showToast("Couldn't copy link");
    }
  }

  async function handleSuggestionSubmit(e: FormEvent) {
    e.preventDefault();
    if (submittingIdea) return;

    setIdeaFeedback(null);
    setSubmittingIdea(true);

    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wordA: wordAInput,
          linkWord: linkWordInput,
          wordB: wordBInput,
          notes: notesInput,
          website: honeypot,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setIdeaFeedback({
          type: "error",
          text: data?.error || "Could not submit suggestion.",
        });
        return;
      }

      setWordAInput("");
      setLinkWordInput("");
      setWordBInput("");
      setNotesInput("");
      setIdeaFeedback({
        type: "success",
        text: "Sent for review! Thanks for the idea.",
      });
      showToast("Idea queued for review");
    } catch {
      setIdeaFeedback({
        type: "error",
        text: "Network error submitting suggestion.",
      });
    } finally {
      setSubmittingIdea(false);
    }
  }

  const timerPct = (timeLeft / ROUND_SECONDS) * 100;
  const timerColor =
    timeLeft > 20
      ? "bg-emerald-600"
      : timeLeft > 10
      ? "bg-amber-500"
      : "bg-rose-600";

  const slotBase =
    "h-16 sm:h-[4.25rem] w-full rounded-2xl border px-5 flex items-center justify-center text-center text-xl sm:text-2xl font-semibold uppercase tracking-widest leading-none transition-all duration-200";

  const roundSolved = Boolean(results[roundIdx]);
  const linkState: "idle" | "solved" | "missed" =
    phase === "roundEnd" ? (roundSolved ? "solved" : "missed") : "idle";

  return (
    <main className="ml-kirlian-bg min-h-dvh text-zinc-900 flex flex-col items-center justify-center px-4 sm:px-5 py-5 sm:py-10">
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-full bg-zinc-950/95 text-white text-xs font-medium px-4 py-2 shadow-lg border border-white/15 animate-ml-fade-up"
        >
          {toastMsg}
        </div>
      )}

      <div className="relative z-10 w-full max-w-lg space-y-4 sm:space-y-6">
        <header className="text-center space-y-1.5">
          {puzzle && (
            <div className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white/90 backdrop-blur-xs px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-zinc-500 shadow-2xs">
              <span>Daily #{puzzle.puzzleNumber}</span>
              <span className="text-stone-300">•</span>
              <span>{formatShortDate(puzzle.playDate)}</span>
            </div>
          )}
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950">
            The Missing Link
          </h1>
          <p className="text-sm sm:text-base text-zinc-500">
            5 rounds. {ROUND_SECONDS} seconds each. One word connects both.
          </p>
        </header>

        {phase === "loading" && (
          <div className="rounded-3xl bg-white/95 backdrop-blur-xs border border-stone-200 shadow-xs p-8 text-center text-zinc-500">
            Loading today&apos;s puzzle...
          </div>
        )}

        {phase === "error" && (
          <div className="rounded-3xl bg-white/95 backdrop-blur-xs border border-stone-200 shadow-xs p-8 text-center space-y-4">
            <p className="font-semibold text-zinc-900">{errorMsg}</p>
            <p className="text-sm text-zinc-500">
              Give it a moment and try again.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="h-11 px-6 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-sm transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {phase === "intro" && puzzle && (
          <div className="animate-ml-fade-up rounded-3xl bg-white/95 backdrop-blur-xs border border-stone-200 shadow-xs p-6 sm:p-8 space-y-5 text-center">
            <div className="space-y-2">
              <p className="text-base text-zinc-700 leading-relaxed">
                Find the one word that works at the end of the top word{" "}
                <span className="font-semibold text-zinc-950">and</span> the
                start of the bottom word.
              </p>
              <p className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
                Example
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4 flex flex-col items-center">
              <div className="w-full rounded-xl bg-white border border-stone-200 py-2 text-sm font-semibold uppercase tracking-widest text-zinc-800">
                SUN
              </div>
              <ChainConnector state="solved" />
              <div className="w-full rounded-xl bg-emerald-50 border border-emerald-500 py-2 text-sm font-bold uppercase tracking-widest text-emerald-800">
                FLOWER
              </div>
              <ChainConnector state="solved" />
              <div className="w-full rounded-xl bg-white border border-stone-200 py-2 text-sm font-semibold uppercase tracking-widest text-zinc-800">
                POT
              </div>
              <p className="text-xs text-zinc-500 pt-3">
                <strong>Sunflower</strong> + <strong>Flowerpot</strong>
              </p>
            </div>

            <button
              onClick={startGame}
              className="h-13 sm:h-14 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-lg transition cursor-pointer"
            >
              Start Daily Run
            </button>
          </div>
        )}

        {(phase === "playing" || phase === "roundEnd") && current && (
          <div key={roundIdx} className="animate-ml-fade-up space-y-3.5 sm:space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  {Array.from({ length: totalRounds }).map((_, i) => {
                    const done = i < results.length;
                    const isCurrent = i === roundIdx && phase === "playing";
                    return (
                      <div
                        key={i}
                        className={`h-2.5 rounded-full transition-all duration-300 ${
                          done
                            ? results[i]
                              ? "w-7 bg-emerald-500"
                              : "w-7 bg-rose-500"
                            : isCurrent
                            ? "w-7 bg-zinc-900 animate-pulse"
                            : "w-2.5 bg-stone-300"
                        }`}
                      />
                    );
                  })}
                </div>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    timeLeft <= 6 ? "text-rose-600" : "text-zinc-900"
                  }`}
                >
                  {timeLeft}s
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-stone-200/90 overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 linear ${timerColor}`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className={`flex flex-col ${wrongFlash ? "animate-ml-shake" : ""}`}
            >
              <div className={`${slotBase} bg-white/95 border-stone-200 shadow-2xs text-zinc-900`}>
                {current.wordA}
              </div>

              <ChainConnector state={linkState} />

              {phase === "roundEnd" ? (
                <div
                  className={`${slotBase} ${
                    roundSolved
                      ? "animate-ml-pop bg-emerald-50 border-emerald-500 text-emerald-800"
                      : "bg-rose-50 border-rose-400 text-rose-800"
                  }`}
                >
                  {roundSolved ? lastSolvedWord : revealedAnswer || "Time's up"}
                </div>
              ) : (
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Missing link..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={checking}
                  className={`${slotBase} placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-zinc-400 focus:outline-none bg-white/95 border-stone-300 text-zinc-900 focus:border-zinc-900`}
                />
              )}

              <ChainConnector state={linkState} />

              <div className={`${slotBase} bg-white/95 border-stone-200 shadow-2xs text-zinc-900`}>
                {current.wordB}
              </div>

              {phase === "playing" && (
                <button
                  type="submit"
                  disabled={checking}
                  className="mt-3.5 h-13 sm:h-14 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white font-semibold text-lg transition cursor-pointer"
                >
                  Submit
                </button>
              )}
            </form>

            {phase === "roundEnd" && (
              <div className="animate-ml-fade-up rounded-2xl bg-white/95 backdrop-blur-xs border border-stone-200 shadow-xs p-4 sm:p-5 text-center space-y-3">
                <div className="space-y-1.5">
                  <p
                    className={`text-base sm:text-lg font-semibold ${
                      roundSolved ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {roundSolved ? "Got it!" : "Time's up!"}
                  </p>
                  {revealedPhrases ? (
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF8F5] border border-stone-200 px-4 py-1 text-xs sm:text-sm text-zinc-700">
                      <strong className="text-zinc-950">{revealedPhrases.a}</strong>
                      <span className="text-stone-400">+</span>
                      <strong className="text-zinc-950">{revealedPhrases.b}</strong>
                    </div>
                  ) : (
                    revealedAnswer && (
                      <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF8F5] border border-stone-200 px-4 py-1 text-xs sm:text-sm text-zinc-700">
                        <strong className="text-zinc-950">
                          {current.wordA} {revealedAnswer}
                        </strong>
                        <span className="text-stone-400">+</span>
                        <strong className="text-zinc-950">
                          {revealedAnswer} {current.wordB}
                        </strong>
                      </div>
                    )
                  )}
                </div>
                <button
                  onClick={nextRound}
                  className="h-12 sm:h-13 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-base transition cursor-pointer"
                >
                  {roundIdx + 1 >= totalRounds ? "See Results" : "Next Round →"}
                </button>
              </div>
            )}
          </div>
        )}

        {phase === "summary" && (
          <div className="animate-ml-fade-up rounded-3xl bg-white/95 backdrop-blur-xs border border-stone-200 shadow-xs p-6 sm:p-8 space-y-6 text-center">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Daily Run Complete
              </p>
              <p className="text-5xl font-bold text-zinc-950">
                {solvedCount} / {totalRounds}
              </p>
            </div>

            <div className="flex justify-center gap-3 text-3xl">
              {results.map((ok, i) => (
                <span key={i}>{ok ? "🟩" : "🟥"}</span>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF8F5] border border-stone-200 px-4 py-2 text-sm font-semibold text-zinc-800">
              <span>Streak</span>
              <span className="text-stone-300">•</span>
              <span className="tabular-nums text-zinc-950">
                {stats.currentStreak} {stats.currentStreak === 1 ? "day" : "days"}
              </span>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleShare}
                className="h-13 sm:h-14 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-lg transition cursor-pointer"
              >
                {copiedShare ? "Copied score + link!" : "Share Result"}
              </button>

              <button
                onClick={handleCopyLink}
                className="h-12 w-full rounded-2xl bg-stone-100 hover:bg-stone-200 text-zinc-800 font-medium text-base transition cursor-pointer"
              >
                {copiedLink ? "Link copied!" : "Copy Game Link"}
              </button>
            </div>

            {review && review.length > 0 && (
              <div className="pt-4 border-t border-stone-200/80 text-left space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <span>Today&apos;s Answers</span>
                  <span>{review.length} rounds</span>
                </div>
                <div className="space-y-2">
                  {review.map((item, i) => {
                    const ok = Boolean(results[i]);
                    return (
                      <div
                        key={item.roundNumber}
                        className="rounded-2xl bg-[#FAF8F5] border border-stone-200 px-3.5 py-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                ok
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-rose-100 text-rose-600"
                              }`}
                            >
                              {ok ? "✓" : "×"}
                            </span>
                            <span className="truncate font-medium text-zinc-800">
                              <span className="text-zinc-400 mr-1.5">
                                {item.roundNumber}.
                              </span>
                              {item.wordA}{" "}
                              <strong className="text-zinc-950 uppercase tracking-wide">
                                {item.answer}
                              </strong>{" "}
                              {item.wordB}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-zinc-500">
                            {item.percentCorrect}% solved
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-stone-200/80 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              ok ? "bg-emerald-500" : "bg-stone-400"
                            }`}
                            style={{ width: `${item.percentCorrect}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-stone-200/80 text-left">
              <button
                type="button"
                onClick={() => {
                  setSuggestionOpen((prev) => !prev);
                  setIdeaFeedback(null);
                }}
                className="w-full flex items-center justify-between text-xs font-medium text-zinc-500 hover:text-zinc-800 transition cursor-pointer py-1"
              >
                <span>Have any ideas to add? Pitch a word chain</span>
                <span>{suggestionOpen ? "−" : "+"}</span>
              </button>

              {suggestionOpen && (
                <form
                  onSubmit={handleSuggestionSubmit}
                  className="mt-3 rounded-2xl bg-[#FAF8F5] border border-stone-200 p-3.5 space-y-2.5"
                >
                  <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    className="hidden"
                    aria-hidden="true"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Top word"
                      value={wordAInput}
                      onChange={(e) => setWordAInput(e.target.value)}
                      maxLength={32}
                      required
                      className="h-10 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-medium uppercase tracking-wider text-zinc-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      placeholder="Missing link"
                      value={linkWordInput}
                      onChange={(e) => setLinkWordInput(e.target.value)}
                      maxLength={32}
                      required
                      className="h-10 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-medium uppercase tracking-wider text-zinc-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      placeholder="Bottom word"
                      value={wordBInput}
                      onChange={(e) => setWordBInput(e.target.value)}
                      maxLength={32}
                      required
                      className="h-10 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-medium uppercase tracking-wider text-zinc-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                    />
                  </div>

                  <input
                    type="text"
                    placeholder="Optional note (e.g., SUN + FLOWER + POT)"
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    maxLength={200}
                    className="h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
                  />

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-zinc-400">
                      Reviewed manually before publishing.
                    </span>
                    <button
                      type="submit"
                      disabled={submittingIdea}
                      className="h-9 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer shrink-0"
                    >
                      {submittingIdea ? "Sending..." : "Send Idea"}
                    </button>
                  </div>

                  {ideaFeedback && (
                    <p
                      className={`text-xs ${
                        ideaFeedback.type === "success"
                          ? "text-emerald-700"
                          : "text-rose-600"
                      }`}
                    >
                      {ideaFeedback.text}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        )}

        <footer className="text-center text-xs text-zinc-400 flex items-center justify-center gap-3">
          <Link href="/privacy" className="hover:text-zinc-700 transition">
            Privacy Policy
          </Link>
          <span className="text-stone-300">•</span>
          <Link href="/terms" className="hover:text-zinc-700 transition">
            Terms of Use
          </Link>
        </footer>
      </div>
    </main>
  );
}
