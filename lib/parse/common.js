// Shared helpers for reading statements. Everything here runs in the browser.

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, "0");

function make(y, m, d) {
  if (y < 100) y += 2000;
  if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

// Nigerian statements are day-first. Returns "YYYY-MM-DD" or null.
export function parseDate(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const s = String(raw).trim();
  let m;
  // Excel date serial (days since 1899-12-30), e.g. 46254 or 46254.43
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 20000 && +s < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
    return make(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return make(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/))) return make(+m[3], +m[2], +m[1]);
  if ((m = s.match(/^(\d{1,2})[\s\-/]+([A-Za-z]{3,9})[\s\-/,]+(\d{2,4})\b/))) {
    const mon = MON[m[2].toLowerCase().slice(0, m[2].length === 4 ? 4 : 3)] || MON[m[2].toLowerCase().slice(0, 3)];
    return mon ? make(+m[3], mon, +m[1]) : null;
  }
  if ((m = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})\b/))) {
    const mon = MON[m[1].toLowerCase().slice(0, 3)];
    return mon ? make(+m[3], mon, +m[2]) : null;
  }
  return null;
}

// "₦12,500.00", "(4,000.00)", "-300", "1,000.00 DR" → number (negative = money out)
export function parseAmount(raw) {
  if (raw === undefined || raw === null) return null;
  let s = String(raw).trim();
  if (!s || s === "-") return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (/\bDR\b/i.test(s)) neg = true;
  s = s.replace(/NGN|₦|N(?=\d)|CR|DR|[,\s]/gi, "");
  if (s.startsWith("-")) {
    neg = true;
    s = s.slice(1);
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = parseFloat(s);
  return neg ? -n : n;
}

// Keep only what the story needs. Long digit runs (account numbers, card numbers,
// session IDs, phone numbers) and emails are masked before anything else sees them.
export function scrubMemo(memo) {
  return String(memo || "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "•••")
    .replace(/\d[\d\s-]{5,}\d/g, "•••")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
}

const CREDIT_WORDS = /\b(SALARY|FROM|FRM|REVERSAL|REFUND|INWARD|DEPOSIT|LODGEMENT|INTEREST|CREDIT|CR)\b/i;
export const guessType = (memo) => (CREDIT_WORDS.test(memo) ? "c" : "d");

// For airtime/data lines only, keep the phone number that was topped up (shown to the
// user in their own story, partly masked). Every other long number is masked.
const TOPUP = /\b(AIRTIME|DATA|RECHARGE|VTU|TOP-?UP|BUNDLE)\b/i;
const PHONE = /(?<!\d)\+?(?:234|0)([789][01]\d{8})(?!\d)/;
function topupPhone(memo) {
  if (!TOPUP.test(memo || "")) return undefined;
  const m = String(memo).replace(/[\s-]/g, "").match(PHONE);
  return m ? "0" + m[1] : undefined;
}

export function finalize(txns) {
  return txns
    .filter((t) => t.date && t.amount > 0)
    .map((t) => ({ date: t.date, type: t.type, amount: Math.round(t.amount * 100) / 100, memo: scrubMemo(t.memo) || "Transaction", phone: topupPhone(t.memo) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// "Debit(₦)", "Trans. Time", "MONEY IN (NGN)" → "debit", "trans time", "money in"
export const normHeader = (h) =>
  String(h || "")
    .toLowerCase()
    .replace(/₦|\bngn\b/g, " ")
    .replace(/[^a-z/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// The account holder's name from a statement header ("Account Name: JOHN DOE").
// Used only to spot transfers between the user's own accounts. Never shown or stored.
export function findHolder(lines) {
  for (const line of lines.slice(0, 60)) {
    const m = String(line).match(/(?:account|customer|business)\s*(?:holder\s*)?name\s*[:|,-]*\s*([A-Za-z][A-Za-z .,'-]{3,60})/i);
    if (m) {
      const name = m[1]
        .replace(/\s+-\s+.*$/, "") // "JOHN DOE - Moniepoint Personal Account"
        .replace(/\b(account|number|no|currency|branch|address|period|type)\b.*$/i, "")
        .replace(/[|,]+$/, "")
        .trim();
      if (name.split(/\s+/).length >= 2) return name.toUpperCase();
    }
  }
  return null;
}
