import { test } from "node:test";
import assert from "node:assert/strict";
import { findHeader, pageRows, rowToTxn } from "../lib/parse/columns.js";

// Fake positioned text, laid out like a table statement whose date wraps over four lines.
const P = (x, y, s) => ({ x, y, s, size: 10 });
const head = [P(47, 446, "Date"), P(139, 452, "Transaction"), P(139, 439, "Type"), P(230, 452, "Transaction"), P(230, 439, "Status"),
  P(851, 452, "Transaction"), P(851, 439, "Amount"), P(920, 452, "Settlement"), P(920, 439, "Debit"), P(985, 452, "Settlement"), P(985, 439, "Credit"),
  P(1051, 452, "Balance"), P(1051, 439, "Before"), P(1115, 452, "Balance"), P(1115, 439, "After"), P(1180, 446, "Charge"),
  P(1226, 446, "Beneficiary"), P(1418, 446, "Source"), P(1564, 446, "Narration")];

function row(y, date, { type = "", debit = "0.00", credit = "0.00", charge = "", ben = "", src = "", nar = "" }) {
  const [a, b, c, d] = date;
  return [P(47, y + 19, a), P(47, y + 6, b), P(47, y - 7, c), P(47, y - 19, d), P(139, y, type), P(230, y, "COMPLETED"),
    P(920, y, debit), P(985, y, credit), P(1051, y, "1,000.00"), P(1115, y, "900.00"), charge && P(1180, y, charge),
    ben && P(1226, y, ben), src && P(1418, y, src), nar && P(1564, y, nar)].filter((p) => p && p.s);
}

const page1 = [
  ...head,
  ...row(375, ["2025-", "12-", "07T00:", "02:09"], { type: "TRANSFER", debit: "1,010.00", charge: "10.00", ben: "JOHN DOE", nar: "TRANSFER TO JOHN DOE" }),
  ...row(268, ["2025-", "12-", "07T08:", "53:02"], { credit: "5,000.00", src: "8012345678", nar: "Transfer from ADA OBI" }),
  ...row(161, ["2025-", "12-", "07T09:", "13:19"], { debit: "50.00" }),
  // cut by the page break: only the year and month fit on this page
  P(47, 60, "2025-"), P(47, 47, "12-"),
];
const page2 = [
  P(47, 746, "08T10:"), P(47, 734, "00:00"), P(920, 740, "300.00"), P(985, 740, "0.00"), P(1564, 740, "SAV|1234567890|99999"),
  ...row(650, ["2025-", "12-", "08T11:", "00:00"], { type: "AIRTIME", debit: "200.00", nar: "Airtime 08031234567" }),
];

test("pdf columns: header, wrapped dates, page breaks", () => {
  const header = findHeader(page1);
  assert.ok(header);
  const roles = header.cols.map((c) => c.role).filter(Boolean);
  for (const r of ["date", "debit", "credit", "balance", "narration", "charge", "beneficiary", "source", "type"]) assert.ok(roles.includes(r), r);

  const one = pageRows(page1, header, header.bottom - 1, null);
  assert.equal(one.rows.length, 3);
  assert.ok(one.carry, "the cut-off row is carried over");
  const two = pageRows(page2, header, Infinity, one.carry);
  const txns = [...one.rows, ...two.rows].flatMap((r) => rowToTxn(r) || []);
  assert.deepEqual(
    txns.map((t) => [t.date, t.type, t.amount, t.memo]),
    [
      ["2025-12-07", "d", 1000, "TRANSFER TO JOHN DOE"],
      ["2025-12-07", "d", 10, "TRANSFER CHARGE"],
      ["2025-12-07", "c", 5000, "Transfer from ADA OBI"],
      ["2025-12-07", "d", 50, "LEVY CHARGE"],
      ["2025-12-08", "d", 300, "AUTO SAVE"],
      ["2025-12-08", "d", 200, "Airtime 08031234567"],
    ],
  );
});
