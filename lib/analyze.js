import { MONTHS, WEEKDAYS, pct, weekday } from "./money.js";

// ── categories, by keywords in the description ─────────────────────────
const RULES = [
  ["charges", /\b(SMS|STAMP DUTY|VAT|MAINTENANCE|COT|FEES?|CHARGES?|LEVY)\b/],
  ["airtime", /\b(AIRTIME|RECHARGE|VTU)\b/],
  ["data", /\b(DATA|BUNDLE|\d+\s?GB)\b/],
  ["savings", /\b(AUTO ?SAVE|AUTOSAVE|SAVINGS|PIGGY\w*|TARGET SAVE|FIXED DEPOSIT|SAFELOCK|OWEALTH|SPEND ?(?:&|AND) ?SAVE|INVEST\w*)\b/],
  ["cash", /\b(WITHDRAWAL|WDL|ATM|CASH ?OUT)\b/],
  ["transfer", /\b(TRANSFER|TRF|NIP|FIP|FRM|MOBILE ?APP|MOB|USSD|INTERBANK|INWARD|OUTWARD|FT)\b/],
  ["bills", /\b(ELECTRIC\w*|PREPAID|TOKEN|DSTV|GOTV|STARTIMES|WATER|NEPA|IKEDC|IBEDC|EKEDC|AEDC|PHED)\b/],
  ["subscriptions", /\b(SUBSCRIPTIONS?|NETFLIX|SPOTIFY|APPLE|GOOGLE|SHOWMAX|YOUTUBE|PRIME)\b/],
  ["transport", /\b(RIDE|CAB|TAXI|KEKE|BUS|FUEL|PETROL|FILLING|UBER|BOLT|INDRIVE|TRANSPORT)\b/],
  ["food", /\b(KITCHEN|FOOD|SUYA|SHAWARMA|CHICKEN|PIZZA|BUKA|EATERY|RESTAURANT|CAFE|CHOW|BAKERY|GRILL|CANTEEN)\b/],
  ["shopping", /\b(SUPERMART|SUPERMARKET|MART|STORE|MALL|MARKET|SHOP|BOUTIQUE|ASO-EBI|POS|PURCHASE)\b/],
];
export const LABELS = {
  charges: "Bank charges",
  airtime: "Airtime",
  data: "Data",
  transfer: "Transfers",
  savings: "Savings",
  cash: "Cash withdrawals",
  bills: "Bills",
  subscriptions: "Subscriptions",
  transport: "Transport",
  food: "Food",
  shopping: "Shopping",
  other: "Everything else",
};

export function categorize(memo) {
  const m = memo.toUpperCase();
  for (const [cat, re] of RULES) if (re.test(m)) return cat;
  return "other";
}

// "POS/WEB PURCHASE -- 0021 -- MAMA T KITCHEN LA NG" → "Mama T Kitchen"
const NOISE = /\b(POS|WEB|PURCHASE|TRANSACTION|PAYMENT|PMT|CARD|DEBIT|CREDIT|ATM|WDL|TO|FROM|FRM|REF|VIA|ONLINE|MOBILE|MOB|APP|USSD|TRF|NIP|FIP|TRANSFER|AND|THE|FOR|LA|NG|NGA|LAGOS|IBADAN|ABUJA|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC|JANUARY|FEBRUARY|MARCH|APRIL|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\b/g;
export function placeName(memo) {
  const cleaned = memo
    .toUpperCase()
    .replace(/[•·|/\\\-_*#:;,.()[\]]+/g, " ")
    .replace(/\d+/g, " ")
    .replace(NOISE, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").slice(0, 3).join(" ");
  return words.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) || "Unknown";
}

// ── people (names after TO / FROM in transfer descriptions) ───────────
const STOP = /^(TO|FROM|FRM|BY|BANK|ACCOUNT|ACCT|SAVINGS|WALLET|SELF|RENT|LOAN|POS|ATM|CARD|NIP|TRF|TRANSFER|MOBILE|APP|USSD|REF|SESSION|PAYMENT|FOR|VIA|ACCESS|GTB|GTBANK|GUARANTY|ZENITH|UBA|FIRST|FIDELITY|STERLING|WEMA|ALAT|POLARIS|UNION|ECOBANK|FCMB|STANBIC|KEYSTONE|PROVIDUS|JAIZ|MONIEPOINT|OPAY|PALMPAY|KUDA|VFD|CARBON|PAYSTACK|FLUTTERWAVE|MFB|LTD|LIMITED|PLC|NG|NGN)$/;
export function personName(memo) {
  const m = memo
    .toUpperCase()
    .replace(/•••/g, " ")
    .match(/\b(?:TO|FROM|FRM|BY)\b[\s:/-]+([A-Z][A-Z.'-]*(?:[\s/]+[A-Z][A-Z.'-]*){0,4})/);
  if (!m) return null;
  const words = [];
  for (const w of m[1].split(/[\s/]+/)) {
    if (STOP.test(w.replace(/[.'-]/g, ""))) break; // stop at the bank / account words
    if (w.length > 1) words.push(w);
    if (words.length === 3) break;
  }
  return words.length ? words.join(" ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : null;
}

// who a debit went to: a person (transfers), a place (card/POS), or a group for small stuff
const GROUPS = { airtime: "Airtime & data", data: "Airtime & data", charges: "Bank charges", bills: "Bills", subscriptions: "Subscriptions", savings: "Savings", cash: "Cash withdrawals" };
export function payeeOf(t) {
  const cat = categorize(t.memo);
  if (cat === "transfer") {
    const name = personName(t.memo);
    if (name) return { key: "p:" + name, name, kind: "person" };
    const desc = placeName(t.memo);
    return desc !== "Unknown" ? { key: "t:" + desc, name: desc, kind: "person" } : { key: "g:transfers", name: "Other transfers", kind: "group" };
  }
  if (GROUPS[cat]) return { key: "g:" + GROUPS[cat], name: GROUPS[cat], kind: "group" };
  const place = placeName(t.memo);
  return { key: "s:" + place, name: place, kind: "place" };
}

const top = (map, n = 3) => Object.values(map).sort((a, b) => b.total - a.total || b.count - a.count).slice(0, n);
const bump = (map, key, amount, extra = {}, t = null) => {
  map[key] = map[key] || { ...extra, count: 0, total: 0, items: [] };
  map[key].count += 1;
  map[key].total += amount;
  if (t && map[key].items.length < 60) map[key].items.push({ date: t.date, amount: t.amount, memo: t.memo, type: t.type });
};

// ── personality ────────────────────────────────────────────────────────
function personality(s) {
  const share = (cat) => (s.totalOut ? (s.byCat[cat] || 0) / s.totalOut : 0);
  const list = [
    [s.decShare >= 0.16, "Detty December Champion", `December alone took ${pct(s.months[11].out, s.totalOut)}% of your whole year.`],
    [share("transfer") >= 0.35, "The Family Bank", `${pct(s.byCat.transfer || 0, s.totalOut)}% of your money left as transfers. Everybody's ATM.`],
    [share("food") >= 0.2, "Certified Foodie", `Food took ${pct(s.byCat.food || 0, s.totalOut)}% of your spending. No regrets.`],
    [share("transport") >= 0.18, "Always On The Move", `${pct(s.byCat.transport || 0, s.totalOut)}% went on getting from A to B.`],
    [s.airtimeData.count >= 150, "Data Don", `${s.airtimeData.count} top-ups. You and your network are inseparable.`],
    [s.totalOut > s.totalIn, "Sapa Survivor", "More went out than came in — and you're still standing."],
    [s.totalIn - s.totalOut >= 0.2 * s.totalIn, "Quiet Saver", `You kept ${pct(s.totalIn - s.totalOut, s.totalIn)}% of what came in.`],
  ];
  const hit = list.find((x) => x[0]);
  return hit ? { title: hit[1], line: hit[2] } : { title: "Balanced Spender", line: "Nothing wild. Steady hands, steady alerts." };
}

// ── is this name the user? (their own other accounts) ───────────────
const tokens = (name) => String(name || "").toUpperCase().split(/[^A-Z]+/).filter((w) => w.length >= 2);
export function isSelf(name, holders = [], self = []) {
  if (!name) return false;
  if (self.some((n) => n.toUpperCase() === name.toUpperCase())) return true;
  const nt = tokens(name);
  return holders.some((h) => {
    const ht = new Set(tokens(h));
    const hits = nt.filter((w) => ht.has(w)).length;
    return hits >= 2 || (nt.length >= 2 && hits === nt.length);
  });
}

const REVERSAL = /\b(REVERSAL|REVERSED|RVSL|RVSAL|REFUND|REFUNDED)\b/i;

// spend | income | moved (savings / own accounts) | reversal (money back — cancels spending)
export function kindOf(t, holders = [], self = []) {
  const cat = categorize(t.memo);
  if (t.type === "c" && REVERSAL.test(t.memo)) return "reversal";
  if (cat === "savings") return "moved";
  if (cat === "transfer" && isSelf(personName(t.memo), holders, self)) return "moved";
  return t.type === "c" ? "income" : "spend";
}

// ── the year in numbers ────────────────────────────────────────────────
export function analyze(all, { holders = [], self = [] } = {}) {
  // focus on the year with the most activity
  const perYear = {};
  for (const t of all) perYear[t.date.slice(0, 4)] = (perYear[t.date.slice(0, 4)] || 0) + 1;
  const year = Object.entries(perYear).sort((a, b) => b[1] - a[1])[0]?.[0];
  const txns = all.filter((t) => t.date.startsWith(year));

  const months = Array.from({ length: 12 }, (_, i) => ({ name: MONTHS[i], in: 0, out: 0 }));
  const byCat = {};
  const places = {};
  const days = {};
  const byWeekday = Array(7).fill(0);
  let totalIn = 0;
  let spent = 0;
  let biggest = null;
  const airtimeData = { count: 0, total: 0 };
  const sentTo = {};
  const receivedFrom = {};
  const numbers = {};
  const charges = { count: 0, total: 0 };
  const moved = { out: 0, in: 0, count: 0, items: [] };
  const reversals = { total: 0, count: 0 };
  const spends = [];

  for (const t of txns) {
    const m = Number(t.date.slice(5, 7)) - 1;
    const kind = kindOf(t, holders, self);
    if (kind === "moved") {
      moved[t.type === "c" ? "in" : "out"] += t.amount;
      moved.count += 1;
      if (moved.items.length < 200) moved.items.push({ date: t.date, amount: t.amount, memo: t.memo, type: t.type });
      continue;
    }
    if (kind === "reversal") {
      reversals.total += t.amount;
      reversals.count += 1;
      months[m].out -= t.amount;
      continue;
    }
    if (kind === "income") {
      totalIn += t.amount;
      months[m].in += t.amount;
      const from = categorize(t.memo) === "transfer" ? personName(t.memo) : null;
      if (from) bump(receivedFrom, from, t.amount, { name: from }, t);
      continue;
    }
    // spending
    spends.push(t);
    spent += t.amount;
    months[m].out += t.amount;
    const cat = categorize(t.memo);
    byCat[cat] = (byCat[cat] || 0) + t.amount;
    byWeekday[weekday(t.date)] += t.amount;
    days[t.date] = days[t.date] || { total: 0, count: 0 };
    days[t.date].total += t.amount;
    days[t.date].count += 1;
    if (!biggest || t.amount > biggest.amount) biggest = t;
    if (cat === "airtime" || cat === "data") {
      airtimeData.count += 1;
      airtimeData.total += t.amount;
      if (t.phone) bump(numbers, t.phone, t.amount, { phone: t.phone });
    }
    if (cat === "transfer") {
      const to = personName(t.memo);
      if (to) bump(sentTo, to, t.amount, { name: to }, t);
    }
    if (cat === "charges") {
      charges.count += 1;
      charges.total += t.amount;
    }
    // places = shops, food spots and rides only; never people, the bank, bills, savings or cash
    if (!["transfer", "charges", "airtime", "data", "bills", "subscriptions", "savings", "cash"].includes(cat)) {
      const name = placeName(t.memo);
      places[name] = places[name] || { name, count: 0, total: 0 };
      places[name].count += 1;
      places[name].total += t.amount;
    }
  }
  for (const mo of months) mo.out = Math.max(0, mo.out);
  const totalOut = Math.max(0, spent - reversals.total);

  const peakIndex = months.reduce((best, mo, i) => (mo.out > months[best].out ? i : best), 0);
  const peakPayees = {};
  for (const t of spends) {
    if (Number(t.date.slice(5, 7)) - 1 !== peakIndex) continue;
    const p = payeeOf(t);
    bump(peakPayees, p.key, t.amount, { name: p.name, kind: p.kind }, t);
  }
  const [bigDate, bigDay] = Object.entries(days).sort((a, b) => b[1].total - a[1].total)[0] || [null, null];
  const dayPayees = {};
  for (const t of spends) {
    if (t.date !== bigDate) continue;
    const p = payeeOf(t);
    bump(dayPayees, p.key, t.amount, { name: p.name, kind: p.kind }, t);
  }
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];

  const s = {
    year,
    count: txns.length,
    debits: txns.filter((t) => t.type === "d").length,
    credits: txns.filter((t) => t.type === "c").length,
    totalIn,
    totalOut,
    moved,
    reversals,
    months,
    peak: { index: peakIndex, ...months[peakIndex], top: top(peakPayees, 3) },
    decShare: totalOut ? months[11].out / totalOut : 0,
    byCat,
    topCategory: topCat ? { key: topCat[0], label: LABELS[topCat[0]], total: topCat[1], share: pct(topCat[1], totalOut) } : null,
    topPlaces: Object.values(places).sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 5),
    biggestDay: bigDate ? { date: bigDate, ...bigDay, top: top(dayPayees, 3) } : null,
    biggest,
    airtimeData,
    charges,
    people: { sentTo: top(sentTo), from: top(receivedFrom) },
    topNumber: top(numbers, 1)[0] || null,
    topWeekday: WEEKDAYS[byWeekday.indexOf(Math.max(...byWeekday))],
  };
  s.personality = personality(s);
  return s;
}
