"use client";

import { motion } from "motion/react";
import Odometer from "@/components/Odometer";
import Confetti from "@/components/Confetti";
import { MONTHS, nairaShort, naira, prettyDate, pct } from "@/lib/money";

const item = { hidden: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } } };
export const Rise = ({ className = "", children }) => (
  <motion.div variants={item} className={className}>
    {children}
  </motion.div>
);

const Kicker = ({ children }) => <Rise className="text-xs font-semibold uppercase tracking-[0.25em] opacity-70">{children}</Rise>;
const bigClass = "font-display text-[44px] font-extrabold leading-[0.95] tracking-tight md:text-[52px]";
const word = { hidden: { opacity: 0, y: "0.5em", rotate: 4 }, show: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } };
const Big = ({ children, className = "" }) => {
  const text = Array.isArray(children) && children.every((c) => typeof c === "string" || typeof c === "number") ? children.join("") : children;
  if (typeof text !== "string") return <Rise className={`${bigClass} ${className}`}>{children}</Rise>;
  return (
    <motion.div variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }} className={`${bigClass} ${className}`} aria-label={text}>
      {text.split(" ").map((w, k) => (
        <motion.span key={k} variants={word} aria-hidden className="mr-[0.22em] inline-block origin-bottom-left">
          {w}
        </motion.span>
      ))}
    </motion.div>
  );
};
const Line = ({ children }) => <Rise className="text-base leading-relaxed opacity-80 md:text-lg">{children}</Rise>;

// Names and numbers are only ever shown here, in the user's own story — never on the share card.
const maskName = (name, hide) => (hide ? name.split(" ").map((w) => w[0] + "•••").join(" ") : name);
const maskPhone = (n, hide) => (hide ? `•••• ••• ${n.slice(-3)}` : `${n.slice(0, 4)} ••• ${n.slice(-4)}`);

function PeopleList({ title, list, hide, onOpen }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] opacity-60">{title}</p>
      <div className="space-y-1.5">
        {list.map((p, k) => (
          <motion.button
            type="button"
            key={p.name}
            onClick={() => onOpen?.({ ...p, kind: "person", label: title })}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 + k * 0.08 }}
            whileTap={{ scale: 0.97 }}
            className="pointer-events-auto flex w-full items-center gap-3 rounded-2xl bg-white/40 px-3.5 py-2.5 text-left"
          >
            <span className="font-display text-lg font-extrabold">{k + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{maskName(p.name, hide)}</span>
            <span className="shrink-0 text-xs opacity-70">
              {p.count}× · {nairaShort(p.total)}
            </span>
            <span aria-hidden className="text-sm opacity-50">›</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function TookTheMost({ title, list, whole, hide, onOpen, dark = false }) {
  if (!list?.length) return null;
  return (
    <Rise>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] opacity-70">{title}</p>
      <div className="space-y-1.5">
        {list.map((p, k) => (
          <motion.button
            type="button"
            key={p.name}
            onClick={() => onOpen?.({ ...p, label: title })}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 1.1 + k * 0.1 }}
            whileTap={{ scale: 0.97 }}
            className={`pointer-events-auto flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left ${dark ? "bg-white/15" : "bg-white/40"}`}
          >
            <span className="font-display text-lg font-extrabold">{k + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{p.kind === "person" ? maskName(p.name, hide) : p.name}</span>
            <span className="shrink-0 text-right text-xs leading-tight">
              <span className="block font-semibold">{nairaShort(p.total)}</span>
              <span className="opacity-70">
                {p.count}× · {pct(p.total, whole)}%
              </span>
            </span>
            <span aria-hidden className="text-sm opacity-50">›</span>
          </motion.button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] opacity-60">Tap a row to see the alerts.</p>
    </Rise>
  );
}

// Each slide: background, text colour, a tinted photo, and what it says. Built from the analysis.
export function buildSlides(s, { hideNames = false, onOpen } = {}) {
  const slides = [];

  slides.push({
    id: "intro",
    photo: "/slides/intro.jpg",
    bg: "#7b5cff",
    fg: "#f4f3ef",
    body: (
      <>
        <Kicker>Alerted · {s.year}</Kicker>
        <Big className="text-[56px] md:text-[64px]">Your {s.year} in alerts.</Big>
        <Rise className="font-display text-[88px] font-extrabold leading-none tracking-tighter tabular-nums md:text-[104px]">
          <Odometer value={s.count} delay={0.45} />
        </Rise>
        <Line>
          {s.debits.toLocaleString("en-NG")} went out. {s.credits.toLocaleString("en-NG")} came in. Let&apos;s talk about it.
        </Line>
      </>
    ),
  });

  const max = Math.max(s.totalIn, s.totalOut) || 1;
  const kept = s.totalIn - s.totalOut;
  slides.push({
    id: "flow",
    photo: "/slides/flow.jpg",
    bg: "#c6ff3d",
    fg: "#0d0d12",
    body: (
      <>
        <Kicker>Money in, money out</Kicker>
        <Big>{nairaShort(s.totalIn)} came in.</Big>
        <Big>{nairaShort(s.totalOut)} went out.</Big>
        <Rise className="space-y-3 pt-2">
          {[
            ["In", s.totalIn],
            ["Out", s.totalOut],
          ].map(([label, v], k) => (
            <div key={label} className="flex items-center gap-3">
              <span className="w-8 text-xs font-semibold">{label}</span>
              <div className="h-5 flex-1 overflow-hidden rounded-full bg-black/10">
                <motion.div
                  className="h-full origin-left rounded-full bg-night"
                  style={{ width: `${(v / max) * 100}%` }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.7 + k * 0.2, duration: 1, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
          ))}
        </Rise>
        <Line>{kept >= 0 ? `You kept ${nairaShort(kept)}. Quietly winning.` : `${nairaShort(-kept)} more went out than came in. Sapa who?`}</Line>
        {(s.moved.count > 0 || s.reversals.count > 0) && (
          <Rise>
            <button
              type="button"
              onClick={() =>
                onOpen?.({
                  name: "Moved, not spent",
                  label: "Savings & your own accounts",
                  kind: "group",
                  count: s.moved.count,
                  total: s.moved.out + s.moved.in,
                  items: s.moved.items,
                })
              }
              className="pointer-events-auto w-full rounded-2xl bg-white/40 px-4 py-3 text-left text-xs leading-relaxed"
            >
              <span className="block text-sm font-semibold">Not counted as spending ›</span>
              {s.moved.out > 0 && <span className="block">{nairaShort(s.moved.out)} moved to savings & your own accounts</span>}
              {s.moved.in > 0 && <span className="block">{nairaShort(s.moved.in)} moved back in</span>}
              {s.reversals.count > 0 && <span className="block">{nairaShort(s.reversals.total)} came back as reversals/refunds</span>}
            </button>
          </Rise>
        )}
      </>
    ),
  });

  const peakMax = Math.max(...s.months.map((m) => m.out)) || 1;
  slides.push({
    id: "month",
    ms: 9000, // more to read
    photo: "/slides/month.jpg",
    bg: "#ff5a4e",
    fg: "#0d0d12",
    body: (
      <>
        <Kicker>Your biggest month</Kicker>
        <Big>{s.peak.name} hit different.</Big>
        <Line>
          {nairaShort(s.peak.out)} went out in {s.peak.name} alone — {pct(s.peak.out, s.totalOut)}% of your year.
        </Line>
        <Rise className={`flex items-end gap-1.5 pt-2 ${s.peak.top.length ? "h-24 md:h-28" : "h-40"}`}>
          {s.months.map((m, k) => (
            <div key={m.name} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <motion.div
                className={`w-full origin-bottom rounded-t-md ${k === s.peak.index ? "bg-night" : "bg-night/25"}`}
                style={{ height: `${Math.max(4, (m.out / peakMax) * 100)}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: 0.6 + k * 0.05, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
              <span className="text-[10px] font-semibold">{MONTHS[k][0]}</span>
            </div>
          ))}
        </Rise>
        <TookTheMost title={`Took the most in ${s.peak.name}`} list={s.peak.top} whole={s.peak.out} hide={hideNames} onOpen={onOpen} />
      </>
    ),
  });

  if (s.topPlaces.length) {
    slides.push({
      id: "places",
      photo: "/slides/places.jpg",
      bg: "#5ec8ff",
      fg: "#0d0d12",
      body: (
        <>
          <Kicker>Your top spots</Kicker>
          <Big>You and {s.topPlaces[0].name} are basically family.</Big>
          <Rise className="space-y-2 pt-2">
            {s.topPlaces.map((p, k) => (
              <motion.div
                key={p.name}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 + k * 0.1 }}
                className="flex items-center gap-3 rounded-2xl bg-white/35 px-4 py-3"
              >
                <span className="font-display text-2xl font-extrabold">{k + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                <span className="shrink-0 text-xs opacity-70">
                  {p.count}× · {nairaShort(p.total)}
                </span>
              </motion.div>
            ))}
          </Rise>
        </>
      ),
    });
  }

  const { sentTo, from } = s.people;
  if (sentTo.length || from.length) {
    const lead = sentTo[0] ? `${maskName(sentTo[0].name, hideNames)} got the most from you.` : `${maskName(from[0].name, hideNames)} had your back.`;
    slides.push({
      id: "people",
      ms: 9000, // more to read
      photo: "/slides/people.jpg",
      bg: "#ffd23f",
      fg: "#0d0d12",
      body: (
        <>
          <Kicker>Your people</Kicker>
          <Big className="text-[38px] md:text-[44px]">{lead}</Big>
          <Rise className="space-y-4">
            {sentTo.length > 0 && <PeopleList title="You sent the most to" list={sentTo} hide={hideNames} onOpen={onOpen} />}
            {from.length > 0 && <PeopleList title="Sent you the most" list={from} hide={hideNames} onOpen={onOpen} />}
          </Rise>
        </>
      ),
    });
  }

  if (s.airtimeData.count) {
    slides.push({
      id: "airtime",
      photo: "/slides/airtime.jpg",
      bg: "#ff5a4e",
      fg: "#0d0d12",
      body: (
        <>
          <Kicker>Airtime & data</Kicker>
          <Big>
            You topped up <Odometer value={s.airtimeData.count} delay={0.4} /> times.
          </Big>
          <Line>
            {naira(s.airtimeData.total)} on airtime and data — about {Math.max(1, Math.round(s.airtimeData.count / 52))} top-up{Math.round(s.airtimeData.count / 52) > 1 ? "s" : ""} every week. Your network should send you a Christmas card.
          </Line>
          {s.topNumber && (
            <Rise className="rounded-2xl bg-white/45 p-4">
              <p className="text-xs opacity-60">The number you topped up most</p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums tracking-tight">{maskPhone(s.topNumber.phone, hideNames)}</p>
              <p className="text-xs opacity-70">
                {s.topNumber.count} times · {naira(s.topNumber.total)}
              </p>
            </Rise>
          )}
        </>
      ),
    });
  }

  if (s.biggestDay) {
    slides.push({
      id: "day",
      ms: 9000, // more to read
      photo: "/slides/day.jpg",
      bg: "#7b5cff",
      fg: "#f4f3ef",
      body: (
        <>
          <Kicker>Your most expensive day</Kicker>
          <Big>{prettyDate(s.biggestDay.date)}.</Big>
          <Rise className="font-display text-[64px] font-extrabold leading-none tracking-tight md:text-[76px]">{nairaShort(s.biggestDay.total)}</Rise>
          <Line>
            In one day, across {s.biggestDay.count} alert{s.biggestDay.count === 1 ? "" : "s"}. We hope it was worth it.
          </Line>
          <TookTheMost title="Took the most that day" list={s.biggestDay.top} whole={s.biggestDay.total} hide={hideNames} onOpen={onOpen} dark />
        </>
      ),
    });
  }

  if (s.charges.count) {
    slides.push({
      id: "charges",
      photo: "/slides/charges.jpg",
      bg: "#17171f",
      fg: "#f4f3ef",
      body: (
        <>
          <Kicker>Meanwhile, your bank…</Kicker>
          <Big>
            quietly took <span className="text-coral">{naira(s.charges.total)}</span>.
          </Big>
          <Line>{s.charges.count} charges — SMS alerts, stamp duty, transfer fees and friends. Small small, it adds up.</Line>
        </>
      ),
    });
  }

  slides.push({
    id: "personality",
    photo: "/slides/personality.jpg",
    bg: "#c6ff3d",
    fg: "#0d0d12",
    body: (
      <>
        <Confetti />
        <Kicker>Your money personality</Kicker>
        <Big className="text-[54px] md:text-[64px]">{s.personality.title}</Big>
        <Line>{s.personality.line}</Line>
        <Rise className="grid grid-cols-2 gap-2 pt-3 text-sm">
          {s.topCategory && (
            <div className="rounded-2xl bg-white/45 p-4">
              <p className="text-xs opacity-60">Top category</p>
              <p className="mt-1 font-semibold">{s.topCategory.label}</p>
            </div>
          )}
          <div className="rounded-2xl bg-white/45 p-4">
            <p className="text-xs opacity-60">Favourite day to spend</p>
            <p className="mt-1 font-semibold">{s.topWeekday}</p>
          </div>
        </Rise>
      </>
    ),
  });

  return slides;
}
