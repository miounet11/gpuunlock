// Guards for the two things that broke the fleet dashboard during development, both of which a
// syntax check passes and only a run reveals:
//
//   1. Importing server.mjs used to call .listen(), so every test and every one-off report hung
//      until the caller timed out.
//   2. ecosystem.config.cjs exported PORT/HOSTNAME while server.mjs read FLEET_PORT/FLEET_BIND,
//      so pm2 started the process on a port nothing could configure.
//
// Plus the log parsing, which is where a wrong regex silently reports zero instead of failing.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { parseLine, classifyBot, selectAlertsToPush } from "../../deploy/fleet/server.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("importing the module does not bind a port, and start() is what listens", async () => {
  // The import at the top of this file already proved the first half: a listening import would
  // hang this test file. Assert the shape so the behaviour cannot regress silently.
  const server = read("../../deploy/fleet/server.mjs");
  assert.match(server, /export function start\(\)/, "start() must be exported, not run at import");
  assert.doesNotMatch(server, /^server\.listen\(/m, "server.mjs must not listen at module scope");
  assert.match(
    read("../../deploy/fleet/start.mjs"),
    /import \{ start \} from "\.\/server\.mjs";\s*start\(\);/,
    "start.mjs is the only place that may listen",
  );
});

test("pm2 runs start.mjs, which is the file that actually listens", () => {
  // The outage this pins: pm2 launched server.mjs, the entry-point guess failed, the process
  // sat online with no listening socket and pm2 reported success. A separate entry point has no
  // guess to get wrong.
  const conf = read("../../deploy/fleet/ecosystem.config.cjs");
  assert.match(conf, /script:\s*"start\.mjs"/);
  assert.ok(
    read("../../deploy/fleet/install.sh").includes('"$DIR/start.mjs"'),
    "install.sh must ship start.mjs, or pm2 starts a file that is not there",
  );
});

test("start.mjs actually listens when launched by relative name", async () => {
  // Same shape as pm2: cwd is the directory, argv[1] is a bare filename.
  const port = 18000 + Math.floor(Math.random() * 500);
  const child = spawn(process.execPath, ["start.mjs"], {
    cwd: new URL("../../deploy/fleet/", import.meta.url).pathname,
    env: { ...process.env, FLEET_PORT: String(port), FLEET_BIND: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("did not start listening within 10s")), 10_000);
      child.stdout.on("data", (b) => {
        if (b.toString().includes("fleet dashboard on")) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.on("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`exited with ${code} instead of listening`));
      });
    });
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
  } finally {
    child.kill("SIGTERM");
  }
});

test("pm2 env names match what the server reads", () => {
  const conf = read("../../deploy/fleet/ecosystem.config.cjs");
  const server = read("../../deploy/fleet/server.mjs");
  for (const name of ["FLEET_PORT", "FLEET_BIND"]) {
    assert.ok(conf.includes(`${name}:`), `ecosystem.config.cjs must set ${name}`);
    assert.ok(server.includes(`process.env.${name}`), `server.mjs must read ${name}`);
  }
  assert.ok(
    !/^\s*PORT:/m.test(conf),
    "ecosystem.config.cjs must not export PORT — server.mjs never reads it",
  );
});

test("the board binds loopback, never a public interface", () => {
  const conf = read("../../deploy/fleet/ecosystem.config.cjs");
  assert.match(conf, /FLEET_BIND:\s*"127\.0\.0\.1"/);
});

test("parses the JSON log format the three Next sites emit", () => {
  const e = parseLine(
    '{"t":"2026-10-27T07:17:14+00:00","ip":"1.2.3.4","method":"GET","uri":"/en","status":200,' +
      '"bytes":10,"referer":"","ua":"Mozilla/5.0 (compatible; Googlebot/2.1)"}',
  );
  assert.equal(e.status, 200);
  assert.equal(e.uri, "/en");
  assert.equal(e.t, "2026-10-27T07:17:14+00:00");
});

test("parses combined, which cleanyourtv and androidadcleaner still write", () => {
  const e = parseLine(
    '172.70.206.107 - - [27/Oct/2026:07:17:21 +0000] "GET / HTTP/2.0" 200 12442 "-" "curl/8.7.1"',
  );
  assert.equal(e.status, 200);
  assert.equal(e.uri, "/");
  // The combined format has no ISO timestamp; the parser has to convert it or the daily
  // buckets all land in the wrong day.
  assert.ok(e.t.startsWith("2026-10-27T07:17:21"), `converted timestamp was ${e.t}`);
});

test("parses the timing format, ignoring the rt= suffix", () => {
  const e = parseLine(
    '104.22.100.24 - - [27/Oct/2026:07:20:13 +0000] "GET /de/x/ HTTP/2.0" 200 8854 "-" ' +
      '"Mozilla/5.0 (compatible; AhrefsBot/7.0)" rt=0.000 urt=0.001',
  );
  assert.equal(e.status, 200);
  assert.equal(e.uri, "/de/x/");
});

test("the board is mounted under an existing vhost, not a hostname with no DNS", () => {
  // ops.gpuunlock.com has no A record and no certificate, so a standalone vhost could never
  // serve. The board lives at /_fleet/ inside gpuunlock.com, which has both.
  const snippet = read("../../deploy/fleet/nginx-snippet.conf");
  assert.match(snippet, /location \/_fleet\//);
  assert.match(snippet, /auth_basic/);
  assert.match(snippet, /proxy_pass http:\/\/127\.0\.0\.1:8099\//);
  assert.match(snippet, /access_log off/, "the board's own hits must not inflate site numbers");
  assert.match(snippet, /X-Robots-Tag/);
  assert.doesNotMatch(snippet, /__FLEET_HOST__/, "a hostname placeholder would need a cert");

  // The site vhost must include it, or installing the snippet changes nothing.
  assert.match(
    read("../deploy/nginx/gpuunlock.conf"),
    /include \/etc\/nginx\/snippets\/gpuunlock-fleet\.conf;/,
  );
});

test("the site deploy always writes the fleet snippet, so a host without the app still deploys", () => {
  // The vhost includes this file unconditionally and nginx has no optional include. An
  // "anything is missing" branch that skips the install makes `nginx -t` fail on a clean
  // host, which rolls back the entire site deploy for an optional dashboard.
  const sh = read("../deploy/nginx-install.sh");
  assert.match(sh, /if \[ -d \/opt\/fleet \] && \[ -f "\$FLEET_SRC" \]; then/, "presence decides the content");
  assert.match(sh, /else[\s\S]*?return 404;[\s\S]*?fi/, "absence must install a stub, not skip");
  assert.match(sh, /FLEET_SNIPPET"$/m, "the stub must land at the same path the vhost includes");

  // The script runs from site/deploy/, so the repo-root fleet dir is ../../deploy/fleet.
  // ../../fleet/../fleet would be right if the source sat under site/, and it does not.
  assert.match(sh, /FLEET_SRC="\$HERE\/\.\.\/\.\.\/deploy\/fleet\/nginx-snippet\.conf"/);
  assert.ok(
    existsSync(new URL("../../deploy/fleet/nginx-snippet.conf", import.meta.url)),
    "the path the script installs from must exist in the repo",
  );

  // The config the vhost includes must parse without the app being present.
  assert.doesNotMatch(read("../../deploy/fleet/nginx-snippet.conf"), /__\w+__/);
});

test("the documented env file names the variables the server actually reads", () => {
  // ALERT_WEBHOOK was documented but never read, so following the example produced a board
  // that silently sent nothing.
  const example = read("../../deploy/fleet/fleet-env.example");
  // Optional knobs are shown commented out so a copy-paste uses the defaults; required ones
  // are live. Both count as documented.
  for (const name of ["FLEET_WEBHOOK", "FLEET_HOST", "FLEET_INTERVAL_MS", "FLEET_ALERT_COOLDOWN_MS"]) {
    assert.match(example, new RegExp(`^#? ?${name}=`, "m"), `${name} must be in the example`);
  }
  const server = read("../../deploy/fleet/server.mjs");
  assert.match(server, /process\.env\.FLEET_WEBHOOK/);
  assert.match(server, /process\.env\.FLEET_INTERVAL_MS/);
});

test("the htpasswd file is made world-readable for the nginx worker", () => {
  // 640 root:root made every authenticated request 500 (nginx worker is www-data) while
  // `nginx -t` stayed green. The installer has to set the mode, not just create the file.
  assert.match(
    read("../../deploy/fleet/install.sh"),
    /chmod 644 \/etc\/nginx\/fleet\.htpasswd/,
    "without this, /_fleet/ answers 500 after a reinstall",
  );
});

test("the no-crawl alert waits for a full day before firing", () => {
  // A rule that fires at 02:00 UTC, before any crawler has visited, would page every morning
  // and train the channel to be ignored. It must require yesterday to have been silent too.
  const server = read("../../deploy/fleet/server.mjs");
  const rule = server.slice(server.indexOf('id: "no-crawl"'), server.indexOf('id: "stale-build"'));
  assert.match(rule, /!todayBots\.search && !yesterdayBots\.search/);
});

test("scanning is driven by a timer, not by someone opening the page", () => {
  // The first version only scanned inside the /data.json handler. With nobody on the page that
  // meant no checks and no alerts — precisely when a broken site needs to be noticed.
  const server = read("../../deploy/fleet/server.mjs");
  assert.match(server, /setInterval\(/, "no timer means no checks while the board is closed");
  assert.match(server, /refreshOnce\(\)\.catch/, "the interval must not reject unhandled");
  // Serving the cached report keeps a page refresh from re-reading every log and re-pushing.
  assert.match(server, /const report = latest \|\| \(await refreshOnce\(\)\);/);
});

test("a standing alert is pushed once per cooldown, then again if it clears and returns", () => {
  const HOUR = 3600_000;
  const report = { sites: [{ id: "a", host: "a.com", alerts: [{ id: "5xx", level: "critical", message: "x" }] }] };
  const cleared = { sites: [{ id: "a", host: "a.com", alerts: [] }] };
  const state = new Map();

  // Mirrors refresh(): timestamps are recorded by the caller only after a successful send,
  // so a webhook that failed does not silently suppress the next attempt.
  const at = (r, now) => {
    const firing = selectAlertsToPush(r, state, now);
    for (const f of firing) state.set(f.key, now);
    return firing.length;
  };

  assert.equal(at(report, 0), 1, "first sighting goes out");
  assert.equal(at(report, HOUR), 0, "still firing, inside the cooldown");
  assert.equal(at(report, 7 * HOUR), 1, "past the cooldown: one reminder, not a stream");
  // Cleared, then back: fires at once instead of serving out the old cooldown.
  at(cleared, 8 * HOUR);
  assert.equal(at(report, 8 * HOUR + 1), 1);
});

test("pushing nothing, or pushing without a webhook, reports why instead of throwing", async () => {
  const { pushAlerts } = await import("../../deploy/fleet/server.mjs");
  assert.deepEqual(await pushAlerts([]), { sent: false, reason: "nothing firing" });

  // A board with no hook configured is still a working board; it must not crash the scan.
  const saved = process.env.FLEET_WEBHOOK;
  const savedNotify = process.env.NOTIFY_WEBHOOK;
  const savedFeishu = process.env.FEISHU_WEBHOOK_URL;
  delete process.env.FLEET_WEBHOOK;
  delete process.env.NOTIFY_WEBHOOK;
  delete process.env.FEISHU_WEBHOOK_URL;
  try {
    const out = await pushAlerts([{ level: "critical", message: "x" }]);
    assert.equal(out.sent, false);
    assert.match(out.reason, /no webhook configured/);
  } finally {
    if (saved !== undefined) process.env.FLEET_WEBHOOK = saved;
    if (savedNotify !== undefined) process.env.NOTIFY_WEBHOOK = savedNotify;
    if (savedFeishu !== undefined) process.env.FEISHU_WEBHOOK_URL = savedFeishu;
  }
});

test("publication counts follow symlinked release dirs and are shown per day", () => {
  const server = read("../../deploy/fleet/server.mjs");
  // jevcode serves from /var/www/jevcode/current, a symlink into releases/. Without -L the
  // scan reported 0 files for a site serving thousands of pages.
  assert.match(server, /"find", \["-L", c\.dir/, "find must follow the release symlink");
  assert.match(server, /content: \{ kind: "glob", dir: "\/var\/www\/jevcode\/current"/, "jevcode needs a content source to report publication");
  // The per-day breakdown was computed but never rendered, so 日发布情况 was blank.
  assert.match(server, /今日新增/, "the day's publication count must be on the card");
  assert.match(server, /pubDays\.map\(d => pub\[d\]\)\.join/, "the 7-day cadence must be visible");
  // mtime counts rebuilds; first-seen paths count authored pages. The card must use the latter,
  // accumulated per day rather than the last 5-minute delta.
  assert.match(server, /s\.content\.today/, "the card must show the day's cumulative count");
  assert.match(server, /s\.content\.baseline/, "a first scan must be labelled, not counted as new");
});

test("a rebuild is not publication: only paths never seen before count as new", async () => {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "fleet-state-"));
  // Point the module at a scratch state dir so the test never reads or writes host history.
  const savedDir = process.env.FLEET_STATE_DIR;
  process.env.FLEET_STATE_DIR = dir;
  const { saveSeen } = (await import("../../deploy/fleet/server.mjs")).__test;
  assert.ok(typeof saveSeen === "function", "saveSeen must be reachable for testing");

  const pages = ["en/a.html", "en/b.html", "zh/c.html"];
  // All three scans land on the same UTC day, an hour apart: the board counts per day, not
  // per scan, so 1 + 2 new pages must read as 3 for the day rather than as 2.
  const t0 = Date.UTC(2026, 9, 27, 1, 0, 0);
  const HOUR = 3600_000;

  // First ever scan: no history, so it must say "baseline" rather than "3 new".
  const first = saveSeen("s", pages, t0);
  assert.equal(first.baseline, true);
  assert.equal(first.fresh, 0, "a first scan cannot know what is new");
  assert.equal(first.today, 0, "a baseline must not be recorded as today's publication");

  // Whole-site rebuild with identical paths: nothing is new.
  const rebuilt = saveSeen("s", pages, t0 + HOUR);
  assert.equal(rebuilt.baseline, false);
  assert.equal(rebuilt.fresh, 0, "rewriting every file is not publishing");
  assert.equal(rebuilt.today, 0);

  // One genuinely new page.
  const one = saveSeen("s", [...pages, "en/d.html"], t0 + 2 * HOUR);
  assert.equal(one.fresh, 1);
  assert.equal(one.today, 1, "the day's count starts at 1");

  // Two more pages in a later scan: the day accumulates instead of resetting.
  const two = saveSeen("s", [...pages, "en/d.html", "en/e.html", "en/f.html"], t0 + 3 * HOUR);
  assert.equal(two.fresh, 2);
  assert.equal(two.today, 3, "20 pages over four scans must read as 20, not as 5");

  // A rebuild on the next day resets the daily counter but keeps history for the chart.
  const nextDay = saveSeen("s", [...pages, "en/d.html", "en/e.html", "en/f.html"], t0 + 24 * HOUR);
  assert.equal(nextDay.today, 0);
  assert.equal(nextDay.pubByDay["2026-10-27"], 3, "yesterday's count stays on the chart");

  if (savedDir === undefined) delete process.env.FLEET_STATE_DIR;
  else process.env.FLEET_STATE_DIR = savedDir;
});

test("rotated logs are read, so yesterday is not always zero", () => {
  // logrotate moves yesterday into access.log.1 and older days into .gz. Reading only the live
  // file made yesterday 0 forever, which also disabled the no-crawl rule (it needs yesterday
  // to have traffic) and left the 14-day chart with one bar.
  const server = read("../../deploy/fleet/server.mjs");
  assert.match(server, /function logCandidates/, "candidate discovery must exist");
  assert.match(server, /\.\$\{i\}\.gz/, "compressed rotations must be included");
  assert.match(server, /createGunzip/, "a .gz rotation must be decompressed");
  assert.match(server, /for \(const path of paths\)/, "every candidate must be scanned");
});

test("a line in an unknown shape is skipped, not counted as a 200", () => {
  assert.equal(parseLine("garbage"), null);
  assert.equal(parseLine(""), null);
});

test("named crawlers are recognised, a browser is not", () => {
  assert.equal(classifyBot("Mozilla/5.0 (compatible; Googlebot/2.1)")?.name, "Googlebot");
  assert.equal(classifyBot("Mozilla/5.0 (compatible; bingbot/2.0)")?.name, "Bingbot");
  assert.equal(classifyBot("GPTBot/1.0")?.kind, "ai");
  assert.equal(classifyBot("curl/8.7.1")?.kind, "tool");
  assert.equal(
    classifyBot("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120"),
    null,
    "a real browser must not be counted as a crawler",
  );
});
