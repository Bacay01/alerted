import { parseAmount, parseDate } from "./common.js";

// Reads statements laid out as a real table with column headings ("Date", "Debit",
// "Credit", "Balance", "Narration"…), where one transaction can wrap over several
// lines in each cell — e.g. a date split as "2025-" / "12-" / "07T00:" / "02:09".
// Works on positioned text pieces: { x, y, s, size } (y grows upwards, as in PDFs).

const COLS = [
  ["date", /\b(date|time)\b/],
  ["debit", /\b(debit|withdrawals?|money out|paid out|dr)\b/],
  ["credit", /\b(credit|deposits?|lodgements?|money in|paid in|cr)\b/],
  ["balance", /\bbalance\b/],
  ["narration", /\b(narration|description|details|remarks?|particulars)\b/],
  ["amount", /\bamount\b/],
  ["charge", /\b(charges?|fees?)\b/],
  ["status", /\b(transaction status|^status)\b/],
  ["type", /\b(transaction type|^type)\b/],
  ["beneficiary", /\bbeneficiary\b/],
  ["source", /\bsource\b/],
];

// Find the heading row on a page; returns { bottom, cols: [{ x, text, role }] } or null.
export function findHeader(items) {
  const dates = items.filter((it) => /^\s*(transaction |trans\.? |posting |value )?date\b/i.test(it.s) || /^\s*date\s*$/i.test(it.s));
  for (const d of dates) {
    const band = items.filter((it) => Math.abs(it.y - d.y) <= 16 && !/\d{2}/.test(it.s));
    const text = band.map((it) => it.s.toLowerCase()).join(" ");
    if (!/(debit|credit|withdraw|deposit|money in|money out)/.test(text) || !/balance|amount/.test(text)) continue;
    // stack two-line headings ("Settlement" over "Debit") into one column
    const groups = [];
    for (const it of [...band].sort((a, b) => a.x - b.x || b.y - a.y)) {
      const g = groups.find((g) => Math.abs(g.x - it.x) < 5);
      if (g) g.parts.push(it);
      else groups.push({ x: it.x, parts: [it] });
    }
    const cols = groups.map((g) => ({
      x: g.x,
      text: g.parts.sort((a, b) => b.y - a.y).map((p) => p.s.trim()).join(" ").toLowerCase(),
    }));
    const used = new Set();
    for (const [role, re] of COLS) {
      let cands = cols.filter((c) => !c.role && re.test(c.text));
      if (role === "balance") cands = cands.filter((c) => !/before|opening/.test(c.text)).concat(cands.filter((c) => /before|opening/.test(c.text)));
      if (role === "beneficiary" || role === "source") cands = cands.filter((c) => !/institution|bank|account/.test(c.text));
      if (role === "amount") cands = cands.filter((c) => !/debit|credit/.test(c.text));
      const pick = role === "balance" ? cands.find((c) => /after|closing/.test(c.text)) || cands[cands.length - 1] : cands[0];
      if (pick && !used.has(role)) {
        pick.role = role;
        used.add(role);
      }
    }
    if (!used.has("date") || !(used.has("debit") || used.has("credit") || used.has("amount"))) continue;
    return { bottom: Math.min(...band.map((it) => it.y)), cols };
  }
  return null;
}

const colOf = (cols, x) => {
  let best = null;
  for (const c of cols) if (c.x <= x + 4 && (!best || c.x > best.x)) best = c;
  return best || cols[0];
};

const FULL_DATE = /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}[\s-][A-Za-z]{3,9}[\s,-]+\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}/;
const joinDate = (parts) => {
  const tight = parts.map((p) => p.s.trim()).join("");
  return FULL_DATE.test(tight) ? tight : parts.map((p) => p.s.trim()).join(" ");
};

// Turn one page of pieces into rows of cells, using the header's columns.
// `carry` is a transaction cut off by the previous page break (its date starts at the
// bottom of one page and finishes at the top of the next); pass back what this returns.
export function pageRows(items, header, top = Infinity, carry = null) {
  const body = items.filter((it) => it.y < top);
  const dateCol = header.cols.find((c) => c.role === "date");
  const dateItems = body.filter((it) => colOf(header.cols, it.x) === dateCol).sort((a, b) => b.y - a.y);

  // group the date pieces of each transaction
  const raw = [];
  for (const it of dateItems) {
    const cur = raw[raw.length - 1];
    const gap = cur ? cur.parts[cur.parts.length - 1].y - it.y : Infinity;
    if (cur && gap < it.size * 1.8 && !parseDate(joinDate(cur.parts))) cur.parts.push(it);
    else raw.push({ parts: [it] });
  }
  // a stray time ("02:09") belongs to the date just above it
  const clusters = [];
  raw.forEach((c, i) => {
    const ok = !!parseDate(joinDate(c.parts));
    const prev = clusters[clusters.length - 1];
    if (!ok && prev && prev.ok && prev.parts.at(-1).y - c.parts[0].y < c.parts[0].size * 1.8) prev.parts.push(...c.parts);
    else if (ok || i === 0 || i === raw.length - 1) clusters.push({ ...c, ok }); // half dates at the page edges are kept
  });
  if (!clusters.length) return { rows: [], carry };

  for (const c of clusters) {
    const ys = c.parts.map((p) => p.y);
    c.mid = (Math.max(...ys) + Math.min(...ys)) / 2;
    c.reach = (Math.max(...ys) - Math.min(...ys)) / 2 + c.parts[0].size * 2.2;
    c.cells = {};
  }
  for (const it of body) {
    let best = null;
    for (const c of clusters) if (!best || Math.abs(c.mid - it.y) < Math.abs(best.mid - it.y)) best = c;
    if (Math.abs(best.mid - it.y) > best.reach) continue; // page headers/footers
    const col = colOf(header.cols, it.x);
    (best.cells[col.role || col.text] ||= []).push(it);
  }
  const text = (c) => {
    const out = { _date: c.parts.map((p) => p.s.trim()) };
    for (const [k, list] of Object.entries(c.cells)) {
      out[k] = list
        .sort((a, b) => b.y - a.y || a.x - b.x)
        .map((p) => p.s.trim())
        .join(" ");
    }
    return out;
  };
  let texts = clusters.map((c) => ({ ok: c.ok, t: text(c) }));

  // finish the transaction the last page cut off
  if (carry && texts.length && !texts[0].ok) {
    const head = texts.shift().t;
    const t = { ...carry };
    for (const [k, v] of Object.entries(head)) t[k] = k === "_date" ? [...(carry._date || []), ...v] : [t[k], v].filter(Boolean).join(" ");
    texts.unshift({ ok: true, t });
  }
  // and hold back one this page cuts off
  let next = null;
  if (texts.length && !texts[texts.length - 1].ok) next = texts.pop().t;

  const rows = texts
    .filter((x) => x.ok || parseDate(x.t._date.join("")))
    .map(({ t }) => ({ date: parseDate(joinDate(t._date.map((s) => ({ s })))), cell: (role) => (t[role] || "").trim() }));
  return { rows, carry: next };
}

const FAILED = /\b(fail(ed|ure)?|declined|unsuccessful|cancel+ed)\b/i;

// A row of cells → [transactions] (or null).
export function rowToTxn(row) {
  if (!row.date) return null;
  if (FAILED.test(row.cell("status"))) return null;
  const debit = Math.abs(parseAmount(row.cell("debit")) || 0);
  const credit = Math.abs(parseAmount(row.cell("credit")) || 0);
  const amt = parseAmount(row.cell("amount"));
  let type = null;
  let amount = 0;
  if (debit > 0 && !(credit > 0)) [type, amount] = ["d", debit];
  else if (credit > 0 && !(debit > 0)) [type, amount] = ["c", credit];
  else if (amt) [type, amount] = [amt < 0 ? "d" : null, Math.abs(amt)];
  if (!amount) return null;

  let memo = row.cell("narration");
  const kind = row.cell("type").replace(/_/g, " ");
  if (/^SAV\|/i.test(memo)) memo = "AUTO SAVE"; // automatic savings sweep
  else if (!/[a-z]{3}/i.test(memo)) memo = kind || (type === "d" && amount <= 100 ? "LEVY CHARGE" : "TRANSACTION");
  else if (kind && !memo.toUpperCase().includes(kind.toUpperCase())) memo = `${kind} ${memo}`;
  const who = type === "c" ? row.cell("source") : row.cell("beneficiary");
  // add the other party's name when the narration doesn't already have it (names only, not account numbers)
  if (/[a-z]{3}/i.test(who) && !/^(n\/?a|null)$/i.test(who) && !memo.toUpperCase().includes(who.toUpperCase())) {
    memo = `${memo} ${type === "c" ? "FROM" : "TO"} ${who}`;
  }
  const out = [{ date: row.date, type, amount, memo: memo.trim() }];
  // a fee shown in its own column but taken with the debit → its own "charge" alert
  const charge = Math.abs(parseAmount(row.cell("charge")) || 0);
  if (type === "d" && charge > 0 && charge < amount) {
    out[0].amount = Math.round((amount - charge) * 100) / 100;
    out.push({ date: row.date, type: "d", amount: charge, memo: "TRANSFER CHARGE" });
  }
  return out;
}
