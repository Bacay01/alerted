// Made-up alerts for the intro (no real banks or people).
const raw = [
  ["d", 4500, "POS · MAMA T KITCHEN"],
  ["c", 25000, "TRANSFER FROM MUM"],
  ["d", 1000, "AIRTIME TOP-UP"],
  ["d", 3500, "DATA BUNDLE · 10GB"],
  ["d", 12000, "TRANSFER TO CHIDI O."],
  ["d", 800, "KEKE · TRANSPORT"],
  ["c", 180000, "SALARY · JAN"],
  ["d", 6200, "POS · SUPERMART"],
  ["d", 15000, "FUEL · FILLING STATION"],
  ["d", 2500, "SHAWARMA SPOT"],
  ["c", 7000, "TRANSFER FROM TUNDE A."],
  ["d", 50, "SMS ALERT CHARGE"],
  ["d", 9900, "STREAMING SUB"],
  ["d", 30000, "RENT CONTRIBUTION"],
  ["d", 1500, "POS · SUYA JOINT"],
  ["c", 180000, "SALARY · JUN"],
  ["d", 4000, "BOLT RIDE"],
  ["d", 22000, "OWAMBE ASO-EBI"],
  ["d", 2000, "AIRTIME TOP-UP"],
  ["c", 15000, "REFUND · ONLINE ORDER"],
  ["d", 7500, "POS · MAMA T KITCHEN"],
  ["d", 45000, "DETTY DECEMBER 🎉"],
  ["d", 3000, "DATA BUNDLE · 5GB"],
  ["c", 180000, "SALARY · DEC"],
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

let bal = 82340.1;
export const STORM = raw.map(([t, amount, memo], i) => {
  bal += t === "c" ? amount : -amount;
  const month = Math.min(11, Math.floor((i / raw.length) * 12));
  return { id: i, type: t, amount, memo, balance: Math.max(bal, 1250.4), month: MONTHS[month], day: ((i * 7) % 27) + 1 };
});

export const TOTAL_ALERTS = 1284;

export const naira = (n) => "₦" + n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
