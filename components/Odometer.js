"use client";

import { motion } from "motion/react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// Rolling digits, like an old meter. Only transforms move, so it stays smooth.
export default function Odometer({ value, delay = 0, className = "" }) {
  const text = typeof value === "number" ? value.toLocaleString("en-NG") : String(value);
  let digitIndex = 0;
  return (
    <span className={`inline-flex tabular-nums ${className}`} aria-label={text}>
      {text.split("").map((ch, k) => {
        if (!/\d/.test(ch)) {
          return (
            <span key={k} aria-hidden>
              {ch}
            </span>
          );
        }
        const n = Number(ch);
        const order = digitIndex++;
        return (
          <span key={k} aria-hidden className="relative inline-block h-[1em] overflow-hidden leading-none">
            <motion.span
              className="flex flex-col"
              initial={{ y: "0%" }}
              animate={{ y: `-${((10 + n) / DIGITS.length) * 100}%` }}
              transition={{ delay: delay + order * 0.07, duration: 1.3 + order * 0.12, ease: [0.16, 1, 0.3, 1] }}
            >
              {DIGITS.map((d, i) => (
                <span key={i} className="block h-[1em] leading-none">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
