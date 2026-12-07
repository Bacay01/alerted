import { finalize, findHolder, guessType, parseAmount, parseDate } from "./common.js";
import { findHeader, pageRows, rowToTxn } from "./columns.js";

// pdf.js is loaded only when someone picks a PDF, and its worker is served from
// our own site (/pdf.worker.min.mjs) — never a CDN.
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}

// One pass over the pages. Builds visual lines (grouped by y, then left → right) for
// the line-based readers, and — when the statement has a proper table header — reads
// it column by column too. Calls onProgress(page, pages) as it goes.
async function readPages(pdfjs, data, password, onProgress) {
  const task = pdfjs.getDocument({ data, password, useWasm: false, disableFontFace: true, stopAtErrors: false, verbosity: 0 });
  const doc = await task.promise;
  const lines = [];
  const table = [];
  let header = null;
  let carry = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    const pieces = [];
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue;
      pieces.push({ x: it.transform[4], y: it.transform[5], end: it.transform[4] + (it.width || 0), s: it.str, size: Math.abs(it.transform[3]) || 10 });
    }

    const rows = [];
    for (const it of pieces) {
      let row = rows.find((r) => Math.abs(r.y - it.y) < 3);
      if (!row) rows.push((row = { y: it.y, parts: [] }));
      row.parts.push(it);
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

    let top = Infinity;
    const h = findHeader(pieces);
    if (h) {
      header = h;
      top = h.bottom - 1;
    }
    if (header) {
      const res = pageRows(pieces, header, top, carry);
      carry = res.carry;
      for (const row of res.rows) table.push(...(rowToTxn(row) || []));
    }

    page.cleanup();
    if (onProgress && (p % 20 === 0 || p === doc.numPages)) {
      onProgress(p, doc.numPages);
      await new Promise((r) => setTimeout(r, 0)); // let the screen update
    }
  }
  await task.destroy();
  return { lines, table };
}

const DATE_RE = String.raw`(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}[\s-][A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})`;
const DATE_AT_START = new RegExp(String.raw`^\s*(?:[A-Za-z]{3},?\s+)?` + DATE_RE);
const DATE_ANY = new RegExp(String.raw`(?<![\d])` + DATE_RE);
// "12,500.00", "₦300.00", "(4,000.00)", "1,000.00 DR"
const MONEY = /\(?-?(?:₦|NGN)?\s?(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?!\d)\)?(?:\s?(?:CR|DR)\b)?/g;
// some banks drop the kobo: "12,500" or "₦300"
const MONEY_LOOSE = /\(?-?(?:(?:₦|NGN)\s?(?<![\d.,])\d+(?:,\d{3})*|(?<![\d.,])\d{1,3}(?:,\d{3})+)(?:\.\d{2})?(?![\d,])\)?(?:\s?(?:CR|DR)\b)?/g;
const SKIP = /(opening balance|closing balance|balance b\/?f|b\/f balance|brought forward|carried forward|\btotal (?:debits?|credits?|money|withdrawals?|deposits?|in|out)\b|^\s*total\b|\bsummary\b)/i;
const HEADER = /\bdate\b/i;
const HEADER_COLS = /\b(balance|debit|credit|amount|money in|money out|withdrawals?|deposits?|narration|description)\b/i;

const isHeader = (line) => HEADER.test(line) && HEADER_COLS.test(line) && !(line.match(MONEY) || []).length;

// Turn rows [{ date, values, memo }] into transactions, using the running balance
// to tell money in from money out where we can.
function toTxns(raw, opening) {
  if (raw.length > 1 && raw[0].date > raw[raw.length - 1].date) raw.reverse(); // newest-first statements
  const out = [];
  let prev = opening;
  for (const r of raw) {
    const v = r.values;
    const balance = v.length >= 2 ? v[v.length - 1] : null;
    const candidates = v.length >= 2 ? v.slice(0, -1) : v;
    const amount = [...candidates].reverse().find((n) => n > 0) || 0;
    let type = r.sign || null;
    if (!type && prev !== null && balance !== null) {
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

function cleanMemo(text, money) {
  let memo = text;
  for (const m of money) memo = memo.replace(m, " ");
  return memo
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s?(?:AM|PM)?\b/gi, " ") // times
    .replace(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b,?/g, " ") // weekday before a date
    .replace(/(^|\s)[+-](?=\s|$)/g, " ") // a sign left behind by the amount
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const DATES_G = new RegExp(DATE_ANY.source, "g");
function rowOf(date, text, moneyRe) {
  text = text.replace(DATES_G, " "); // so "07.12.2026" is never read as money
  const money = text.match(moneyRe) || [];
  if (!money.length) return null;
  const parsed = money.map((m) => parseAmount(m));
  // a lone signed amount ("-5,000.00" or "5,000.00 DR") tells us the direction directly
  const signed = parsed.slice(0, -1).find((n) => n < 0);
  return { date, values: parsed.map(Math.abs), memo: cleanMemo(text, money), sign: signed !== undefined ? "d" : null };
}

// Strategy A — one visual line per transaction, date first.
function byLine(lines, moneyRe) {
  const raw = [];
  let current = null;
  let opening = null;
  for (const line of lines) {
    const money = line.match(moneyRe) || [];
    if (SKIP.test(line)) {
      if (/opening|b\/?f|brought/i.test(line) && money.length) opening = Math.abs(parseAmount(money[money.length - 1]));
      current = null;
      continue;
    }
    if (isHeader(line)) continue;
    const dm = line.match(DATE_AT_START);
    const date = dm ? parseDate(dm[1]) : null;
    if (date && money.length) {
      current = rowOf(date, line.slice(dm[0].length), moneyRe);
      if (current) raw.push(current);
    } else if (current && !money.length && !date && line.length < 120) {
      current.memo += " " + line.replace(/\|/g, " ").trim(); // description wrapped onto the next line
    }
  }
  return toTxns(raw, opening);
}

// Strategy B — table cells that wrap over several lines (date on one line, time and
// amounts on the next). A transaction starts at any line with a date near its start
// and runs until the next one.
function byBlock(lines, moneyRe) {
  const blocks = [];
  let current = null;
  let opening = null;
  let started = !lines.some(isHeader); // skip the account summary above the table
  for (const line of lines) {
    if (isHeader(line)) {
      started = true;
      current = null;
      continue;
    }
    if (!started) continue;
    if (SKIP.test(line)) {
      const money = line.match(moneyRe) || [];
      if (/opening|b\/?f|brought/i.test(line) && money.length) opening = Math.abs(parseAmount(money[money.length - 1]));
      current = null;
      continue;
    }
    const dm = line.slice(0, 40).match(DATE_ANY);
    const date = dm ? parseDate(dm[1]) : null;
    if (date) blocks.push((current = { date, text: line }));
    else if (current) current.text += " | " + line;
  }
  const raw = blocks.map((b) => rowOf(b.date, b.text, moneyRe)).filter(Boolean);
  return toTxns(raw, opening);
}

// Try each way of reading the page and keep the one that finds the most transactions.
export function linesToTxns(lines) {
  let best = [];
  for (const moneyRe of [MONEY, MONEY_LOOSE]) {
    for (const strategy of [byLine, byBlock]) {
      const found = strategy(lines, moneyRe).filter((t) => t.date && t.amount > 0);
      if (found.length > best.length) best = found;
    }
    if (best.length >= 5) break;
  }
  return best;
}

// When we can't read a layout, this shows its *shape* only — every letter becomes
// "A"/"a" and every digit "9", except column headings and month names — so the
// user can choose to share it and get their bank supported. Nothing leaves the device.
const KEEP = /^(date|time|trans|transaction|value|description|narration|details|remarks?|reference|ref|debit|credit|dr|cr|balance|amount|money|in|out|withdrawals?|deposits?|channel|type|ngn|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|mon|tue|wed|thu|fri|sat|sun|am|pm)$/i;
export function layoutShape(lines) {
  const start = Math.max(0, lines.findIndex(isHeader));
  const pick = lines.slice(start, start + 16);
  return pick
    .map((l) => l.replace(/[A-Za-z]+/g, (w) => (KEEP.test(w) ? w : w.replace(/[A-Z]/g, "A").replace(/[a-z]/g, "a"))).replace(/\d/g, "9").slice(0, 160))
    .join("\n");
}

export async function parsePdf(arrayBuffer, password, onProgress) {
  const pdfjs = await loadPdfjs();
  try {
    const { lines, table } = await readPages(pdfjs, new Uint8Array(arrayBuffer), password || undefined, onProgress);
    // a scanned statement is just pictures — there is no text to read
    if (lines.join("").replace(/\s|\|/g, "").length < 200) throw new Error("SCANNED");
    const byLines = table.length >= 5 ? [] : linesToTxns(lines);
    const txns = finalize(table.length >= byLines.length ? table : byLines);
    return {
      txns,
      holder: findHolder(lines.map((l) => l.replace(/\|/g, " "))),
      shape: txns.length < 5 ? layoutShape(lines) : undefined,
    };
  } catch (e) {
    if (e?.name === "PasswordException") throw new Error(e.code === 2 ? "WRONG_PASSWORD" : "NEED_PASSWORD");
    throw e;
  }
}
