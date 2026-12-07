import Link from "next/link";

export const metadata = { title: "Privacy — Alerted" };

const points = [
  ["Your statement never leaves your device.", "Alerted reads your PDF or CSV inside your browser. There is no server receiving it, no database, and no account to sign up for."],
  ["Nothing is saved.", "Your data lives only in this tab's memory. No cookies, no local storage, nothing in the link. Close or reload the tab and it's gone. You can also tap “Clear my data” at the end of your story."],
  ["The browser itself blocks sending.", "Alerted ships with a security policy (Content-Security-Policy: connect-src 'self') that tells your browser to refuse any connection to another website. Even if a library misbehaved, your statement couldn't be sent out."],
  ["Your account name is only used to spot your own accounts.", "If a statement header shows the account name, Alerted uses it — in memory only — to recognise transfers between your own accounts, so they aren't counted as spending. It's never shown or shared."],
  ["Only what the story needs is kept.", "From each line we keep the date, the amount, whether it was money in or out, and the description. Long numbers — account numbers, card numbers, phone numbers, references — are masked straight away."],
  ["No trackers.", "No Google Analytics, no ad pixels, no chat widgets. Fonts and the PDF reader are served from Alerted itself, not from other companies."],
  ["Locked PDFs stay locked to you.", "If your bank locked the statement with a password, you type it here and it's used once to open the file on your device. It isn't stored or sent."],
  ["Names and numbers are for your eyes only.", "Your story can show who you sent money to, who sent you money, and the number you topped up most. These stay on your device, phone numbers are partly masked, “Hide names” blurs them for screen recordings — and they are never on the share card."],
  ["Share cards are safe by default.", "Your share image is drawn on your device and never shows account numbers, balances or names of people you sent money to. “Hide amounts” is on by default."],
  ["We never ask for your bank login.", "Not your username, password, PIN, token or OTP — ever. If a “Wrapped” site asks for those, close it."],
];

export default function Privacy() {
  return (
    <main className="no-scrollbar h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-6 pb-16 pt-8 md:px-10 md:pt-12">
        <Link href="/" className="font-display text-2xl font-extrabold tracking-tight text-lime">
          Alerted.
        </Link>
        <h1 className="mt-10 font-display text-[38px] font-bold leading-[1.02] tracking-tight md:text-6xl">We can&apos;t see your statement. Here&apos;s why.</h1>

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

        <section className="mt-12 rounded-[24px] bg-panel p-6">
          <h2 className="font-display text-2xl font-bold">Check it yourself</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-dim">
            <li>On a laptop, open Alerted in Chrome and press F12 (or right-click → Inspect).</li>
            <li>Open the <span className="text-snow">Network</span> tab.</li>
            <li>Upload your statement and watch your story.</li>
            <li>You&apos;ll see the app&apos;s own files load — and nothing carrying your statement going out.</li>
          </ol>
        </section>

        <section className="mt-6 text-sm leading-relaxed text-dim">
          <h2 className="font-semibold text-snow">The honest limits</h2>
          <p className="mt-2">
            We can only protect what happens inside Alerted. If someone else uses your phone, or you post your share card, that&apos;s outside our control. Alerted is an independent project and isn&apos;t affiliated with any bank. Because it doesn&apos;t collect or store personal data, it keeps Nigeria Data Protection Act 2023 obligations to a minimum — but if anything here ever changes, this page will say so first.
          </p>
        </section>

        <p className="mt-8 text-xs text-dim">
          Photos on Unsplash by Seun Idowu, Ben Iwara, Sunday Abegunde, Ahmad Jaafar, Umair Ali Asad, Ahmed Nasiru, Sthembile Nobathana, Helcim Payments and Andra C. Taylor Jr.
        </p>

        <p className="mt-2 text-xs text-dim">
          <Link href="/terms" className="underline underline-offset-4">
            Terms
          </Link>{" "}
          · For fun, not financial advice.
        </p>

        <Link href="/upload" className="mt-6 block rounded-full bg-lime py-4 text-center text-sm font-semibold text-night md:max-w-xs">
          Upload my statement
        </Link>
      </div>
    </main>
  );
}
