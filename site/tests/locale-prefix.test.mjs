import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const middleware = readFileSync(new URL("../src/middleware.ts", import.meta.url), "utf8");
const routing = readFileSync(new URL("../src/i18n/routing.ts", import.meta.url), "utf8");

// `localePrefix: "always"` means every page lives under /<locale>. Before this matcher was
// widened, a bare path skipped middleware entirely and hit the 404 route: 147 times in 14
// days from YandexBot and ClaudeBot guessing /id/<pci>, /downloads, /compare/<pair>.
test("routing keeps every page under a locale prefix", () => {
  assert.match(
    routing,
    /localePrefix:\s*"always"/,
    "if this changes to as-needed, the bare-path redirect below stops being needed",
  );
});

test("middleware covers bare paths so they redirect instead of 404", () => {
  const matcher = middleware.match(/matcher:\s*\[([\s\S]*?)\],\s*\};/)?.[1];
  assert.ok(matcher, "middleware must export a matcher");
  assert.match(
    matcher,
    /\(\?!/,
    "the bare-path matcher must be a negative lookahead, or it would swallow assets",
  );
});

// The catch-all is only safe if it excludes everything nginx or Next serves directly.
// Adding a root file later without listing it here would make it redirect to /en/<file>.
// String.raw matches the source as written: inside the string literal in middleware.ts a
// literal dot escape appears as \\., so the file text carries two backslashes.
for (const path of [
  String.raw`_next`,
  String.raw`api`,
  String.raw`icon\\.ico`,
  String.raw`favicon`,
  String.raw`apple-touch-icon`,
  String.raw`sitemap`,
  String.raw`robots\\.txt`,
  String.raw`llms`,
  String.raw`data/`,
  String.raw`images/`,
  String.raw`\\.well-known`,
]) {
  test(`the bare-path matcher excludes ${path.replace(/\\/g, "")}`, () => {
    const matcher = middleware.match(/matcher:\s*\[([\s\S]*?)\],\s*\};/)?.[1] ?? "";
    assert.ok(
      matcher.includes(path),
      `assets under ${path} must stay out of the locale redirect`,
    );
  });
}
