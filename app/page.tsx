"use client";

import { useState, useEffect, useRef, FormEvent } from "react";

type RoundData = {
  roundNumber: number;
  wordA: string;
  wordB: string;
};

type DailyPayload = {
  puzzleId: number;
  puzzleNumber: number;
  playDate: string;
  rounds: RoundData[];
  completedRun: { results: boolean[]; completedAt: string } | null;
};

const ROUND_SECONDS = 25;

type Phase = "loading" | "error" | "intro" | "playing" | "roundEnd" | "summary";

export default function Home() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [puzzle, setPuzzle] = useState<DailyPayload | null>(null);

  const [roundIdx, setRoundIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);

  const [input, setInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [lastSolvedWord, setLastSolvedWord] = useState("");
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const current = puzzle?.rounds[roundIdx];
  const totalRounds = puzzle?.rounds.length ?? 5;
  const solvedCount = results.filter(Boolean).length;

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
      finishRound(false, "");
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);

    return () => clearInterval(timer);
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
  }, [phase, roundIdx, puzzle]);

  function startGame() {
    setRoundIdx(0);
    setResults([]);
    setTimeLeft(ROUND_SECONDS);
    setInput("");
    setLastSolvedWord("");
    setWrongFlash(false);
    setPhase("playing");
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function finishRound(solved: boolean, matchedWord: string) {
    setLastSolvedWord(matchedWord);
    setResults((prev) => [...prev, solved]);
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
        finishRound(true, guess);
      } else {
        setInput("");
        setWrongFlash(true);
        setTimeout(() => setWrongFlash(false), 350);
        inputRef.current?.focus();
      }
    } finally {
      setChecking(false);
    }
  }

  async function nextRound() {
    if (!puzzle) return;

    if (roundIdx + 1 >= totalRounds) {
      setPhase("summary");
      await fetch("/api/runs/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleId: puzzle.puzzleId,
          results,
        }),
      }).catch(() => {});
    } else {
      setRoundIdx((i) => i + 1);
      setTimeLeft(ROUND_SECONDS);
      setInput("");
      setLastSolvedWord("");
      setWrongFlash(false);
      setPhase("playing");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }

  function handleShare() {
    const grid = results.map((ok) => (ok ? "🟩" : "🟥")).join("");
    const num = puzzle?.puzzleNumber ?? 1;
    const text = `The Missing Link #${num} — ${solvedCount}/${totalRounds}\n${grid}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const timerPct = (timeLeft / ROUND_SECONDS) * 100;
  const timerColor =
    timeLeft > 12
      ? "bg-emerald-600"
      : timeLeft > 6
      ? "bg-amber-500"
      : "bg-rose-600";

  const slotBase =
    "h-[4.25rem] w-full rounded-2xl border px-6 flex items-center justify-center text-center text-xl sm:text-2xl font-semibold uppercase tracking-widest transition-colors";

  return (
    <main className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg space-y-8">
        <header className="text-center space-y-1.5">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-zinc-950">
            The Missing Link
          </h1>
          <p className="text-base text-zinc-500">
            5 rounds. 25 seconds each. One word connects both.
          </p>
        </header>

        {phase === "loading" && (
          <div className="rounded-3xl bg-white border border-stone-200 shadow-xs p-8 text-center text-zinc-500">
            Loading today&apos;s puzzle...
          </div>
        )}

        {phase === "error" && (
          <div className="rounded-3xl bg-white border border-stone-200 shadow-xs p-8 text-center space-y-2">
            <p className="font-semibold text-rose-700">{errorMsg}</p>
            <p className="text-sm text-zinc-500">
              Make sure today&apos;s date exists in <code>daily_puzzles</code> and restart your dev server if you just updated <code>.env.local</code>.
            </p>
          </div>
        )}

        {phase === "intro" && puzzle && (
          <div className="rounded-3xl bg-white border border-stone-200 shadow-xs p-8 space-y-6 text-center">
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

            <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4 space-y-2">
              <div className="text-sm font-semibold uppercase tracking-widest text-zinc-800">
                SUN
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-500 py-2 text-sm font-bold uppercase tracking-widest text-emerald-800">
                FLOWER
              </div>
              <div className="text-sm font-semibold uppercase tracking-widest text-zinc-800">
                POT
              </div>
              <p className="text-xs text-zinc-500 pt-1">
                <strong>Sunflower</strong> + <strong>Flowerpot</strong>
              </p>
            </div>

            <button
              onClick={startGame}
              className="h-14 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-lg transition cursor-pointer"
            >
              Start Daily Run
            </button>
          </div>
        )}

        {(phase === "playing" || phase === "roundEnd") && current && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm font-semibold uppercase tracking-wider text-zinc-500">
                <span>Round {roundIdx + 1}</span>
                <span className={timeLeft <= 6 ? "text-rose-600" : "text-zinc-900"}>
                  {timeLeft}s
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 linear ${timerColor}`}
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className={`space-y-3.5 transition-transform ${
                wrongFlash ? "translate-x-1.5" : ""
              }`}
            >
              <div className={`${slotBase} bg-white border-stone-200 shadow-2xs text-zinc-900`}>
                {current.wordA}
              </div>

              <input
                ref={inputRef}
                type="text"
                placeholder="Missing link..."
                value={
                  phase === "roundEnd" && results[roundIdx]
                    ? lastSolvedWord
                    : input
                }
                onChange={(e) => setInput(e.target.value)}
                disabled={phase === "roundEnd" || checking}
                className={`${slotBase} placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-zinc-400 focus:outline-none ${
                  phase === "roundEnd" && results[roundIdx]
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                    : phase === "roundEnd"
                    ? "bg-rose-50 border-rose-400 text-rose-800"
                    : "bg-white border-stone-300 text-zinc-900 focus:border-zinc-900"
                }`}
              />

              <div className={`${slotBase} bg-white border-stone-200 shadow-2xs text-zinc-900`}>
                {current.wordB}
              </div>

              {phase === "playing" && (
                <button
                  type="submit"
                  disabled={checking}
                  className="h-14 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white font-semibold text-lg transition cursor-pointer"
                >
                  Submit
                </button>
              )}
            </form>

            {phase === "roundEnd" && (
              <div className="rounded-2xl bg-white border border-stone-200 shadow-xs p-5 text-center space-y-3.5">
                <p
                  className={`text-lg font-semibold ${
                    results[roundIdx] ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {results[roundIdx] ? "Got it" : "Time's up"}
                </p>
                <button
                  onClick={nextRound}
                  className="h-13 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-base transition cursor-pointer"
                >
                  {roundIdx + 1 >= totalRounds ? "See Results" : "Next Round →"}
                </button>
                <p className="text-xs text-zinc-400">Press Enter to continue</p>
              </div>
            )}
          </div>
        )}

        {phase === "summary" && (
          <div className="rounded-3xl bg-white border border-stone-200 shadow-xs p-8 space-y-6 text-center">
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

            <button
              onClick={handleShare}
              className="h-14 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-lg transition cursor-pointer"
            >
              {copied ? "Copied to clipboard!" : "Share Result"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
