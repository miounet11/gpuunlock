import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
const middleware = readFileSync(new URL("../src/middleware.ts", import.meta.url), "utf8");

// Both files exist only at the root. next-intl's middleware still catches the locale-prefixed
// guesses and the app answers 404 — the access log showed crawlers walking into
// /en/robots.txt and /en/sitemap.xml (21 hits each in 14 days). A redirect is the fix, and it
// has to live in next.config.ts because `redirects()` runs before middleware.
for (const file of ["robots.txt", "sitemap.xml"]) {
  test(`locale-prefixed /${file} redirects to the root copy`, () => {
    const rule = config.match(
      new RegExp(
        `source:\\s*"/:locale\\([^)]*\\)/${file.replace(".", "\\.")}",\\s*destination:\\s*"/([^"]+)"`,
      ),
    );
    assert.ok(rule, `next.config.ts must redirect /:locale/${file}`);
    assert.equal(rule[1], file, `the redirect must land on /${file}`);
  });
}

test("the locale pattern covers every locale the site publishes", () => {
  const rule = config.match(/source:\s*"\/:locale\(([^)]*)\)\/robots\.txt"/)?.[1];
  assert.ok(rule, "the redirect must name its locales explicitly");
  const locales = rule.split("|");

  const routing = readFileSync(new URL("../src/i18n/routing.ts", import.meta.url), "utf8");
  const declared = [...routing.matchAll(/"([a-z]{2})"/g)].map((m) => m[1]);
  for (const locale of declared) {
    assert.ok(
      locales.includes(locale),
      `locale "${locale}" is published but its /${locale}/robots.txt would still 404`,
    );
  }
});

test("middleware does not try to locale-route the root files", () => {
  // middleware runs on /<locale>/:path*, so it would otherwise claim these before the
  // redirect could answer. The redirect is listed first on purpose; if it moves below
  // another catch-all, or the matcher starts covering the root files, this fails.
  assert.doesNotMatch(middleware, /robots\.txt|sitemap\.xml/);
});
