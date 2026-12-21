import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="min-h-dvh bg-[#FAF8F5] text-zinc-900 px-5 py-12">
      <div className="max-w-lg mx-auto space-y-5">
        <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-900">
          ← Back to game
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Terms of Use</h1>
        <p className="text-sm text-zinc-600 leading-relaxed">
          The Missing Link is provided as-is for personal, non-commercial entertainment.
          Please don&apos;t attempt to scrape, automate, or disrupt the daily puzzle service.
        </p>
      </div>
    </main>
  );
}
