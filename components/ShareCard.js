"use client";

import { useEffect, useState } from "react";
import { nairaShort, pct } from "@/lib/money";

// The share image is drawn on a canvas right here on the device, then saved or
// shared through the phone's own share sheet. It is never uploaded.
// By design it never contains account numbers, balances or names of people.
export function shareRows(s, hideAmounts) {
  const rows = [
    ["Alerts", s.count.toLocaleString("en-NG")],
    ["Money personality", s.personality.title],
    ["Biggest month", s.peak.name],
    s.topCategory && ["Top category", `${s.topCategory.label} · ${s.topCategory.share}%`],
    s.topPlaces[0] && ["Top spot", s.topPlaces[0].name],
    hideAmounts ? ["Spent", `${pct(s.totalOut, s.totalIn)}% of what came in`] : ["Money out", nairaShort(s.totalOut)],
  ];
  return rows.filter(Boolean);
}

function fit(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}

function draw(canvas, s, hideAmounts) {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const css = getComputedStyle(document.body);
  const display = css.getPropertyValue("--font-bricolage").trim() || "sans-serif";
  const body = css.getPropertyValue("--font-geist").trim() || "sans-serif";
  const night = "#0d0d12";

  ctx.fillStyle = "#c6ff3d";
  ctx.fillRect(0, 0, W, H);
  // three little alert chips — the brand colours
  ["#7b5cff", "#ff5a4e", "#0d0d12"].forEach((c, k) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(W - 80 - 44 - k * 56, 108, 44, 44, 12);
    ctx.fill();
  });

  ctx.fillStyle = night;
  ctx.textBaseline = "alphabetic";
  ctx.font = `800 56px ${display}`;
  ctx.fillText("Alerted.", 80, 150);
  ctx.font = `800 150px ${display}`;
  ctx.fillText(`My ${s.year}`, 72, 360);
  ctx.fillText("in alerts.", 72, 500);

  let y = 660;
  for (const [label, value] of shareRows(s, hideAmounts)) {
    ctx.fillStyle = "rgba(13,13,18,0.55)";
    ctx.font = `500 34px ${body}`;
    ctx.fillText(label.toUpperCase(), 80, y);
    ctx.fillStyle = night;
    let size = 76; // shrink long values to fit before cutting them
    ctx.font = `800 ${size}px ${display}`;
    while (size > 50 && ctx.measureText(value).width > W - 160) ctx.font = `800 ${(size -= 4)}px ${display}`;
    ctx.fillText(fit(ctx, value, W - 160), 80, y + 84);
    ctx.fillStyle = "rgba(13,13,18,0.12)";
    ctx.fillRect(80, y + 122, W - 160, 3);
    y += 172;
  }

  ctx.fillStyle = "rgba(13,13,18,0.6)";
  ctx.font = `500 30px ${body}`;
  ctx.fillText("Made with Alerted — my statement never left my phone.", 80, H - 90);
}

export default function ShareCard({ s, hideAmounts, canvasRef: ref }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => {
      if (!alive || !ref.current) return;
      draw(ref.current, s, hideAmounts);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [s, hideAmounts, ref]);

  return (
    <canvas
      ref={ref}
      aria-label="Your Alerted share card"
      className={`aspect-[9/16] h-auto w-full rounded-[22px] shadow-[0_24px_60px_-20px_rgba(198,255,61,0.35)] transition-opacity ${ready ? "opacity-100" : "opacity-0"}`}
    />
  );
}

export async function exportCard(canvas, year) {
  const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
  const file = new File([blob], `alerted-${year}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `My ${year} in alerts` });
      return "shared";
    } catch {
      /* user closed the share sheet — fall through to download */
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "saved";
}
