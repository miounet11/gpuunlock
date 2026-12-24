// The DOWNLOADS array in src/data/downloads.ts is valid JSON on purpose.
// This extracts that literal and compares it with public/data/downloads.json
// so the static mirror cannot drift from the component data.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

function extractDownloads(src) {
  const marker = "export const DOWNLOADS = ";
  const start = src.indexOf(marker);
  const end = src.lastIndexOf("] as const");
  assert.ok(start >= 0 && end > start, "DOWNLOADS literal missing");
  const literal = src.slice(start + marker.length, end + 1);
  assert.equal(literal.includes(" as const"), false, "as const leaked into the JSON literal");
  return JSON.parse(literal);
}

test("downloads.ts matches public/data/downloads.json", () => {
  const items = extractDownloads(read("../src/data/downloads.ts"));
  const json = JSON.parse(read("../public/data/downloads.json"));
  assert.equal(json.categoryId, "ai-software-downloads");
  assert.ok(Array.isArray(json.software));
  assert.deepEqual(items, json.software);
});
