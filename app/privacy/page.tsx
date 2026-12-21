import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-[#FAF8F5] text-zinc-900 px-5 py-12">
      <div className="max-w-lg mx-auto space-y-5">
        <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-900">
          ← Back to game
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-zinc-600 leading-relaxed">
          The Missing Link stores an anonymous session cookie (<code>ml_player</code>)
          solely to remember whether you have already completed today&apos;s daily run.
          No account, name, or email is required to play.
        </p>
        <p className="text-sm text-zinc-600 leading-relaxed">
          If third-party advertising (such as Google AdSense) is enabled in the future,
          those providers may use cookies to serve relevant ads in accordance with their
          own privacy policies.
        </p>
      </div>
    </main>
  );
}
