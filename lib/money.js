export const naira = (n) => "₦" + Math.round(n).toLocaleString("en-NG");
export const nairaExact = (n) => "₦" + n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function nairaShort(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return "₦" + (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (a >= 1e6) return "₦" + (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (a >= 1e4) return "₦" + Math.round(n / 1e3) + "k";
  return naira(n);
}

export const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// dates are kept as "YYYY-MM-DD" strings everywhere (no timezone surprises)
export function prettyDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export function weekday(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
