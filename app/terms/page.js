import Link from "next/link";

export const metadata = { title: "Terms — Alerted" };

const points = [
  ["For fun and insight — not financial advice.", "Alerted turns your statement into a story about your year. It is not financial, tax, legal or credit advice. For decisions about your money, talk to a qualified professional."],
  ["Numbers are estimates.", "Alerted reads the descriptions your bank writes, and banks write them differently. Categories, names and totals can be wrong or incomplete. Your bank statement is always the source of truth."],
  ["Not affiliated with any bank.", "Alerted is an independent project. Bank and company names that appear in your story come from your own statement."],
  ["Your data stays with you.", "Statements are read on your device and never uploaded. See the privacy page for exactly how."],
  ["You choose what to share.", "Share cards leave out names, balances and account numbers by default. If you post your card or a screen recording, you're responsible for what's in it."],
  ["Provided as is.", "Alerted is provided without warranty. We aren't liable for decisions made using it."],
];

export default function Terms() {
  return (
    <main className="no-scrollbar h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-6 pb-16 pt-8 md:px-10 md:pt-12">
        <Link href="/" className="font-display text-2xl font-extrabold tracking-tight text-lime">
          Alerted.
        </Link>
        <h1 className="mt-10 font-display text-[38px] font-bold leading-[1.02] tracking-tight md:text-6xl">The short terms.</h1>
        <ol className="mt-10 space-y-6">
          {points.map(([title, body], k) => (
            <li key={title} className="flex gap-4">
              <span className="font-display text-xl font-extrabold text-lime">{String(k + 1).padStart(2, "0")}</span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-dim">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex gap-4 text-sm">
          <Link href="/privacy" className="text-lime underline-offset-4 hover:underline">
            Privacy
          </Link>
          <Link href="/" className="text-dim underline-offset-4 hover:underline">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
