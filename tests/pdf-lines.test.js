import { test } from "node:test";
import assert from "node:assert/strict";
import { linesToTxns, layoutShape } from "../lib/parse/pdf.js";

// Fake statements, written as the text lines pdf.js gives us.
const oneLine = [
  "Account Name: ADEBAYO TUNDE OLA",
  "Date | Description | Debit | Credit | Balance",
  "Opening Balance | 10,000.00",
  "02 Jan 2026 | TRANSFER TO JOHN DOE | 2,000.00 | | 8,000.00",
  "03 Jan 2026 | SALARY | | 50,000.00 | 58,000.00",
  "04 Jan 2026 | AIRTIME 08031234567 | 500.00 | | 57,500.00",
  "05 Jan 2026 | TotalEnergies fuel | 5,000.00 | | 52,500.00",
  "06 Jan 2026 | POS | 2,500.00 | | 50,000.00",
];

const wrapped = [
  "Period 01 Jan 2026 - 31 Dec 2026",
  "Trans. Time | Value Date | Description | Debit/Credit | Balance | Channel | Transaction Reference",
  "Sat, 02 Jan 2026 | 02 Jan 2026 | Transfer to JOHN",
  "10:22:01 | | DOE | -2,000.00 | 8,000.00 | Mobile | 250102010000",
  "03 Jan 2026 | 03 Jan 2026 | Transfer from",
  "11:00:00 | | ACME LTD | +50,000.00 | 58,000.00 | Mobile | 2501",
  "04 Jan 2026 | 04 Jan 2026 | Airtime",
  "09:00:00 | | 08031234567 | -500.00 | 57,500.00 | Mobile | 2501",
  "05 Jan 2026 | 05 Jan 2026 | Card POS",
  "09:00:00 | | SHOPRITE | -5,000.00 | 52,500.00 | POS | 2501",
  "06 Jan 2026 | 06 Jan 2026 | Transfer to",
  "09:00:00 | | MAMA | -2,500.00 | 50,000.00 | Mobile | 2501",
];

const noKobo = [
  "Date | Narration | Money In | Money Out | Balance",
  "02.01.2026 | TRF TO JOHN | | ₦2,000 | ₦8,000",
  "03.01.2026 | FROM ACME | ₦50,000 | | ₦58,000",
  "04.01.2026 | AIRTIME | | ₦500 | ₦57,500",
  "05.01.2026 | POS | | ₦5,000 | ₦52,500",
  "06.01.2026 | TRF | | ₦2,500 | ₦50,000",
];

const expected = [
  ["2026-01-02", "d", 2000],
  ["2026-01-03", "c", 50000],
  ["2026-01-04", "d", 500],
  ["2026-01-05", "d", 5000],
  ["2026-01-06", "d", 2500],
];

for (const [name, lines] of Object.entries({ oneLine, wrapped, noKobo })) {
  test(`pdf lines: ${name}`, () => {
    const got = linesToTxns(lines).map((t) => [t.date, t.type, t.amount]);
    assert.deepEqual(got, expected);
  });
}

test("pdf lines: wrapped memo is joined and cleaned", () => {
  const t = linesToTxns(wrapped);
  assert.match(t[0].memo, /^Transfer to JOHN DOE/);
  assert.doesNotMatch(t[0].memo, /Sat|10:22/);
});

test("layout shape hides names, amounts and numbers", () => {
  const shape = layoutShape(oneLine);
  assert.doesNotMatch(shape, /JOHN|ADEBAYO|SALARY|[0-8]/);
  assert.match(shape, /Date \| Description \| Debit \| Credit \| Balance/);
  assert.match(shape, /99 Jan 9999/);
});
