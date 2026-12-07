"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { readStatement } from "@/lib/parse";
import { useData } from "@/components/DataProvider";
import { MONTHS } from "@/lib/money";
import lagosDusk from "@/public/bg/lagos-dusk.jpg";

const ease = [0.22, 1, 0.36, 1];

const ERRORS = {
  UNSUPPORTED: "That file type isn't supported. Use the PDF, Excel (.xlsx) or CSV statement from your bank.",
  OLD_XLS: "This is an old-style Excel file (.xls). Open it and “Save As” .xlsx or CSV, then try again.",
  BAD_XLSX: "This Excel file looks damaged. Try downloading the statement again, or use the PDF/CSV version.",
  NO_COLUMNS: "We couldn't find the date and amount columns in this file. Is it a bank statement?",
  EMPTY: "We couldn't find transactions in this file. Try the CSV or Excel version if your bank offers one.",
  SCANNED: "This PDF is a scanned picture, so there's no text to read. Download the statement again from your bank app (not a photo or scan), or use the Excel/CSV version.",
  READER: "The PDF reader didn't load. Reload the page and try again. (Nothing was sent anywhere.)",
  GENERIC: "Something went wrong reading this file. Nothing was sent anywhere — try again, or try another format.",
};

// Shows the masked layout of a statement we couldn't read (letters → A/a, digits → 9),
// so the user can copy it and send it to get their bank supported. Nothing is sent by us.
function LayoutHelp({ shape }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(shape);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setOpen(true);
    }
  }
  return (
    <div className="mt-3 border-t border-coral/30 pt-3 text-snow">
      <p className="text-xs text-dim">Help us support your bank: copy this file&apos;s layout. Every letter is turned into A and every number into 9 — no names, amounts or account numbers.</p>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-full border border-white/20 px-3 py-1.5 text-xs">
          {open ? "Hide" : "See what's copied"}
        </button>
        <button type="button" onClick={copy} className="rounded-full bg-snow px-3 py-1.5 text-xs font-semibold text-night">
          {copied ? "Copied ✓" : "Copy layout"}
        </button>
      </div>
      {open && <pre className="mt-2 max-h-48 overflow-auto rounded-xl bg-night/70 p-3 text-[10px] leading-snug text-dim">{shape}</pre>}
    </div>
  );
}

function rangeLabel(txns) {
  const a = txns[0].date;
  const b = txns[txns.length - 1].date;
  const f = (d) => `${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)} ${d.slice(0, 4)}`;
  return f(a) === f(b) ? f(a) : `${f(a)} – ${f(b)}`;
}

export default function Upload() {
  const router = useRouter();
  const { statements, addStatement, removeStatement, loadSample } = useData();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(null); // { file, rest, wrong }
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState([]);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState(null); // { page, pages } while a big PDF is read

  // read files one by one; stop to ask for a password when a PDF is locked
  async function run(files, pw) {
    setBusy(true);
    for (let k = 0; k < files.length; k++) {
      const f = files[k];
      try {
        setProgress(null);
        const res = await readStatement(f, k === 0 ? pw : undefined, (page, pages) => setProgress({ page, pages }));
        if (res.txns.length < 5) {
          setErrors((prev) => [...prev, { name: f.name, msg: ERRORS.EMPTY, shape: res.shape }]);
          continue;
        }
        addStatement(res, f.name);
      } catch (e) {
        if (e.message === "NEED_PASSWORD" || e.message === "WRONG_PASSWORD") {
          setLocked({ file: f, rest: files.slice(k + 1), wrong: e.message === "WRONG_PASSWORD" });
          setBusy(false);
          return;
        }
        // the error only (never the statement) — handy when a bank's layout needs support
        console.error("[Alerted] could not read statement:", e?.name, e?.message);
        const readerFailed = /worker|dynamically imported module|Failed to fetch/i.test(e?.message || "");
        setErrors((prev) => [...prev, { name: f.name, msg: ERRORS[e.message] || (readerFailed ? ERRORS.READER : ERRORS.GENERIC) }]);
      }
    }
    setLocked(null);
    setBusy(false);
  }

  function choose(list) {
    const files = [...(list || [])];
    if (!files.length) return;
    setErrors([]);
    run(files);
    if (input.current) input.current.value = "";
  }

  function unlock(e) {
    e.preventDefault();
    if (!password || !locked) return;
    const pw = password;
    setPassword(""); // never keep the password around
    run([locked.file, ...locked.rest], pw);
  }

  const total = statements.reduce((n, s) => n + s.txns.length, 0);

  return (
    <main className="relative h-full overflow-hidden">
      {/* Lagos at dusk (photo: Ben Iwara, Unsplash) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <Image src={lagosDusk} alt="" fill sizes="100vw" quality={65} className="object-cover object-[55%_35%] opacity-45" />
        <div className="absolute inset-0 bg-linear-to-b from-night/60 via-night/85 to-night" />
      </div>
      <div className="no-scrollbar relative h-full overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-xl flex-col px-6 pb-10 pt-8 md:px-10 md:pt-12">
          <header className="flex items-center justify-between">
            <Link href="/" className="font-display text-2xl font-extrabold tracking-tight text-lime">
              Alerted.
            </Link>
            <Link href="/privacy" className="text-xs text-dim underline-offset-4 hover:underline">
              How we keep it private
            </Link>
          </header>

          <h1 className="mt-10 font-display text-[34px] font-bold leading-[1.05] tracking-tight md:text-5xl">Drop in your statements.</h1>
          <p className="mt-3 text-sm leading-relaxed text-dim md:text-base">
            PDF, Excel or CSV from your bank apps. Add all your accounts for the most accurate year — it&apos;s all read right here on your device, nothing is uploaded.
          </p>

          {/* loaded statements */}
          <AnimatePresence initial={false}>
            {statements.map((st) => (
              <motion.div
                key={st.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -30 }}
                className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-panel px-4 py-3 first-of-type:mt-6"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime font-display text-sm font-extrabold text-night">✓</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{st.label}</p>
                  <p className="text-xs text-dim">
                    {st.txns.length.toLocaleString("en-NG")} alerts · {rangeLabel(st.txns)}
                  </p>
                </div>
                <button type="button" onClick={() => removeStatement(st.id)} aria-label={`Remove ${st.label}`} className="grid h-8 w-8 place-items-center rounded-full text-dim hover:bg-white/10">
                  ✕
                </button>
              </motion.div>
            ))}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {locked ? (
              <motion.form key="pw" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={unlock} className="mt-6 rounded-[28px] border border-white/10 bg-panel p-6">
                <p className="font-display text-2xl font-bold">This statement is locked.</p>
                <p className="mt-1 truncate text-xs text-dim">{locked.file.name}</p>
                <p className="mt-2 text-sm leading-relaxed text-dim">
                  Banks often lock statements with a password from the email they sent it with. Type it here to open the file on this device — it isn&apos;t saved or sent anywhere.
                </p>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="off"
                  autoFocus
                  placeholder="Statement password"
                  className={`mt-5 w-full rounded-2xl border bg-night px-4 py-3.5 text-sm outline-none focus:border-lime ${locked.wrong ? "border-coral" : "border-white/15"}`}
                />
                {locked.wrong && <p className="mt-2 text-xs text-coral">That password didn&apos;t work. Try again.</p>}
                <button type="submit" className="mt-4 w-full rounded-full bg-lime py-4 text-sm font-semibold text-night active:scale-[0.98]">
                  Unlock
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const rest = locked.rest;
                    setLocked(null);
                    if (rest.length) run(rest);
                  }}
                  className="mt-2 w-full py-2 text-xs text-dim"
                >
                  Skip this file
                </button>
              </motion.form>
            ) : (
              <motion.label
                key="drop"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  choose(e.dataTransfer.files);
                }}
                className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-[28px] border-2 border-dashed px-6 text-center transition-colors ${statements.length ? "py-8" : "py-14"} ${drag ? "border-lime bg-lime/10" : "border-white/15 bg-panel hover:border-white/30"}`}
              >
                <input
                  ref={input}
                  type="file"
                  multiple
                  accept=".pdf,.csv,.xlsx,.xls,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  className="sr-only"
                  onChange={(e) => choose(e.target.files)}
                />
                {busy ? (
                  <>
                    <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }} className="h-9 w-9 rounded-full border-2 border-lime border-t-transparent" />
                    <p className="mt-4 text-sm">Reading on your device…</p>
                    {progress && progress.pages > 20 && (
                      <>
                        <p className="mt-1 text-xs tabular-nums text-dim">
                          Page {progress.page.toLocaleString("en-NG")} of {progress.pages.toLocaleString("en-NG")}
                        </p>
                        <span className="mt-3 block h-1 w-40 overflow-hidden rounded-full bg-white/10">
                          <span className="block h-full origin-left rounded-full bg-lime transition-transform duration-300" style={{ transform: `scaleX(${progress.page / progress.pages})` }} />
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-lime font-display text-2xl font-extrabold text-night">{statements.length ? "+" : "₦"}</span>
                    <p className="mt-4 font-semibold">{statements.length ? "Add another statement" : "Choose your statements"}</p>
                    <p className="mt-1 text-xs text-dim">or drag them here · PDF, Excel or CSV</p>
                  </>
                )}
              </motion.label>
            )}
          </AnimatePresence>

          {errors.map((er) => (
            <div key={er.name} className="mt-3 rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral">
              <span className="block truncate font-semibold">{er.name}</span>
              {er.msg}
              {er.shape && <LayoutHelp shape={er.shape} />}
            </div>
          ))}

          {statements.length > 0 && !busy && !locked && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease }}
              onClick={() => router.push("/wrap")}
              className="mt-5 w-full rounded-full bg-lime py-4 text-sm font-semibold text-night active:scale-[0.98]"
            >
              Show my year → <span className="font-normal opacity-70">({total.toLocaleString("en-NG")} alerts)</span>
            </motion.button>
          )}

          <div className="mt-6 rounded-2xl border border-white/10 bg-night/60 px-4 py-4 text-xs leading-relaxed text-dim">
            <p className="font-semibold text-snow">We will never ask for your bank login, PIN, token or OTP.</p>
            <p className="mt-1">Alerted only reads the files you choose. If any site asks for those to make a &ldquo;Wrapped&rdquo;, it&apos;s a scam.</p>
          </div>

          <p className="mt-auto pt-8 text-center text-xs text-dim">
            No statement handy?{" "}
            <button
              type="button"
              onClick={() => {
                loadSample();
                router.push("/wrap");
              }}
              className="text-lime underline-offset-4 hover:underline"
            >
              Try the sample year
            </button>
          </p>
          <p className="mt-3 text-center text-[10px] text-dim/70">
            <Link href="/privacy" className="underline-offset-4 hover:underline">
              Privacy
            </Link>{" "}
            ·{" "}
            <Link href="/terms" className="underline-offset-4 hover:underline">
              Terms
            </Link>{" "}
            · For fun, not financial advice
          </p>
        </div>
      </div>
    </main>
  );
}
