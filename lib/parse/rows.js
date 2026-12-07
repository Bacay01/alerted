// Turns a table (from CSV, Excel or an HTML .xls) into transactions.
import { finalize, findHolder, guessType, normHeader, parseAmount, parseDate } from "./common.js";

const H = {
  date: /^(trans(action)? date|txn date|tran date|posting date|post date|date|trans(action)? time|date time|date ?\/ ?time|trans(action)? date time|transaction date and time|date posted)$/,
  valueDate: /^value date$/,
  desc: /(description|narration|narrative|remarks?|details|particulars|memo)/,
  debit: /^(debit|debits|debit amount|withdrawals?|withdrawal amount|money out|paid out|dr|outflow|amount out)$/,
  credit: /^(credit|credits|credit amount|deposits?|deposit amount|lodgements?|money in|paid in|cr|inflow|amount in)$/,
  amount: /^(amount|transaction amount|amt)$/,
  type: /^(type|dr\/cr|cr\/dr|d\/c|direction|debit\/credit|transaction type|dr cr)$/,
  party: /^(to ?\/ ?from|from ?\/ ?to|beneficiary|beneficiary name|counterparty|counter party|recipient|sender|sender name|receiver|payee|account name)$/,
};

export function parseRows(rows) {
  let hi = -1;
  let col = {};
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const r = rows[i].map(normHeader);
    const find = (re) => r.findIndex((c) => re.test(c));
    let date = find(H.date);
    if (date < 0) date = find(H.valueDate);
    const debit = find(H.debit);
    const credit = find(H.credit);
    const amount = find(H.amount);
    if (date >= 0 && (debit >= 0 || credit >= 0 || amount >= 0)) {
      const descs = r.map((c, k) => (H.desc.test(c) ? k : -1)).filter((k) => k >= 0);
      hi = i;
      col = { date, descs, debit, credit, amount, type: find(H.type), party: find(H.party) };
      break;
    }
  }
  if (hi < 0) throw new Error("NO_COLUMNS");

  const holder = findHolder(rows.slice(0, hi).map((r) => r.join(" ")));
  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const date = parseDate(r[col.date]);
    if (!date) continue;
    const memo = col.descs.map((k) => r[k]).filter(Boolean).join(" · ");
    let amount = null;
    let type = null;
    if (col.debit >= 0 || col.credit >= 0) {
      const d = Math.abs(parseAmount(r[col.debit]) || 0);
      const c = Math.abs(parseAmount(r[col.credit]) || 0);
      if (d > 0) [amount, type] = [d, "d"];
      else if (c > 0) [amount, type] = [c, "c"];
    } else {
      const a = parseAmount(r[col.amount]);
      if (a) {
        amount = Math.abs(a);
        const t = col.type >= 0 ? String(r[col.type]).toUpperCase() : "";
        type = t.startsWith("C") ? "c" : t.startsWith("D") ? "d" : a < 0 ? "d" : guessType(memo);
      }
    }
    // a separate "To / From" column becomes part of the description, so names are found
    const party = col.party >= 0 ? String(r[col.party] || "").trim() : "";
    if (amount) out.push({ date, type, amount, memo: party && party !== "-" ? `${type === "c" ? "FROM" : "TO"} ${party} · ${memo}` : memo });
  }
  return { txns: finalize(out), holder };
}
