"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useData } from "@/components/DataProvider";
import { motion, AnimatePresence, useAnimate, useSpring } from "motion/react";
import AlertBanner from "@/components/AlertBanner";
import Odometer from "@/components/Odometer";
import { STORM, TOTAL_ALERTS } from "@/lib/storm";
import lagosNight from "@/public/bg/lagos-night.jpg";

const ease = [0.22, 1, 0.36, 1];
const FULL_MONTHS = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December" };
const VISIBLE = 5;

export default function Front() {
  const [phase, setPhase] = useState("storm"); // storm → collapse → reveal
  const [arrived, setArrived] = useState(0);
  const [stack, animateStack] = useAnimate();
  const tiltX = useSpring(0, { stiffness: 140, damping: 16 });
  const tiltY = useSpring(0, { stiffness: 140, damping: 16 });
  const timers = useRef([]);
  const router = useRouter();
  const { loadSample } = useData();

  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase("collapse");
    timers.current.push(setTimeout(() => setPhase("reveal"), 650));
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase("reveal");
      return;
    }
    // alerts arrive faster and faster — the year flying past
    let t = 500;
    STORM.forEach((_, i) => {
      t += Math.max(105, 560 * 0.85 ** i);
      timers.current.push(
        setTimeout(() => {
          setArrived(i + 1);
          // buzz: move the existing list, don't rebuild it
          if (stack.current) animateStack(stack.current, { x: [0, -3, 3, -1, 0] }, { duration: 0.18 });
        }, t),
      );
    });
    timers.current.push(setTimeout(finish, t + 450));
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, [finish, stack, animateStack]);

  const shown = phase === "storm" ? STORM.slice(Math.max(0, arrived - VISIBLE), arrived).reverse() : [];
  const latest = STORM[Math.max(0, arrived - 1)];
  const progress = arrived / STORM.length;
  const ticking = Math.round(TOTAL_ALERTS * progress ** 1.6);

  return (
    <main className="relative h-full overflow-hidden bg-night">
      {/* Lagos at night (photo: Seun Idowu, Unsplash). Static photo + one fade: cheap on budget phones. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === "reveal" ? 0.6 : 0.35 }}
        transition={{ duration: 1.2 }}
      >
        <Image src={lagosNight} alt="" fill priority sizes="100vw" quality={70} className="object-cover object-[40%_50%]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(13,13,18,0.25)_20%,rgba(13,13,18,0.9)_100%),linear-gradient(to_bottom,rgba(13,13,18,0.6),rgba(13,13,18,0.35)_45%,rgba(13,13,18,0.95))]" />
      </motion.div>
      {/* lime haze */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(198,255,61,0.28),rgba(198,255,61,0.08)_55%,transparent)] md:-top-72 md:h-[56rem] md:w-[56rem]"
        animate={{ opacity: phase === "reveal" ? 0.9 : 0.35 + progress * 0.5 }}
      />

      {/* ── the storm ── */}
      <AnimatePresence>
        {phase !== "reveal" && (
          <motion.div key="lock" exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="absolute inset-0">
            <div className="pt-16 text-center md:pt-24 lg:pt-[9vh]">
              <p className="text-sm text-snow/70 md:text-base">
                {arrived ? `${latest.day} ${FULL_MONTHS[latest.month]}` : "1 January"}
              </p>
              <p className="mt-1 font-display text-[76px] font-extrabold leading-none tracking-tight text-snow/90 md:text-[128px] lg:text-[150px]">2026</p>
              <p className="mt-2 text-xs tabular-nums text-dim md:text-sm">{ticking.toLocaleString("en-NG")} alerts</p>
            </div>

            <div className="absolute inset-x-0 top-[38%] px-4 md:top-[40%] lg:top-[44%]">
            <ul ref={stack} className="mx-auto max-w-md space-y-2 md:max-w-lg md:space-y-2.5">
              <AnimatePresence initial={false} mode="popLayout">
                {shown.map((a, k) => (
                  <motion.li
                    key={a.id}
                    layout
                    initial={{ opacity: 0, y: -40, scale: 0.94 }}
                    animate={{ opacity: Math.max(0.15, 1 - k * 0.16), y: 0, scale: 1 - k * 0.025 }}
                    exit={{ opacity: 0, y: 90, scale: 0.6, transition: { duration: 0.45, ease } }}
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  >
                    <AlertBanner alert={a} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            </div>

            {phase === "storm" && (
              <button type="button" onClick={finish} className="absolute right-5 top-5 rounded-full border border-white/15 px-3.5 py-1.5 text-xs text-snow/70 md:right-10 md:top-8 md:px-4 md:py-2 md:text-sm">
                Skip
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── the reveal ── */}
      {phase === "reveal" && (
        <div
          className="no-scrollbar absolute inset-0 flex flex-col overflow-y-auto px-6 pb-8 pt-8 md:px-12 md:pb-12 md:pt-10 lg:px-20"
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            tiltY.set(((e.clientX - r.left) / r.width - 0.5) * 16);
            tiltX.set(-((e.clientY - r.top) / r.height - 0.5) * 12);
          }}
          onPointerLeave={() => {
            tiltX.set(0);
            tiltY.set(0);
          }}
        >
          <motion.header initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="flex items-baseline justify-between">
            <p className="font-display text-2xl font-extrabold tracking-tight text-lime md:text-3xl">Alerted.</p>
            <p className="hidden text-sm text-dim md:block">Your year in alerts.</p>
          </motion.header>

          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col md:justify-center lg:grid lg:grid-cols-2 lg:items-center lg:gap-20">
            {/* the alerts, squeezed into one card */}
            <motion.div style={{ rotateX: tiltX, rotateY: tiltY, transformPerspective: 1000 }} className="relative mt-10 w-full md:mx-auto md:mt-0 md:max-w-md lg:max-w-lg">
              <motion.div initial={{ opacity: 0, rotate: 0 }} animate={{ opacity: 1, rotate: -6 }} transition={{ delay: 0.25, duration: 0.6, ease }} className="absolute inset-x-6 -top-3 h-full rounded-[28px] bg-coral md:rounded-[36px]" />
              <motion.div initial={{ opacity: 0, rotate: 0 }} animate={{ opacity: 1, rotate: 4 }} transition={{ delay: 0.15, duration: 0.6, ease }} className="absolute inset-x-3 -top-1.5 h-full rounded-[28px] bg-violet md:rounded-[36px]" />
              <motion.div
                initial={{ scale: 0.4, opacity: 0, y: 40 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="relative rounded-[28px] bg-lime p-6 text-night md:rounded-[36px] md:p-9 lg:p-10"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.25em] md:text-sm">Your year</p>
                <p className="mt-2 font-display text-[84px] font-extrabold leading-[0.85] tracking-tighter md:text-[116px] lg:text-[128px]">2026.</p>
                <p className="mt-3 font-display text-[34px] font-extrabold leading-none tracking-tight tabular-nums md:text-[46px]">
                  <Odometer value={TOTAL_ALERTS} delay={0.3} /> alerts.
                </p>
              </motion.div>
            </motion.div>

            <div className="flex flex-1 flex-col md:mx-auto md:mt-12 md:w-full md:max-w-md md:flex-none lg:mt-0 lg:max-w-none">
              <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.6, ease }} className="mt-10 font-display text-[32px] font-bold leading-[1.05] tracking-tight md:mt-0 md:text-5xl lg:text-6xl">
                Let&apos;s see where your money went.
              </motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85, duration: 0.6 }} className="mt-4 hidden max-w-md text-base leading-relaxed text-dim md:block">
                Drop in your bank statement and get a Wrapped-style story of your year — top spots, biggest days, airtime count and your spending personality.
              </motion.p>

              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.6, ease }} className="mt-auto space-y-2.5 pt-8 md:mt-10 md:space-y-3 md:pt-0 lg:max-w-sm">
                <Link href="/upload" className="block rounded-full bg-lime py-4 text-center text-sm font-semibold text-night transition-transform hover:scale-[1.02] active:scale-[0.98] md:text-base">
                  Upload my statement
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    loadSample();
                    router.push("/wrap");
                  }}
                  className="block w-full rounded-full border border-white/15 py-4 text-center text-sm font-medium transition-colors hover:bg-white/5 active:scale-[0.98] md:text-base"
                >
                  Try with sample data
                </button>
                <p className="flex items-center justify-center gap-2 pt-2 text-[11px] text-dim md:text-xs lg:justify-start">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                  Your statement never leaves your device.{" "}
                  <Link href="/privacy" className="underline underline-offset-4 hover:text-snow">
                    How?
                  </Link>
                </p>
                <p className="text-center text-[10px] text-dim/70 lg:text-left">
                  For fun, not financial advice ·{" "}
                  <Link href="/terms" className="underline underline-offset-4 hover:text-snow">
                    Terms
                  </Link>
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
