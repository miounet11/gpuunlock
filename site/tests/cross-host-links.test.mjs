import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;

function read(rel) {
  return readFileSync(join(ROOT, rel), "utf8");
}

function walk(dir, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, name);
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (/\.(tsx?|mjs)$/.test(name)) out.push(rel);
  }
  return out;
}

// /install and /faq were moved to gpu-unlock.com. An in-app Link to either still works
// (the redirect catches it), but it costs a hop and hides a host change behind a 301 —
// the visitor lands somewhere the page never said they were going. Link absolutely.
const MOVED = ["/install", "/faq"];

test("no page links to a route that was moved to the install host", () => {
  const files = walk("src/app").concat(walk("src/components"));
  const offenders = [];

  for (const file of files) {
    const src = read(file);
    for (const path of MOVED) {
      // Match Link href="/install" and href={"/install"}, not absolute URLs.
      const re = new RegExp(`<Link[^>]*href=["']${path}["']`, "g");
      if (re.test(src)) offenders.push(`${file} -> Link ${path}`);
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `moved routes must be linked as absolute cross-host URLs:\n${offenders.join("\n")}`,
  );
});

test("friend links are deduplicated, canonical and open safely", () => {
  const site = read("src/lib/site.ts");
  const layout = read("src/app/layout.tsx");

  // The config is the single source of truth for the eight targets: two partners plus
  // the six sites on this host, with no duplicate origin.
  const block = site.slice(site.indexOf("FRIEND_LINKS"), site.indexOf("as const;", site.indexOf("FRIEND_LINKS")));
  const hrefs = [...block.matchAll(/href:\s*([^,]+),/g)].map((m) =>
    m[1].trim().replace(/^["']|["']$/g, ""),
  );
  const labels = [...block.matchAll(/label:\s*"([^"]+)",/g)].map((m) => m[1]);
  const groups = [...block.matchAll(/group:\s*"([^"]+)"/g)].map((m) => m[1]);

  const expected = [
    "https://www.xntou.cn/",
    "https://www.lawshen.cn/",
    "SITE",
    "INSTALL_SITE",
    "https://www.stratat.com",
    "https://www.cleanyourtv.cc",
    "https://www.jevcode.ai",
    "https://www.androidadcleaner.com",
  ];
  assert.deepEqual(hrefs, expected, "friend targets must be fixed and deduplicated");
  assert.equal(new Set(hrefs).size, hrefs.length, "no origin may appear twice");
  assert.deepEqual(
    groups,
    ["partner", "partner", "own", "own", "own", "own", "own", "own"],
    "partners and own sites must be grouped",
  );
  assert.equal(labels.length, 8, "every link needs a visible label");
  assert.ok(
    hrefs.every((h) => h.startsWith("https://") || h === "SITE" || h === "INSTALL_SITE"),
    "friend links must be https, never relative",
  );
  assert.ok(!/absUrl|localeUrl/.test(block), "friend hrefs must not be built by site helpers");

  // The footer renders the config as-is: no helper interpolation, no nofollow, and the
  // two external sites keep their trailing slash in the markup.
  assert.match(layout, /FRIEND_LINKS\.map\(/, "the shared footer must iterate the config");
  assert.match(layout, /target="_blank" rel="noopener"/, "external links open in a new tab");
  assert.ok(!/nofollow/i.test(layout), "friend links must not be nofollow");
  assert.match(layout, /友情链接/, "the section needs a heading");
  assert.match(layout, /\{link\.href\}/, "the exact config href must reach the markup");
  assert.match(layout, /\{link\.label\}/, "the config label is the anchor text");
  assert.match(layout, /data-group=\{link\.group\}/, "group must be visible in the markup");

  // Neither the sitemap nor robots may absorb a display-only outbound link.
  assert.ok(!/xntou|lawshen/.test(read("src/app/sitemap.ts")));
  assert.ok(!/xntou|lawshen/.test(read("src/app/robots.ts")));
});

test("installUrl produces the host the redirect actually points at", () => {
  // The redirect target and the helper have to agree, or a link and a redirect would send
  // one visitor to two different hosts for the same path.
  const site = read("src/lib/site.ts");
  const config = read("next.config.ts");

  const installSite = site.match(/INSTALL_SITE\s*=\s*"([^"]+)"/)?.[1];
  assert.ok(installSite, "INSTALL_SITE must be a literal so it can be checked");

  const redirected = [...config.matchAll(/destination:\s*"([^"]+)\/:locale\/install"/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(
    redirected,
    [installSite],
    "the /install redirect must land on INSTALL_SITE",
  );

  assert.match(site, /export function installUrl/, "installUrl helper must exist");
});
