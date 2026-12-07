// A made-up but realistic year of alerts for "Try with sample data".
// Deterministic (seeded), so the demo is the same every time. No real people or banks.

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FOOD = [
  ["POS · MAMA T KITCHEN", 2500, 6500, 5],
  ["POS · SUYA JOINT", 1500, 4000, 3],
  ["POS · SHAWARMA SPOT", 2500, 5000, 3],
  ["POS · CHOW CORNER", 3000, 8000, 2],
  ["POS · BUKA SEVEN", 1500, 3500, 2],
];
const MOVE = [
  ["RIDE · CITY CABS", 1800, 6500, 4],
  ["KEKE · TRANSPORT", 300, 1200, 4],
  ["FUEL · SUNRISE FILLING STATION", 8000, 25000, 2],
];
const PEOPLE = ["CHIDI O.", "AMAKA E.", "TUNDE A.", "MUM", "KEMI B.", "EMEKA N."];
// made-up numbers for the demo (mostly zeros on purpose)
const NUMBERS = [["08130000425", 6], ["09020000117", 3], ["07060000388", 1]];

export function sampleYear(year = 2026) {
  const r = rng(2026);
  const pick = (list) => {
    const total = list.reduce((s, x) => s + x[3], 0);
    let k = r() * total;
    for (const x of list) if ((k -= x[3]) <= 0) return x;
    return list[0];
  };
  const between = (a, b, step = 50) => Math.round((a + r() * (b - a)) / step) * step;
  const out = [];
  const add = (date, type, amount, memo, phone) => out.push({ date, type, amount, memo, ...(phone ? { phone } : {}) });
  const number = () => pick(NUMBERS.map(([n, w]) => [n, 0, 0, w]))[0];

  const start = Date.UTC(year, 0, 1);
  for (let day = 0; day < 365; day++) {
    const dt = new Date(start + day * 864e5);
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    const date = `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dec = m === 12 ? 1.9 : 1;
    const weekend = [0, 6].includes(dt.getUTCDay()) ? 1.35 : 1;

    // monthly
    if (d === 25) add(date, "c", m >= 7 ? 420000 : 350000, "SALARY · BRIGHTWORKS LTD");
    if (d === 25) add(date, "d", 50, "STAMP DUTY");
    if (d === 1) add(date, "d", 30000, "TRANSFER TO RENT SAVINGS");
    if (d === 5) add(date, "d", between(9000, 15000, 500), "ELECTRICITY TOKEN");
    if (d === 9) add(date, "d", 4400, "STREAMING SUBSCRIPTION");
    if (d === 28) add(date, "d", between(160, 320, 4), "SMS ALERT CHARGES");
    if (d === 28 && m % 3 === 0) add(date, "d", 50, "CARD MAINTENANCE FEE");

    // daily life
    if (r() < 0.34) add(date, "d", [200, 500, 1000, 1500, 2000][Math.floor(r() * 5)], "AIRTIME TOP-UP", number());
    if (r() < 0.2) {
      const gb = [1, 2, 5, 10][Math.floor(r() * 4)];
      add(date, "d", { 1: 1000, 2: 1500, 5: 3500, 10: 5000 }[gb], `DATA BUNDLE · ${gb}GB`, number());
    }
    for (let k = 0; k < 2; k++) {
      if (r() < 0.34 * dec * weekend) {
        const [memo, a, b] = pick(FOOD);
        add(date, "d", between(a, b) * (m === 12 ? 1.3 : 1), memo);
      }
    }
    if (r() < 0.55) {
      const [memo, a, b] = pick(MOVE);
      add(date, "d", between(a, b), memo);
    }
    if (r() < 0.12 * dec) add(date, "d", between(4000, 28000, 100) * (m === 12 ? 1.5 : 1), "POS · GREENLEAF SUPERMART");
    if (r() < 0.16 * dec) {
      const amount = between(2000, m === 12 ? 40000 : 20000, 500);
      add(date, "d", amount, `TRANSFER TO ${PEOPLE[Math.floor(r() * PEOPLE.length)]}`);
      add(date, "d", amount <= 5000 ? 10.75 : amount <= 50000 ? 26.88 : 53.75, "NIP TRANSFER FEE");
    }
    if (r() < 0.07) {
      const amount = between(5000, 30000, 500);
      add(date, "c", amount, `TRANSFER FROM ${PEOPLE[Math.floor(r() * PEOPLE.length)]}`);
      if (amount >= 10000) add(date, "d", 50, "STAMP DUTY");
    }
  }

  // December specials
  add(`${year}-12-13`, "d", 35000, "OWAMBE ASO-EBI");
  add(`${year}-12-23`, "d", 85000, "POS · GREENLEAF SUPERMART");
  add(`${year}-12-26`, "d", 45000, "DETTY DECEMBER · BEACH TRIP");
  add(`${year}-12-31`, "d", 30000, "POS · CHOW CORNER");

  return out.sort((a, b) => a.date.localeCompare(b.date));
}
