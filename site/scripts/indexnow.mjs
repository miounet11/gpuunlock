// Pushes the live sitemap to IndexNow, which Bing, Yandex, Seznam and Naver share.
//
// This is the half of "GEO stage 5" that needs no account: Google requires Search Console
// verification and a manual submission, but IndexNow only asks that the ownership key be
// reachable at https://<host>/<key>.txt. That file lives in site/public/.
//
// Deliberately reads the *live* sitemap rather than the build output: submitting URLs that
// the host does not serve yet would ask the engines to crawl into a 404.
//
//   node scripts/indexnow.mjs              # submit every URL in the live sitemap
//   node scripts/indexnow.mjs --dry-run    # print what would be sent
//   node scripts/indexnow.mjs --key <key>  # override the default ownership key
//
// Exit codes: 0 = accepted, 1 = the engine rejected the payload, 2 = could not check
// (network or key not reachable), matching verify-deployment.mjs so a flaky network does
// not read as a broken submission.

const HOST = process.env.DEPLOY_HOST ?? "https://gpuunlock.com";
const KEY = process.argv.includes("--key")
  ? process.argv[process.argv.indexOf("--key") + 1]
  : "bef96e2138d04a0e60cfae11f26a7324";
const dryRun = process.argv.includes("--dry-run");
// IndexNow caps a single request at 10,000 URLs. The site has 1085, so one batch is enough,
// but chunk anyway so a future zero-effort expansion cannot silently truncate.
const MAX_PER_REQUEST = 10_000;

async function fetchText(url, init) {
  const res = await fetch(url, init);
  return { res, body: await res.text() };
}

async function collectUrls() {
  const { res, body } = await fetchText(`${HOST}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap index returned ${res.status}`);

  const shards = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  if (shards.length === 0) throw new Error("sitemap index listed no shards");

  const urls = [];
  for (const shard of shards) {
    const out = await fetchText(shard);
    if (!out.res.ok) throw new Error(`${shard} returned ${out.res.status}`);
    for (const m of out.body.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(m[1].trim());
  }
  return urls;
}

async function main() {
  const keyUrl = `${HOST}/${KEY}.txt`;
  const { res: keyRes, body: keyBody } = await fetchText(keyUrl);
  // The engine verifies ownership by fetching this file, so a wrong key would be rejected
  // there with no useful message. Check it here first.
  if (!keyRes.ok) throw new Error(`${keyUrl} returned ${keyRes.status}`);
  if (keyBody.trim() !== KEY) throw new Error(`${keyUrl} does not contain the key`);

  const urls = await collectUrls();
  if (urls.length === 0) throw new Error("no URLs found in the live sitemap");

  console.log(`indexnow: ${urls.length} url(s) from the live sitemap`);

  if (dryRun) {
    for (const url of urls.slice(0, 5)) console.log(`  ${url}`);
    console.log(`  ... ${urls.length - Math.min(5, urls.length)} more`);
    return 0;
  }

  let submitted = 0;
  for (let i = 0; i < urls.length; i += MAX_PER_REQUEST) {
    const batch = urls.slice(i, i + MAX_PER_REQUEST);
    const { res, body } = await fetchText("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(HOST).host, key: KEY, urlList: batch }),
    });
    // 200 = accepted, 202 = accepted but key still being validated. Both mean "go on".
    if (res.status !== 200 && res.status !== 202) {
      console.error(`indexnow: HTTP ${res.status} ${res.statusText}`);
      if (body) console.error(body.slice(0, 500));
      return 1;
    }
    submitted += batch.length;
    console.log(`indexnow: batch ${i / MAX_PER_REQUEST + 1} -> HTTP ${res.status}`);
  }

  console.log(`indexnow: submitted ${submitted} url(s)`);
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(`indexnow: ${error.message}`);
  process.exitCode = 2;
}
