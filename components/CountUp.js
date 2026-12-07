"use client";

import { useEffect, useRef } from "react";

// Writes straight to the text node — no React re-render on every frame.
export default function CountUp({ to, duration = 1000, delay = 0 }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = to.toLocaleString("en-NG");
      return;
    }
    let raf;
    const t = setTimeout(() => {
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / duration);
        el.textContent = Math.round(to * (1 - (1 - p) ** 3)).toLocaleString("en-NG");
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [to, duration, delay]);
  return <span ref={ref}>0</span>;
}
