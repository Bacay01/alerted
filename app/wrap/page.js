"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useMotionValue } from "motion/react";
import { useData } from "@/components/DataProvider";
import { analyze } from "@/lib/analyze";
import { buildSlides } from "@/components/Slides";
import { naira, prettyDate } from "@/lib/money";
import ShareCard, { exportCard } from "@/components/ShareCard";

const SLIDE_MS = 6500;

export default function Wrap() {
  const router = useRouter();
  const { data, clear, loadSample, self, toggleSelf } = useData();
  const s = useMemo(() => (data ? analyze(data.txns, { holders: data.holders, self }) : null), [data, self]);
  const [hideNames, setHideNames] = useState(false);
  const [detail, setDetail] = useState(null); // the alerts behind a tapped row
  const slides = useMemo(() => (s ? buildSlides(s, { hideNames, onOpen: setDetail }) : []), [s, hideNames]);
  const hasPeople = !!s && (s.people.sentTo.length > 0 || s.people.from.length > 0 || !!s.topNumber);
  const total = slides.length + 1; // + share slide

  const [i, setI] = useState(0);
  const iRef = useRef(0);
  const progress = useMotionValue(0); // drives the bar directly — no re-render per frame
  const [paused, setPaused] = useState(false);
  const [base, setBase] = useState(null); // settled background colour
  const [sweep, setSweep] = useState(null); // the colour circle growing over it
  const section = useRef(null);
  const [hideAmounts, setHideAmounts] = useState(true);
  const [saved, setSaved] = useState("");
  const elapsed = useRef(0);
  const hold = useRef(null);
  const held = useRef(false);
  const canvas = useRef(null);

  const colorAt = useCallback((n) => (n >= slides.length ? "#0d0d12" : slides[n].bg), [slides]);

  // move to another slide; the new colour sweeps out from where you tapped
  const go = useCallback(
    (dir, point) => {
      const n = Math.min(total - 1, Math.max(0, iRef.current + dir));
      if (n === iRef.current) return;
      elapsed.current = 0;
      progress.set(0);
      const r = section.current?.getBoundingClientRect();
      if (r) {
        const x = point?.x ?? (dir > 0 ? r.width * 0.85 : r.width * 0.15);
        const y = point?.y ?? r.height * 0.5;
        const radius = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
        setSweep({ key: performance.now(), color: colorAt(n), x, y, radius });
      }
      iRef.current = n;
      setDetail(null);
      setI(n);
    },
    [total, colorAt, progress],
  );

  const onShare = i === total - 1;

  useEffect(() => {
    if (!s || onShare) return;
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const dt = now - last;
      last = now;
      if (!paused && !detail) {
        elapsed.current += dt;
        const dur = slides[iRef.current]?.ms || SLIDE_MS;
        progress.set(Math.min(1, elapsed.current / dur));
        if (elapsed.current >= dur) return go(1);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [s, paused, go, onShare, i, progress, slides, detail]);

  useEffect(() => {
    slides.forEach((sl) => {
      if (sl.photo) new window.Image().src = sl.photo;
    });
  }, [slides]);

  useEffect(() => {
    const key = (e) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "Escape") router.push("/");
      if (e.key === " " && e.target === document.body) {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, router]);

  if (!s) {
    return (
      <main className="flex h-full flex-col items-center justify-center px-8 text-center">
        <p className="font-display text-3xl font-extrabold text-lime">Alerted.</p>
        <p className="mt-3 max-w-xs text-sm text-dim">Nothing loaded. (We don&apos;t keep anything between visits — that&apos;s on purpose.)</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link href="/upload" className="rounded-full bg-lime px-6 py-3 text-sm font-semibold text-night">
            Upload my statement
          </Link>
          <button type="button" onClick={loadSample} className="rounded-full border border-white/15 px-6 py-3 text-sm">
            Try with sample data
          </button>
        </div>
      </main>
    );
  }

  const slide = slides[i];
  const fg = onShare ? "#f4f3ef" : slide.fg;

  function down() {
    held.current = false;
    hold.current = setTimeout(() => {
      held.current = true;
      setPaused(true);
    }, 220);
  }
  function up(e) {
    clearTimeout(hold.current);
    if (held.current) return setPaused(false);
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    go(x < r.width / 3 ? -1 : 1, { x, y: e.clientY - r.top });
  }

  function wipe() {
    clear();
    router.push("/");
  }

  return (
    <main className="relative flex h-full items-center justify-center md:bg-[radial-gradient(ellipse_at_center,rgba(198,255,61,0.08),transparent_60%)]">
      {/* desktop arrows */}
      <button type="button" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous" className="mr-6 hidden h-12 w-12 place-items-center rounded-full border border-white/15 text-xl disabled:opacity-20 md:grid">
        ←
      </button>

      <section
        ref={section}
        role="region"
        aria-roledescription="story"
        aria-label="Your year in alerts"
        style={{ backgroundColor: base ?? colorAt(0), color: fg }}
        className="relative isolate h-full w-full overflow-hidden md:aspect-[9/16] md:h-[min(88svh,880px)] md:w-auto md:rounded-[32px] md:shadow-2xl"
      >
        {/* colour sweep: one circle growing with transform only */}
        {sweep && (
          <motion.div
            key={sweep.key}
            aria-hidden
            className="pointer-events-none absolute z-0 rounded-full"
            style={{ left: sweep.x - sweep.radius, top: sweep.y - sweep.radius, width: sweep.radius * 2, height: sweep.radius * 2, backgroundColor: sweep.color }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
            onAnimationComplete={() => {
              setBase(sweep.color);
              setSweep(null);
            }}
          />
        )}
        {/* progress */}
        <div className="absolute inset-x-3 top-3 z-20 flex gap-1">
          {Array.from({ length: total }).map((_, k) => (
            <span key={k} className="h-1 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: fg + "33" }}>
              {k === i && !onShare ? (
                <motion.span className="block h-full origin-left rounded-full" style={{ backgroundColor: fg, scaleX: progress }} />
              ) : (
                <span className="block h-full origin-left rounded-full" style={{ backgroundColor: fg, transform: `scaleX(${k <= i ? 1 : 0})` }} />
              )}
            </span>
          ))}
        </div>
        <div className="absolute inset-x-5 top-7 z-20 flex items-center justify-between text-sm">
          <span className="font-display font-extrabold">Alerted.</span>
          <span className="flex items-center gap-3">
            {data.source === "sample" && <span className="rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider" style={{ backgroundColor: fg + "1f" }}>Sample data</span>}
            {hasPeople && (
              <button
                type="button"
                onClick={() => setHideNames((h) => !h)}
                aria-pressed={hideNames}
                className="rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider"
                style={{ backgroundColor: hideNames ? fg : fg + "1f", color: hideNames ? (onShare ? "#0d0d12" : slide.bg) : fg }}
              >
                {hideNames ? "Names hidden" : "Hide names"}
              </button>
            )}
            {!onShare && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play story" : "Pause story"}
                aria-pressed={paused}
                className="grid h-7 w-7 place-items-center rounded-full text-[11px] leading-none"
                style={{ backgroundColor: fg + "1f" }}
              >
                {paused ? "▶" : "❚❚"}
              </button>
            )}
            <Link href="/" aria-label="Close" className="text-lg leading-none">
              ✕
            </Link>
          </span>
        </div>

        <p className="sr-only" aria-live="polite">
          {onShare ? "Your share card" : `Slide ${i + 1} of ${total}`}
        </p>
        {!onShare && <div className="absolute inset-0 z-[4]" onPointerDown={down} onPointerUp={up} onPointerLeave={() => clearTimeout(hold.current)} />}
        {paused && <p className="pointer-events-none absolute inset-x-0 bottom-8 z-20 text-center text-xs font-semibold uppercase tracking-[0.3em] opacity-60">Paused</p>}

        {/* tinted photo for this slide (pre-tinted file: no live filters) */}
        <AnimatePresence>
          {!onShare && slide.photo && (
            <motion.img
              key={slide.photo}
              src={slide.photo}
              alt=""
              aria-hidden
              decoding="async"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: 0.55, delay: 0.15 }}
              className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover"
            />
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {!onShare ? (
            <motion.div
              key={slide.id}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              variants={{ show: { transition: { staggerChildren: 0.14, delayChildren: 0.15 } } }}
              className="pointer-events-none relative z-[5] flex h-full flex-col justify-center gap-5 px-7 pb-16 pt-20 md:px-9"
            >
              {slide.body}
            </motion.div>
          ) : (
            <motion.div key="share" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="no-scrollbar relative z-10 flex h-full flex-col overflow-y-auto px-6 pb-6 pt-20 md:px-8">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-dim">Your share card</p>
              <div className="mx-auto mt-4 w-full max-w-[250px] md:max-w-[270px]">
                <ShareCard s={s} hideAmounts={hideAmounts} canvasRef={canvas} />
              </div>

              <label className="mx-auto mt-5 flex w-full max-w-[300px] cursor-pointer items-center justify-between rounded-2xl border border-white/10 px-4 py-3 text-sm">
                <span>
                  Hide amounts
                  <span className="block text-[11px] text-dim">Shows percentages instead of naira</span>
                </span>
                <input type="checkbox" checked={hideAmounts} onChange={(e) => setHideAmounts(e.target.checked)} className="peer sr-only" />
                <span className={`relative h-7 w-12 rounded-full transition-colors ${hideAmounts ? "bg-lime" : "bg-white/15"}`}>
                  <span className={`absolute top-1 h-5 w-5 rounded-full bg-night transition-all ${hideAmounts ? "left-6" : "left-1 bg-snow"}`} />
                </span>
              </label>

              <div className="mx-auto mt-4 w-full max-w-[300px] space-y-2">
                <button
                  type="button"
                  onClick={async () => setSaved(await exportCard(canvas.current, s.year))}
                  className="w-full rounded-full bg-lime py-3.5 text-sm font-semibold text-night active:scale-[0.98]"
                >
                  {saved === "saved" ? "Saved ✓" : saved === "shared" ? "Shared ✓" : "Save or share image"}
                </button>
                <button type="button" onClick={() => go(-(total - 1))} className="w-full rounded-full border border-white/15 py-3.5 text-sm">
                  Watch again
                </button>
                <button type="button" onClick={wipe} className="w-full py-2 text-xs text-dim underline-offset-4 hover:underline">
                  Clear my data
                </button>
                <p className="pt-1 text-center text-[11px] text-dim">No names, balances or account numbers are ever on the card.</p>
                <p className="text-center text-[10px] text-dim/70">For fun, not financial advice.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* the alerts behind a row — on this device only */}
        <AnimatePresence>
          {detail && (
            <motion.div key="detail" className="absolute inset-0 z-40 flex flex-col justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <button type="button" aria-label="Close" onClick={() => setDetail(null)} className="absolute inset-0 bg-night/60" />
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
                className="relative max-h-[72%] overflow-hidden rounded-t-[28px] bg-panel text-snow shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 pb-4 pt-5">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-dim">{detail.label}</p>
                    <p className="mt-1 truncate font-display text-2xl font-extrabold">{hideNames && detail.kind === "person" ? detail.name.split(" ").map((w) => w[0] + "•••").join(" ") : detail.name}</p>
                    <p className="text-xs text-dim">
                      {detail.count} alert{detail.count === 1 ? "" : "s"} · {naira(detail.total)}
                    </p>
                  </div>
                  <button type="button" onClick={() => setDetail(null)} className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs">
                    Close
                  </button>
                </div>
                {detail.kind === "person" && (
                  <button
                    type="button"
                    onClick={() => {
                      toggleSelf(detail.name);
                      setDetail(null);
                    }}
                    className="mx-5 mt-3 w-[calc(100%-2.5rem)] rounded-2xl border border-lime/40 bg-lime/10 px-4 py-3 text-left text-xs text-lime"
                  >
                    <span className="block text-sm font-semibold">This is me — my other account</span>
                    Transfers with this name will count as money moved, not spent.
                  </button>
                )}
                <ul className="no-scrollbar max-h-[50svh] divide-y divide-white/5 overflow-y-auto px-5 pb-6 md:max-h-[44svh]">
                  {[...(detail.items || [])]
                    .sort((a, b) => b.amount - a.amount)
                    .map((it, k) => (
                      <li key={k} className="flex items-start justify-between gap-4 py-3">
                        <div className="min-w-0">
                          <p className={`text-sm leading-snug ${hideNames && detail.kind === "person" ? "blur-[5px] select-none" : ""}`}>{it.memo}</p>
                          <p className="mt-0.5 text-[11px] text-dim">{prettyDate(it.date)}</p>
                        </div>
                        <p className={`shrink-0 text-sm font-semibold ${it.type === "c" ? "text-lime" : "text-coral"}`}>{it.type === "c" ? "+" : "−"}{naira(it.amount)}</p>
                      </li>
                    ))}
                </ul>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <button type="button" onClick={() => go(1)} disabled={onShare} aria-label="Next" className="ml-6 hidden h-12 w-12 place-items-center rounded-full border border-white/15 text-xl disabled:opacity-20 md:grid">
        →
      </button>
    </main>
  );
}
