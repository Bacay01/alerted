import { parseCsv } from "./csv.js";

// Reads one statement file on this device. Returns { txns: [{ date, type, amount, memo, phone? }], holder }.
export async function readStatement(file, password, onProgress) {
  const name = file.name.toLowerCase();
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const isZip = head[0] === 0x50 && head[1] === 0x4b; // "PK" — .xlsx
  const isOldXls = head[0] === 0xd0 && head[1] === 0xcf; // binary Excel 97-2003

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { parsePdf } = await import("./pdf.js");
    return parsePdf(await file.arrayBuffer(), password, onProgress);
  }
  if (isZip) {
    const { parseXlsx } = await import("./xlsx.js");
    return parseXlsx(await file.arrayBuffer());
  }
  if (isOldXls) throw new Error("OLD_XLS");
  if (/\.(csv|txt|xls|xlsx)$/.test(name) || file.type.startsWith("text/")) {
    const text = await file.text();
    if (/<table/i.test(text.slice(0, 5000))) {
      const { parseHtmlTable } = await import("./xlsx.js");
      return parseHtmlTable(text);
    }
    return parseCsv(text);
  }
  throw new Error("UNSUPPORTED");
}
