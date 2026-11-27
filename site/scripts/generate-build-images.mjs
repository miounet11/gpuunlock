/**
 * Manual image generator for the four build diagrams.
 *
 * Not part of `npm run build`. Run only when the plates need to be regenerated:
 *   TTQQ_API_KEY=... node scripts/generate-build-images.mjs
 *
 * The key is read from the environment. This file must not contain a token, and it
 * must not print the key or the response body.
 */
import { readFileSync, writeFileSync, mkdirSync, statSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(ROOT, "../public/images/builds");
const LIMIT = 250 * 1024;

const key = process.env.TTQQ_API_KEY;
if (!key) {
  console.error("TTQQ_API_KEY is not set");
  process.exit(1);
}

const prompts = JSON.parse(readFileSync(join(ROOT, "image-prompts.json"), "utf8"));
if (!Array.isArray(prompts.images) || prompts.images.length === 0) {
  console.error("image-prompts.json has no images");
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });

for (const item of prompts.images) {
  const file = String(item.file ?? "");
  if (!/^build-[a-z0-9-]+\.webp$/.test(file)) {
    console.error("refusing an unexpected output name");
    process.exit(1);
  }

  let response;
  try {
    response = await fetch(prompts.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: prompts.model,
        prompt: item.prompt,
        size: "1280x720",
        response_format: "b64_json",
      }),
    });
  } catch {
    console.error(`image request failed for ${file}`);
    process.exit(2);
  }

  if (!response.ok) {
    console.error(`image request failed for ${file}: HTTP ${response.status}`);
    process.exit(2);
  }

  const payload = await response.json();
  const b64 = payload?.data?.[0]?.b64_json;
  if (typeof b64 !== "string" || b64.length === 0) {
    console.error(`image response for ${file} had no image`);
    process.exit(2);
  }

  const dest = join(OUT_DIR, file);
  writeFileSync(dest, Buffer.from(b64, "base64"));
  let size = statSync(dest).size;
  if (size > LIMIT) {
    const shrunk = spawnSync("cwebp", ["-q", "70", dest, "-o", dest], {
      stdio: ["ignore", "ignore", "ignore"],
    });
    size = shrunk.status === 0 ? statSync(dest).size : size;
  }
  if (size > LIMIT) {
    unlinkSync(dest);
    console.error(`${file} exceeds 250 KB`);
    process.exit(2);
  }
  console.log(`wrote ${file} (${size} bytes)`);
}
