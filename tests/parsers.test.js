// Run with: npm test   (Node's built-in test runner — no extra packages)
// All fixtures are made-up statements with fake names and numbers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCsv } from "../lib/parse/csv.js";
import { parseXlsx, parseHtmlTable } from "../lib/parse/xlsx.js";
import { parseDate, parseAmount, scrubMemo, findHolder } from "../lib/parse/common.js";
import { analyze, personName, categorize } from "../lib/analyze.js";
import { sampleYear } from "../lib/sample.js";

const dir = new URL("./fixtures/", import.meta.url);
const expected = JSON.parse(readFileSync(new URL("expected.json", dir), "utf8"));
const read = (name) => readFileSync(new URL(name, dir));
const sum = (txns, type) => Math.round(txns.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0) * 100) / 100;

async function parseFixture(name) {
  if (name.endsWith(".xlsx")) {
    const b = read(name);
    return parseXlsx(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  }
  if (name.endsWith(".xls")) return parseHtmlTable(read(name).toString("utf8"));
  return parseCsv(read(name).toString("utf8"));
}

for (const [name, exp] of Object.entries(expected)) {
  test(`${name}: every transaction, exact totals, holder`, async () => {
    const { txns, holder } = await parseFixture(name);
    assert.equal(txns.length, exp.count);
    assert.equal(sum(txns, "c"), exp.in);
    assert.equal(sum(txns, "d"), exp.out);
    assert.equal(holder, exp.holder);
    // privacy: no long numbers survive in descriptions
    assert.ok(txns.every((t) => !/\d{6,}/.test(t.memo)), "a long number leaked into a description");
  });
}

test("OPay-style: own-account money and auto-save are moved, not income/spending; top-up number kept", async () => {
  const { txns, holder } = await parseFixture("opay.csv");
  const s = analyze(txns, { holders: [holder] });
  const e = expected["opay.csv"];
  assert.equal(s.moved.in, e.self_in);
  assert.equal(s.moved.out, e.savings_out);
  assert.equal(Math.round(s.totalIn), Math.round(e.in - e.self_in));
  assert.equal(s.topNumber?.phone, e.top_number);
});

test("Kuda-style: names come from the To / From column", async () => {
  const { txns } = await parseFixture("kuda.csv");
  const s = analyze(txns);
  assert.equal(s.people.from[0].name, expected["kuda.csv"].top_sender);
  assert.ok(s.people.sentTo.length > 0);
});

test("GTB-style Excel: reversals cancel spending; transfer to own OPay is moved", async () => {
  const { txns, holder } = await parseFixture("gtb.xlsx");
  const s = analyze(txns, { holders: [holder] });
  const e = expected["gtb.xlsx"];
  assert.equal(s.reversals.total, e.reversals);
  assert.equal(s.moved.out, e.self_out);
  assert.equal(Math.round(s.totalOut), Math.round(e.out - e.self_out - e.reversals));
});

test("'This is me' marks a name as the user's own account", () => {
  const txns = [
    { date: "2026-03-01", type: "d", amount: 5000, memo: "TRANSFER TO JOHN DOE" },
    { date: "2026-03-02", type: "d", amount: 2000, memo: "POS MAMA T KITCHEN" },
    { date: "2026-03-03", type: "c", amount: 9000, memo: "SALARY" },
  ];
  assert.equal(analyze(txns).totalOut, 7000);
  assert.equal(analyze(txns, { self: ["John Doe"] }).totalOut, 2000);
});

test("dates in Nigerian statement formats", () => {
  assert.equal(parseDate("07 Dec 2026 10:22:11"), "2026-12-07");
  assert.equal(parseDate("07/12/2026 09:15"), "2026-12-07");
  assert.equal(parseDate("07-Dec-26"), "2026-12-07");
  assert.equal(parseDate("Dec 7, 2026"), "2026-12-07");
  assert.equal(parseDate("2026-12-07T10:22:11"), "2026-12-07");
  assert.equal(parseDate("46363"), "2026-12-07"); // Excel serial
  assert.equal(parseDate("not a date"), null);
});

test("amounts", () => {
  assert.equal(parseAmount("₦12,500.00"), 12500);
  assert.equal(parseAmount("(4,000.00)"), -4000);
  assert.equal(parseAmount("1,000.00 DR"), -1000);
  assert.equal(parseAmount("--"), null);
});

test("names from transfer descriptions", () => {
  assert.equal(personName("NIP TRF TO ••• CHIDI OKAFOR"), "Chidi Okafor");
  assert.equal(personName("NIP/FROM/JOHN DOE/ACCESS BANK"), "John Doe");
  assert.equal(personName("FIP:ZIB/TUNDE ADE/TRF FROM TUNDE ADE TO SAMUEL"), "Tunde Ade");
  assert.equal(personName("TRANSFER TO RENT SAVINGS"), null);
  assert.equal(categorize("OWealth Auto Save"), "savings");
  assert.equal(categorize("ATM WITHDRAWAL IKEJA"), "cash");
});

test("privacy helpers", () => {
  assert.equal(scrubMemo("TRF TO 0123456789 CHIDI test@mail.com"), "TRF TO ••• CHIDI •••");
  assert.equal(findHolder(["Account Name: JOHN DOE SMITH", "x"]), "JOHN DOE SMITH");
});

test("sample year: rent savings count as moved, not spent", () => {
  const s = analyze(sampleYear());
  assert.ok(s.moved.out >= 30000 * 12);
  assert.ok(s.totalOut > 0 && s.totalIn > 0);
});
