/**
 * Fleet dashboard: one board for every site on this host.
 *
 * Reads the nginx access logs that already exist, so it adds no instrumentation to the sites
 * themselves and cannot change their behaviour. Three questions it answers:
 *
 *   1. Is each site up?          — last 5xx rate, last seen request, current build id
 *   2. Are crawlers coming?      — bot requests per site per day, split named vs unknown
 *   3. Is content still growing? — pages published per day, from the site's own signals
 *
 * Why logs and not analytics: the sites already write one line per request into
 * /var/log/nginx/*.log, rotated by logrotate. Adding a client-side tracker would need a
 * consent story, a third-party script and a schema; the logs are already there and are what
 * the existing daily report reads, so the two numbers agree.
 *
 * Three log formats are in play because the sites were built at different times:
 *   json   — gpuunlock, gpu-unlock, strata (same field order, see gpu-unlock-logformat.conf)
 *   timing — jevcode (custom log_format for latency)
 *   combined — androidadcleaner, and the shared access.log (cleanyourtv, jevcode, xiaoshuo, …)
 * Detection is per line, not per file, so a format change mid-file cannot silently zero a
 * counter.
 */
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Load /opt/fleet/.env if present.
 *
 * The webhook is a credential, so it lives in a root-owned dotenv file rather than in
 * ecosystem.config.cjs (which is in the repo). Parsed by hand: `node --env-file` would make the
 * process fail to start when the file is absent, and this must work without an alert channel
 * configured — the board is useful before the alerts are.
 *
 * An already-set variable wins, so `FLEET_WEBHOOK=... node server.mjs` still overrides the file.
 */
function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    const value = m[2].trim().replace(/^["']|["']$/g, "");
    if (value && !process.env[m[1]]) process.env[m[1]] = value;
  }
}
loadEnvFile("/opt/fleet/.env");

const PORT = Number(process.env.FLEET_PORT || 8099);
/** Listen address. Distinct from FLEET_HOST (the public name); conflating them would make
 *  "which address do I bind" and "what URL do I link to" impossible to configure apart. */
const HOST = process.env.FLEET_BIND || "127.0.0.1";
/** Public name, for links in alerts. The board is mounted at /_fleet/ on this vhost. */
const PUBLIC_HOST = process.env.FLEET_HOST || "gpuunlock.com";
/** Only this prefix may appear in a log path; the board must not become an arbitrary reader. */
const LOG_DIR = "/var/log/nginx";
const DAYS = 14;

/**
 * One entry per public site.
 *
 * `logs` may hold more than one file: cleanyourtv and jevcode predate the per-site logs and
 * still write into the shared access.log, so their numbers come from a filtered read of that
 * file. `hostFilter` keeps the shared file from crediting one site with another's requests —
 * without it every site would show the same totals.
 */
const SITES = [
  {
    id: "gpuunlock",
    name: "GPU Unlock Reference",
    host: "gpuunlock.com",
    logs: [{ file: "gpuunlock-access.log" }],
    build: { kind: "next", dir: "/opt/gpuunlock/.next/standalone" },
    /** Content is data files, not pages: a new benchmark row is what "published" means here. */
    content: { kind: "glob", dir: "/opt/gpuunlock/site/src/data", pattern: /\.(ts|json)$/ },
  },
  {
    id: "gpu-unlock",
    name: "GPU Unlock",
    host: "gpu-unlock.com",
    logs: [{ file: "gpu-unlock-access.log" }],
    build: { kind: "next", dir: "/opt/gpu-unlock/.next/standalone" },
    content: { kind: "glob", dir: "/opt/gpu-unlock/site/src/data", pattern: /\.(ts|json)$/ },
  },
  {
    id: "stratat",
    name: "Strata",
    host: "stratat.com",
    logs: [{ file: "strata-access.log" }],
    build: { kind: "next", dir: "/opt/stratat/apps/www/.next/standalone/apps/www" },
    /** Content grows by files in the guides corpus; the counts are the publication signal. */
    content: { kind: "glob", dir: "/opt/stratat/scripts/content/out", pattern: /\.json$/ },
  },
  {
    id: "cleanyourtv",
    name: "CleanYourTV",
    host: "cleanyourtv.cc",
    logs: [{ file: "access.log", hostFilter: /cleanyourtv\.cc/ }],
    build: { kind: "static", dir: "/var/www/cleanyourtv" },
    content: { kind: "glob", dir: "/var/www/cleanyourtv", pattern: /\.html$/ },
  },
  {
    id: "jevcode",
    name: "JevCode",
    host: "jevcode.ai",
    logs: [
      { file: "jevcode-timing.log" },
      { file: "access.log", hostFilter: /jevcode\.ai/ },
    ],
    build: { kind: "static", dir: "/var/www/jevcode/current" },
    content: { kind: "glob", dir: "/var/www/jevcode/current", pattern: /\.html$/ },
  },
  {
    id: "androidadcleaner",
    name: "Android Ad Cleaner",
    host: "androidadcleaner.com",
    logs: [{ file: "androidadcleaner.access.log" }],
    build: { kind: "static", dir: "/var/www/androidadcleaner" },
    content: { kind: "glob", dir: "/var/www/androidadcleaner", pattern: /\.html$/ },
  },
];

/**
 * Crawler identity. Grouped because "how many bots" is useless on its own: a search engine
 * fetching a page is the site working, an SEO scraper fetching it is noise, and the split is
 * what tells you whether the crawl budget is being spent on anything.
 */
const BOTS = [
  { name: "Googlebot", re: /Googlebot|Google-InspectionTool/i, kind: "search" },
  { name: "Bingbot", re: /bingbot|BingPreview/i, kind: "search" },
  { name: "Baiduspider", re: /Baiduspider/i, kind: "search" },
  { name: "YandexBot", re: /YandexBot/i, kind: "search" },
  { name: "DuckDuckBot", re: /DuckDuckBot/i, kind: "search" },
  { name: "Applebot", re: /Applebot/i, kind: "search" },
  { name: "GPTBot", re: /GPTBot/i, kind: "ai" },
  { name: "ClaudeBot", re: /ClaudeBot|anthropic-ai/i, kind: "ai" },
  { name: "PerplexityBot", re: /PerplexityBot/i, kind: "ai" },
  { name: "ExaSearchBot", re: /ExaSearchBot/i, kind: "ai" },
  { name: "LinkupBot", re: /LinkupBot/i, kind: "ai" },
  // One entry per family would push the real search engines off the card; the group is what
  // matters, because these fetch pages without sending readers.
  { name: "SEO crawlers", re: /SemrushBot|AhrefsBot|MJ12bot|DotBot|DataForSeo/i, kind: "seo" },
  { name: "curl/wget", re: /\bcurl\/|\bwget\//i, kind: "tool" },
  { name: "uptime probe", re: /UptimeRobot|Pingdom|StatusCake|BetterUptime/i, kind: "monitor" },
];

export function classifyBot(ua) {
  if (!ua) return null;
  for (const bot of BOTS) if (bot.re.test(ua)) return bot;
  return null;
}

/** RFC-ish combined log line. `$request` may contain spaces, so it is matched as a group. */
const COMBINED_RE =
  /^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+) [^"]*" (\d{3}) (\d+|-) "([^"]*)" "([^"]*)"/;

/**
 * Parse one log line into `{ t, ip, method, uri, status, ua }`, or null.
 *
 * The three formats are tried in order of how cheap they are to rule out: a leading `{` means
 * JSON, a `[` in the middle means combined, everything else is the jevcode timing format.
 */
export function parseLine(line) {
  if (!line) return null;
  if (line.charCodeAt(0) === 123 /* { */) {
    try {
      const d = JSON.parse(line);
      return {
        t: d.t || d.time || "",
        ip: d.ip || d.remote_addr || "",
        method: d.method || "",
        uri: d.uri || d.path || "",
        status: Number(d.status) || 0,
        ua: d.ua || d.http_user_agent || "",
      };
    } catch {
      return null;
    }
  }
  const m = COMBINED_RE.exec(line);
  if (m) {
    return {
      t: toIso(m[2]),
      ip: m[1],
      method: m[3],
      uri: m[4],
      status: Number(m[5]) || 0,
      ua: m[8],
    };
  }
  // jevcode timing format. Field names seen on the host: time, status, request_uri, ua.
  const kv = {};
  for (const part of line.split("\t")) {
    const eq = part.indexOf("=");
    if (eq > 0) kv[part.slice(0, eq)] = part.slice(eq + 1);
  }
  if (kv.time || kv.status) {
    return {
      t: kv.time || "",
      ip: kv.remote_addr || "",
      method: kv.method || "",
      uri: kv.request_uri || kv.uri || "",
      status: Number(kv.status) || 0,
      ua: kv.ua || kv.http_user_agent || "",
    };
  }
  return null;
}

/** Nginx time_iso8601 is already ISO; combined format is not. */
function toIso(nginxTime) {
  // 27/Oct/2026:07:17:17 +0000
  const m = /^(\d{2})\/(\w{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})$/.exec(nginxTime || "");
  if (!m) return nginxTime || "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mon = String(months.indexOf(m[2]) + 1).padStart(2, "0");
  return `${m[3]}-${mon}-${m[1]}T${m[4]}:${m[5]}:${m[6]}${m[7].slice(0, 3)}:${m[7].slice(3)}`;
}

const dayOf = (iso) => (iso && iso.length >= 10 ? iso.slice(0, 10) : null);

/**
 * Read a log file and fold it into per-day counters.
 *
 * Streamed rather than read whole: strata-access.log is 35 MB and grows, and the board is
 * polled by a browser. Lines are counted, not stored — nothing here holds per-request state
 * beyond the counters returned.
 */
/**
 * The log plus its rotated companions, newest first.
 *
 * logrotate moves yesterday's traffic into `access.log.1` and then `.2.gz`, so reading only the
 * live file made "yesterday" permanently zero. That is not cosmetic: the no-crawl rule needs
 * yesterday to be non-zero before it can fire, so the rule could never fire, and the 14-day
 * chart had a single bar.
 */
function logCandidates(file) {
  const base = `${LOG_DIR}/${file}`;
  const out = [];
  if (existsSync(base)) out.push(base);
  for (let i = 1; i <= DAYS + 1; i++) {
    for (const suffix of [`.${i}`, `.${i}.gz`]) {
      const p = base + suffix;
      if (existsSync(p)) {
        out.push(p);
        break;
      }
    }
  }
  return out;
}

/** Lines of a log, transparently decompressing the rotated .gz files. */
async function* linesOf(path) {
  const raw = createReadStream(path);
  const stream = (path.endsWith(".gz") ? raw.pipe(createGunzip()) : raw).setEncoding("utf8");
  let carry = "";
  for await (const chunk of stream) {
    const lines = (carry + chunk).split("\n");
    carry = lines.pop() ?? "";
    for (const line of lines) yield line;
  }
  if (carry) yield carry;
}

async function scanLog(file, hostFilter) {
  const paths = logCandidates(file);
  if (!paths.length) return { present: false, path: `${LOG_DIR}/${file}`, days: {}, bots: {}, total: 0 };

  const days = {};
  const bots = {};
  let total = 0;

  for (const path of paths) {
    for await (const line of linesOf(path)) {
      if (!line) continue;
      if (hostFilter && !hostFilter.test(line)) continue;
      const rec = parseLine(line);
      if (!rec) continue;
      const day = dayOf(rec.t);
      if (!day) continue;
      total++;
      const d = (days[day] ||= { requests: 0, s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0, bytes: 0 });
      d.requests++;
      if (rec.status < 300) d.s2xx++;
      else if (rec.status < 400) d.s3xx++;
      else if (rec.status < 500) d.s4xx++;
      else d.s5xx++;
      const bot = classifyBot(rec.ua);
      const b = (bots[day] ||= {});
      if (bot) b[bot.name] = (b[bot.name] || 0) + 1;
      else b._human = (b._human || 0) + 1;
    }
  }
  return { present: true, path: `${LOG_DIR}/${file}`, days, bots, total };
}

/** Merge several logs of one site by day. */
function mergeScans(scans) {
  const days = {};
  const bots = {};
  for (const s of scans) {
    for (const [day, v] of Object.entries(s.days)) {
      const d = (days[day] ||= { requests: 0, s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0, bytes: 0 });
      for (const k of Object.keys(d)) d[k] += v[k] || 0;
    }
    for (const [day, v] of Object.entries(s.bots)) {
      const b = (bots[day] ||= {});
      for (const [name, n] of Object.entries(v)) b[name] = (b[name] || 0) + n;
    }
  }
  return { days, bots };
}

/** Build id / mtime of the deployed tree. A stale build is the most common "why is my change not live". */
function buildInfo(site) {
  const { kind, dir } = site.build;
  if (!existsSync(dir)) return { ok: false, detail: "missing", dir };
  try {
    const st = statSync(dir);
    if (kind === "next") {
      const idPath = `${dir}/.next/BUILD_ID`;
      if (!existsSync(idPath)) return { ok: false, detail: "no BUILD_ID", dir };
      return {
        ok: true,
        kind,
        id: readFileSync(idPath, "utf8").trim(),
        builtAt: st.mtime.toISOString(),
        dir,
      };
    }
    return { ok: true, kind, builtAt: st.mtime.toISOString(), dir };
  } catch (e) {
    return { ok: false, detail: e.message, dir };
  }
}

/**
 * Where the per-site "first seen" maps live, so "published today" means new content rather
 * than rewritten content.
 *
 * mtime is not a publication signal for a rebuilt site: cleanyourtv and jevcode regenerate
 * every page on deploy, so a rebuild showed up as 12,913 and 6,082 "new" pages on a day when
 * nothing was written. Keeping the set of paths seen before lets a newly appearing path be
 * counted once. Paths are relative (`%P`), which survives jevcode rotating its release dir.
 */
const stateDir = () => process.env.FLEET_STATE_DIR || "/var/lib/fleet";
const stateFile = () => `${stateDir()}/seen.json`;
/** How long a path is remembered after it disappears, so a rebuild is not counted as new. */
const SEEN_TTL_DAYS = 120;
/** How many days of per-day publication counts to keep. */
const PUB_KEEP_DAYS = 14;

function loadSeen() {
  try {
    return JSON.parse(readFileSync(stateFile(), "utf8"));
  } catch {
    return {};
  }
}

const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * Record this scan's paths and report what is new.
 *
 * Two different numbers, and mixing them up was the bug:
 *
 * - `fresh` is per scan. It answers "did anything appear since the last check", which is what
 *   an alert needs. It resets to 0 on the next tick even if the day is not over.
 * - `today` is cumulative for the UTC day, accumulated in `pubByDay`. The board shows this,
 *   because a 5-minute scan is not a unit of publication and 20 pages spread over four scans
 *   must read as 20, not as 5.
 *
 * `pubByDay` is also the honest per-day history: it counts first-seen paths, not mtimes, so a
 * rebuild adds nothing.
 *
 * A first run has no history, so it reports `baseline: true` for that site and the board says
 * so instead of claiming every existing page was published today.
 */
function saveSeen(siteId, paths, now = Date.now()) {
  const all = loadSeen();
  const prev = all[siteId] && typeof all[siteId] === "object" ? all[siteId] : null;
  const next = { ...(prev || {}) };
  const cutoff = now - SEEN_TTL_DAYS * 86400000;
  for (const p of paths) {
    // Keep the first-seen time: a rebuild must not make an old path look new.
    if (!next[p]) next[p] = now;
  }
  for (const [p, at] of Object.entries(next)) if (at < cutoff) delete next[p];
  all[siteId] = next;

  const fresh = prev ? paths.filter((p) => !prev[p]).length : 0;
  const result = { fresh, baseline: !prev };

  const stats = all._pub && all._pub[siteId] ? all._pub[siteId] : {};
  const day = utcDay(now);
  const pubByDay = { ...(stats.byDay || {}) };
  // The baseline run must not record 12,913 as if they were published today.
  if (!result.baseline && fresh > 0) pubByDay[day] = (pubByDay[day] || 0) + fresh;
  const keepFrom = utcDay(now - PUB_KEEP_DAYS * 86400000);
  for (const d of Object.keys(pubByDay)) if (d < keepFrom) delete pubByDay[d];
  all._pub = { ...(all._pub || {}), [siteId]: { byDay: pubByDay, updatedAt: now } };
  result.today = pubByDay[day] || 0;
  result.pubByDay = pubByDay;

  try {
    mkdirSync(stateDir(), { recursive: true });
    // Write-then-rename so a crash mid-write cannot leave unparseable JSON that resets history.
    const file = stateFile();
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(all), { mode: 0o600 });
    renameSync(tmp, file);
  } catch (e) {
    result.detail = `state not saved: ${e.message}`;
  }
  return result;
}

/**
 * Publication signal per site. Two sites publish by writing files (guides, static pages) and
 * the Next.js ones by rebuilding, so the timestamp of the newest artefact is the common
 * denominator: "last published".
 */
async function contentInfo(site) {
  const c = site.content;
  if (!c) return null;
  if (!existsSync(c.dir)) return { count: 0, lastAt: null, detail: "missing" };
  try {
    // -L: jevcode's "current" is a symlink into releases/, and find without it sees a link,
    // not the tree, so the site reported 0 files despite serving thousands of pages.
    const { stdout } = await execFileAsync("find", ["-L", c.dir, "-type", "f", "-newermt", "-30 days", "-printf", "%T@ %P\n"], {
      maxBuffer: 32 * 1024 * 1024,
    });
    const files = stdout
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        const [ts, ...rest] = l.split(" ");
        return { ts: Number(ts), path: rest.join(" ") };
      })
      .filter((f) => c.pattern.test(f.path));
    const byDay = {};
    for (const f of files) {
      const day = new Date(f.ts * 1000).toISOString().slice(0, 10);
      byDay[day] = (byDay[day] || 0) + 1;
    }
    const newest = files.reduce((a, f) => (a && a.ts > f.ts ? a : f), null);
    const tracked = saveSeen(site.id, files.map((f) => f.path));
    return {
      count: files.length,
      /** File mtimes per day: when artefacts were written, rebuilds included. */
      byDay,
      /** First-seen paths per day: actual publication. This is what the board shows. */
      pubByDay: tracked.pubByDay,
      lastAt: newest ? new Date(newest.ts * 1000).toISOString() : null,
      /** Paths that did not exist at the previous scan. Drives the alert; resets each tick. */
      fresh: tracked.fresh,
      /** Cumulative first-seen count for the current UTC day. */
      today: tracked.today,
      /** True on the first scan ever, when there is nothing to compare against. */
      baseline: tracked.baseline,
      ...(tracked.detail ? { detail: tracked.detail } : {}),
    };
  } catch (e) {
    return { count: 0, lastAt: null, detail: e.message };
  }
}

/**
 * Thresholds for "message me about this". Kept in one table so the rule that fires is
 * readable from the alert itself.
 *
 * Deliberately not alerting on low traffic: a quiet site is not a broken site, and an alert
 * that fires on a slow Tuesday trains you to ignore the channel.
 */
const RULES = [
  {
    id: "down",
    level: "critical",
    test: ({ today, yesterday }) => {
      // Silent today while it was serving yesterday: something is wrong between nginx and us.
      return yesterday.requests > 50 && today.requests === 0;
    },
    message: (s, ctx) => `${s.host}: 今天 0 请求（昨天 ${ctx.yesterday.requests}）`,
  },
  {
    id: "5xx",
    level: "critical",
    test: ({ today }) => today.requests >= 20 && today.s5xx / today.requests > 0.05,
    message: (s, ctx) =>
      `${s.host}: 5xx ${ctx.today.s5xx}/${ctx.today.requests} (${((ctx.today.s5xx / ctx.today.requests) * 100).toFixed(1)}%)`,
  },
  {
    id: "no-crawl",
    level: "warn",
    // "Today" is a partial day — at 02:00 UTC no crawler has necessarily visited yet, and a
    // rule that fires then would page someone every morning. It only fires once a full day has
    // passed: today's silent AND yesterday also had none, which is a real crawl drop.
    test: ({ todayBots, yesterdayBots, yesterday }) =>
      yesterday.requests > 100 && !todayBots.search && !yesterdayBots.search,
    message: (s) => `${s.host}: 连续两天没有任何搜索引擎抓取`,
  },
  {
    id: "stale-build",
    level: "warn",
    test: ({ build }) =>
      build && build.ok && build.builtAt && Date.now() - Date.parse(build.builtAt) > 1000 * 60 * 60 * 24 * 30,
    message: (s, ctx) => `${s.host}: 部署已 ${Math.floor((Date.now() - Date.parse(ctx.build.builtAt)) / 86400000)} 天未更新`,
  },
];

function evaluate(site, data) {
  const days = Object.keys(data.days).sort();
  const todayDay = days[days.length - 1];
  const prevDay = days[days.length - 2];
  const today = data.days[todayDay] || { requests: 0, s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 };
  const yesterday = data.days[prevDay] || { requests: 0, s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 };
  const todayBots = data.bots[todayDay] || {};
  const yesterdayBots = data.bots[prevDay] || {};
  let search = 0;
  for (const bot of BOTS) if (bot.kind === "search") search += todayBots[bot.name] || 0;
  let searchYesterday = 0;
  for (const bot of BOTS) if (bot.kind === "search") searchYesterday += yesterdayBots[bot.name] || 0;
  const ctx = {
    today,
    yesterday,
    todayBots: { ...todayBots, search },
    yesterdayBots: { ...yesterdayBots, search: searchYesterday },
    build: data.build,
  };
  return RULES.filter((r) => {
    try {
      return r.test(ctx);
    } catch {
      return false;
    }
  }).map((r) => ({ id: r.id, level: r.level, message: r.message(site, ctx) }));
}

async function collect() {
  const out = [];
  for (const site of SITES) {
    const scans = [];
    for (const l of site.logs) scans.push(await scanLog(l.file, l.hostFilter));
    const { days, bots } = mergeScans(scans);
    const build = buildInfo(site);
    const content = await contentInfo(site);
    const data = { days, bots, build };
    out.push({
      id: site.id,
      name: site.name,
      host: site.host,
      logsPresent: scans.every((s) => s.present),
      missingLogs: scans.filter((s) => !s.present).map((s) => s.path),
      total: scans.reduce((n, s) => n + s.total, 0),
      days,
      bots,
      build,
      content,
      alerts: evaluate(site, data),
    });
  }
  return { generatedAt: new Date().toISOString(), days: DAYS, sites: out };
}

/**
 * How often the server rescans the logs on its own.
 *
 * The first version only scanned inside the `/data.json` handler, so a board nobody had open
 * performed no checks and sent no alerts — exactly when something is broken and nobody is
 * looking. The scan is now driven by a timer, and the page reads the last result.
 */
const TICK_MS = Number(process.env.FLEET_INTERVAL_MS || 5 * 60 * 1000);

/**
 * Quiet period per alert before it may be pushed again.
 *
 * Without it every tick would resend the same "5xx rate high" until someone fixed it, and a
 * channel that repeats itself gets muted. Six hours is long enough to be ignored as noise and
 * short enough that an unresolved critical still resurfaces the same working day.
 */
const ALERT_COOLDOWN_MS = Number(process.env.FLEET_ALERT_COOLDOWN_MS || 6 * 60 * 60 * 1000);

/**
 * Decide which alerts go out now.
 *
 * `state` maps `siteId:ruleId` to the time it was last pushed. An alert that stops firing is
 * dropped from the map, so a recurrence is pushed immediately instead of waiting out the
 * cooldown of an issue that had already been fixed.
 *
 * Pure on purpose: the suppression rules are the part most likely to be wrong, and they are
 * tested without a webhook or a server.
 */
export function selectAlertsToPush(report, state, now = Date.now()) {
  const firing = [];
  const active = new Set();
  for (const site of report.sites) {
    for (const alert of site.alerts) {
      const key = `${site.id}:${alert.id}`;
      active.add(key);
      const last = state.get(key);
      if (last !== undefined && now - last < ALERT_COOLDOWN_MS) continue;
      firing.push({ key, siteId: site.id, host: site.host, ...alert });
    }
  }
  for (const key of [...state.keys()]) if (!active.has(key)) state.delete(key);
  return firing;
}

/** Send one message for the alerts that are due. Returns what was actually delivered. */
export async function pushAlerts(firing) {
  const hook = process.env.FLEET_WEBHOOK || process.env.NOTIFY_WEBHOOK || process.env.FEISHU_WEBHOOK_URL;
  if (!firing.length) return { sent: false, reason: "nothing firing" };
  if (!hook) return { sent: false, reason: "no webhook configured" };
  const text = [
    `多站看板告警 · https://${PUBLIC_HOST}/_fleet/`,
    ...firing.map((f) => `${f.level === "critical" ? "🔴" : "🟡"} ${f.message}`),
  ].join("\n");
  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ msg_type: "text", content: { text } }),
    });
    return { sent: res.ok, status: res.status };
  } catch (e) {
    return { sent: false, reason: e.message };
  }
}

const HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>站点看板</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin:0; font:14px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
         background:#0b0d12; color:#e6e8ee; }
  header { padding:20px 24px; border-bottom:1px solid #1e2230; display:flex; gap:16px;
           align-items:baseline; flex-wrap:wrap; }
  h1 { font-size:16px; margin:0; font-weight:600; letter-spacing:.01em; }
  .muted { color:#8b93a7; font-size:12.5px; }
  main { padding:24px; display:grid; gap:16px;
         grid-template-columns:repeat(auto-fill,minmax(360px,1fr)); }
  .card { background:#12151d; border:1px solid #1e2230; border-radius:10px; padding:16px; }
  .card h2 { margin:0 0 2px; font-size:14px; font-weight:600; }
  .card .host a { color:#6ea8fe; text-decoration:none; font-size:12.5px; }
  .row { display:flex; justify-content:space-between; gap:12px; padding:3px 0; font-size:12.5px; }
  .row .k { color:#8b93a7; }
  .num { font-variant-numeric:tabular-nums; }
  .bars { display:flex; align-items:flex-end; gap:2px; height:44px; margin-top:12px; }
  .bar { flex:1; background:#2a3550; border-radius:2px 2px 0 0; min-height:1px; position:relative; }
  .bar.bot { background:#3d5a80; }
  .bar.pub { background:#4a7c59; }
  .bar:hover { background:#6ea8fe; }
  .badge { display:inline-block; padding:1px 7px; border-radius:999px; font-size:11px; margin-left:6px; }
  .ok { background:#123524; color:#5ddc9a; }
  .warn { background:#3a2f12; color:#e8c35a; }
  .crit { background:#3a1618; color:#ff7b7b; }
  .alerts { margin-top:10px; padding-top:10px; border-top:1px solid #1e2230; }
  .alert { font-size:12px; padding:3px 0; }
  .alert.critical { color:#ff7b7b; }
  .alert.warn { color:#e8c35a; }
  .legend { display:flex; gap:14px; align-items:center; }
  .swatch { width:9px; height:9px; border-radius:2px; display:inline-block; margin-right:5px; }
</style>
</head>
<body>
<header>
  <h1>站点看板</h1>
  <span class="muted" id="gen">载入中…</span>
  <div class="legend muted">
    <span><span class="swatch" style="background:#2a3550"></span>请求</span>
    <span><span class="swatch" style="background:#3d5a80"></span>爬虫</span>
    <span><span class="swatch" style="background:#4a7c59"></span>发布</span>
  </div>
</header>
<main id="root"></main>
<script>
const fmt = (n) => n >= 1000 ? (n/1000).toFixed(1)+'k' : String(n);
const pct = (a,b) => b ? ((a/b)*100).toFixed(1)+'%' : '—';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function card(s) {
  const days = Object.keys(s.days).sort().slice(-14);
  const maxReq = Math.max(1, ...days.map(d => s.days[d].requests));
  const bars = days.map(d => {
    const v = s.days[d];
    const bots = s.bots[d] || {};
    const botN = Object.entries(bots).filter(([k]) => k !== '_human').reduce((n,[,x]) => n+x, 0);
    const pctBot = v.requests ? (botN / v.requests) : 0;
    const h = Math.max(1, Math.round((v.requests / maxReq) * 44));
    return '<div class="bar' + (pctBot > 0.3 ? ' bot' : '') + '" style="height:' + h + 'px" title="' + esc(d) + ' 请求 ' + v.requests + ' · 爬虫 ' + botN + '"></div>';
  }).join('');

  const today = days[days.length - 1];
  const t = today ? s.days[today] : {requests:0,s2xx:0,s3xx:0,s4xx:0,s5xx:0};
  const tb = (today && s.bots[today]) || {};
  const botEntries = Object.entries(tb).filter(([k]) => k !== '_human').sort((a,b)=>b[1]-a[1]);
  const botN = botEntries.reduce((n,[,x]) => n+x, 0);

  const build = s.build && s.build.ok
    ? (s.build.id ? esc(s.build.id.slice(0,10)) : esc(new Date(s.build.builtAt).toISOString().slice(0,10)))
    : '<span class="crit badge">缺失</span>';

  // Publication per day. byDay was already computed for the 30-day total but never shown,
  // so "日发布情况" was invisible on the board. Rendered as a 7-day sparkline plus today's
  // count, because a total alone cannot tell a steady cadence from one bulk write.
  let content = '';
  if (s.content) {
    // "Today" is the cumulative first-seen count for the UTC day, not the last scan's delta and
    // not mtime. A rebuild rewrites every file, so mtime claimed 12,913 new pages on a day when
    // nothing was authored; a single 5-minute delta would under-report a day's work.
    const today = s.content.baseline
      ? '<span class="muted">建立基线中</span>'
      : String(s.content.today);
    const pub = s.content.pubByDay || {};
    const pubDays = Object.keys(pub).sort().slice(-7);
    const maxPub = Math.max(1, ...pubDays.map(d => pub[d]));
    const pubBars = pubDays.map(d =>
      '<div class="bar pub" style="height:' + Math.max(1, Math.round((pub[d] / maxPub) * 30)) + 'px" title="' + esc(d) + ' 新增 ' + pub[d] + '"></div>'
    ).join('');
    content =
      '<div class="row"><span class="k">近 30 天文件</span><span class="num">' + fmt(s.content.count) + '</span></div>' +
      '<div class="row"><span class="k">今日新增</span><span class="num">' + today + '</span></div>' +
      '<div class="row"><span class="k">日发布（7 天）</span><span class="num">' + (pubDays.length ? pubDays.map(d => pub[d]).join(' / ') : '—') + '</span></div>' +
      '<div class="bars" style="height:32px">' + (pubBars || '') + '</div>' +
      '<div class="row"><span class="k">最后落盘</span><span class="num">' + (s.content.lastAt ? esc(s.content.lastAt.slice(0,16).replace('T',' ')) : '—') + '</span></div>';
  }

  const alerts = s.alerts.length
    ? '<div class="alerts">' + s.alerts.map(a => '<div class="alert ' + a.level + '">' + esc(a.message) + '</div>').join('') + '</div>'
    : '<div class="alerts"><div class="alert ok">正常</div></div>';

  return '<section class="card">' +
    '<h2>' + esc(s.name) + (s.logsPresent ? '' : '<span class="badge warn">日志缺失</span>') + '</h2>' +
    '<div class="host"><a href="https://' + esc(s.host) + '" target="_blank" rel="noopener">' + esc(s.host) + '</a></div>' +
    '<div class="bars">' + bars + '</div>' +
    '<div class="row" style="margin-top:10px"><span class="k">今日请求</span><span class="num">' + fmt(t.requests) + '</span></div>' +
    '<div class="row"><span class="k">2xx / 3xx / 4xx / 5xx</span><span class="num">' + t.s2xx + ' / ' + t.s3xx + ' / ' + t.s4xx + ' / ' + t.s5xx + '</span></div>' +
    '<div class="row"><span class="k">今日爬虫</span><span class="num">' + botN + '（' + pct(botN, t.requests) + '）</span></div>' +
    '<div class="row"><span class="k">主要爬虫</span><span class="num">' + (botEntries.slice(0,3).map(([k,v]) => esc(k)+' '+v).join(' · ') || '—') + '</span></div>' +
    '<div class="row"><span class="k">构建</span><span class="num">' + build + '</span></div>' +
    content + alerts +
  '</section>';
}

async function load() {
  const res = await fetch('data.json', { cache: 'no-store' });
  const report = await res.json();
  document.getElementById('gen').textContent = '更新于 ' + report.generatedAt.replace('T',' ').slice(0,19) + ' UTC · 服务端定时巡检';
  document.getElementById('root').innerHTML = report.sites.map(card).join('');
}
load();
setInterval(load, 300000);
</script>
</body>
</html>`;

/** Last successful report, served to the page. Null until the first scan finishes. */
let latest = null;
/** Alert key -> last time it was pushed, so a standing problem is not resent every tick. */
const alertState = new Map();
/** Set while a scan runs, so a page load during a scan does not start a second one. */
let scanning = null;

/** One scan: read every site, then push whatever alerts are due. */
async function refresh() {
  const report = await collect();
  const firing = selectAlertsToPush(report, alertState);
  const pushed = await pushAlerts(firing);
  if (pushed.sent) {
    const at = Date.now();
    for (const f of firing) alertState.set(f.key, at);
  }
  report.pushed = Boolean(pushed.sent);
  report.lastPush = pushed;
  latest = report;
  return report;
}

/**
 * Scan, sharing one in-flight run between overlapping callers.
 *
 * A failure is returned to the caller but does not replace `latest`: a transient read error
 * should leave the last good numbers on screen rather than blank the board.
 */
function refreshOnce() {
  if (!scanning) scanning = refresh().finally(() => { scanning = null; });
  return scanning;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("ok\n");
    return;
  }

  if (url.pathname === "/data.json") {
    try {
      // Serve the timer's result. A scan only happens here before the first tick lands, so
      // opening the page cannot stampede the log readers or re-push alerts.
      const report = latest || (await refreshOnce());
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify(report));
    } catch (e) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (url.pathname === "/" || url.pathname === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(HTML);
    return;
  }

  res.writeHead(404, { "content-type": "text/plain" });
  res.end("not found\n");
});

/**
 * Start listening. Called by start.mjs, never at import time.
 *
 * There is deliberately no "am I the main module?" check here. Every version of that check
 * guessed at how the process was launched, and the guess was wrong under pm2: the process
 * stayed alive, pm2 said `online`, and nothing listened on the port. An explicit entry point
 * removes the guess entirely.
 */
/** Internals exposed for tests only; nothing in the server calls this. */
export const __test = { saveSeen };

export function start() {
  server.listen(PORT, HOST, () => {
    console.log(`fleet dashboard on http://${HOST}:${PORT}, scanning every ${TICK_MS / 1000}s`);
    // Scan before the first request so the board is never served empty, and keep scanning so
    // alerts fire whether or not anyone has the page open.
    refreshOnce().catch((e) => console.error("initial scan failed:", e.message));
    setInterval(() => {
      refreshOnce().catch((e) => console.error("scan failed:", e.message));
    }, TICK_MS).unref();
  });
}
