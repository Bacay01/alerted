import { finalize, findHolder, guessType, parseAmount, parseDate } from "./common.js";

// pdf.js is loaded only when someone picks a PDF, and its worker is served from
// our own site (/pdf.worker.min.mjs) — never a CDN.
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}

// Rebuild visual lines: group text pieces by their y position, then left → right.
async function readLines(pdfjs, data, password) {
  const task = pdfjs.getDocument({ data, password, useWasm: false, disableFontFace: true, stopAtErrors: false, verbosity: 0 });
  const doc = await task.promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    const rows = [];
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4];
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) rows.push((row = { y, parts: [] }));
      row.parts.push({ x, end: x + (it.width || 0), s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.parts.sort((a, b) => a.x - b.x);
      let text = "";
      let lastEnd = null;
      for (const part of r.parts) {
        if (lastEnd !== null) text += part.x - lastEnd > 6 ? " | " : " ";
        text += part.s.trim();
        lastEnd = part.end;
      }
      lines.push(text);
    }
    page.cleanup();
  }
  await task.destroy();
  return lines;
}

const DATE_AT_START = /^\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}[\s-][A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/;
const MONEY = /\(?-?(?:₦|NGN)?\s?(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?!\d)\)?(?:\s?(?:CR|DR)\b)?/g;
const SKIP = /(opening balance|closing balance|balance b\/?f|brought forward|carried forward|total|summary)/i;

function linesToTxns(lines) {
  const raw = [];
  let current = null;
  let opening = null;

  for (const line of lines) {
    const dm = line.match(DATE_AT_START);
    const money = line.match(MONEY) || [];
    if (SKIP.test(line)) {
      if (/opening|b\/?f|brought/i.test(line) && money.length) opening = Math.abs(parseAmount(money[money.length - 1]));
      current = null;
      continue;
    }
    const date = dm ? parseDate(dm[1]) : null;
    if (date && money.length) {
      const values = money.map((m) => Math.abs(parseAmount(m)));
      let memo = line.slice(dm[0].length);
      for (const m of money) memo = memo.replace(m, " ");
      memo = memo
        .replace(DATE_AT_START, " ") // a second (value) date
        .replace(/\|/g, " ")
        .trim();
      current = { date, values, memo };
      raw.push(current);
    } else if (current && !money.length && !date && line.length < 120) {
      current.memo += " " + line.replace(/\|/g, " "); // description wrapped onto the next line
    }
  }

  // newest-first statements: flip so balances run forwards
  if (raw.length > 1 && raw[0].date > raw[raw.length - 1].date) raw.reverse();

  const out = [];
  let prev = opening;
  for (const r of raw) {
    const v = r.values;
    const balance = v.length >= 2 ? v[v.length - 1] : null;
    const candidates = v.length >= 2 ? v.slice(0, -1) : v;
    const amount = [...candidates].reverse().find((n) => n > 0) || 0;
    let type = null;
    if (prev !== null && balance !== null) {
      if (Math.abs(prev - amount - balance) < 0.02) type = "d";
      else if (Math.abs(prev + amount - balance) < 0.02) type = "c";
    }
    if (!type && v.length >= 3) {
      const [debit, credit] = v.slice(-3, -1);
      if (debit > 0 && !credit) type = "d";
      else if (credit > 0 && !debit) type = "c";
    }
    out.push({ date: r.date, amount, type: type || guessType(r.memo), memo: r.memo });
    if (balance !== null) prev = balance;
  }
  return out;
}

export async function parsePdf(arrayBuffer, password) {
  const pdfjs = await loadPdfjs();
  try {
    const lines = await readLines(pdfjs, new Uint8Array(arrayBuffer), password || undefined);
    return { txns: finalize(linesToTxns(lines)), holder: findHolder(lines.map((l) => l.replace(/\|/g, " "))) };
  } catch (e) {
    if (e?.name === "PasswordException") throw new Error(e.code === 2 ? "WRONG_PASSWORD" : "NEED_PASSWORD");
    throw e;
  }
}
