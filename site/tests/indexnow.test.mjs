import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const script = readFileSync(
  new URL("../scripts/indexnow.mjs", import.meta.url),
  "utf8",
);

const key = script.match(/:\s*"([0-9a-f]{32})";/)?.[1];
const keyFile = new URL(`../public/${key}.txt`, import.meta.url);

// IndexNow proves ownership by fetching https://<host>/<key>.txt and comparing it to the
// key in the request body. If the file and the constant drift apart, every submission is
// rejected at the engine with no useful message — so pin them to each other here.
test("the ownership key matches the file the site publishes", () => {
  assert.ok(key, "indexnow.mjs must define a 32-hex ownership key");
  assert.ok(
    existsSync(keyFile),
    `public/${key}.txt must exist, or the engine cannot verify ownership`,
  );
  assert.equal(
    readFileSync(keyFile, "utf8").trim(),
    key,
    "the published key file must contain exactly the key the script sends",
  );
});

test("it submits the live sitemap, not the build output", () => {
  // Submitting URLs the host does not serve yet asks the engines to crawl into a 404.
  assert.match(script, /\/sitemap\.xml/);
  assert.match(script, /shards/, "the sitemap index must be expanded into its shards");
});

test("both accepted statuses are treated as success", () => {
  // 200 = accepted; 202 = accepted while the key is still being validated. Treating 202 as
  // failure would report a working submission as broken.
  assert.match(script, /res\.status !== 200 && res\.status !== 202/);
});

test("a network failure is distinguishable from a rejection", () => {
  assert.match(script, /process\.exitCode = 2/, "network/ownership problems exit 2");
  assert.match(script, /return 1/, "a rejected payload exits 1");
});
