import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ACCEPTED_IDS } from "../src/data/devices.ts";

/**
 * The site's accepted-ID list is a transcription of the kernel's match table. Two
 * transcriptions drift: a card gets added to `supported_ids` and the site keeps claiming
 * the old set, or an ID is dropped from the module while a page still promises support.
 *
 * This test derives the answer from the kernel source instead of trusting the copy. The
 * kernel is the authority because that list is what `supported()` actually compares
 * against at load time — a page that disagrees with it is wrong by definition.
 */
const KERNEL = new URL("../../kernel/gpu_unlock/main.c", import.meta.url);

/** The `supported_ids[]` initialiser, as `0x2684` strings, in source order. */
function kernelIds() {
  const src = readFileSync(KERNEL, "utf8");
  const body = src.match(/supported_ids\[\]\s*=\s*\{([\s\S]*?)\};/);
  assert.ok(body, "main.c: supported_ids[] initialiser not found — did the table move?");
  return [...body[1].matchAll(/0x([0-9a-f]{4})/g)].map((m) => `0x${m[1]}`);
}

test("the site's AD/GA ids match the kernel's supported_ids exactly", () => {
  const fromKernel = kernelIds();
  // AD103 is excluded on purpose: the module gates it behind `ad103_experimental` before
  // it ever consults `supported_ids[]`, so it is not part of the unconditional set. It is
  // covered by its own test below.
  const fromSite = ["AD102", "GA102", "GA103", "GA104", "GA106"].flatMap(
    (chip) => ACCEPTED_IDS[chip],
  );

  const missingFromSite = fromKernel.filter((id) => !fromSite.includes(id));
  const missingFromKernel = fromSite.filter((id) => !fromKernel.includes(id));

  assert.deepEqual(
    missingFromSite,
    [],
    `the kernel matches these ids but the site does not list them: ${missingFromSite.join(", ")}`,
  );
  assert.deepEqual(
    missingFromKernel,
    [],
    `the site claims these ids but the kernel does not match them: ${missingFromKernel.join(", ")}`,
  );
});

test("AD103 is the only experimental id, and it is marked as such", () => {
  // `supported()` returns `ad103_experimental` for 0x2705 before consulting the table, so
  // 0x2705 must not be in `supported_ids[]`. If it ever moves into the array the module
  // would unlock an AD103 canary without the opt-in flag, and the site's "experimental"
  // label would silently become wrong.
  const src = readFileSync(KERNEL, "utf8");
  const arch = readFileSync(new URL("../../kernel/gpu_unlock/arch_610.h", import.meta.url), "utf8");
  assert.ok(
    /#define\s+GU_AD103_RTX_4070_TI_SUPER\s+0x2705u/.test(arch),
    "arch_610.h moved or renamed the AD103 canary id",
  );
  assert.ok(
    /pdev->device\s*==\s*GU_AD103_RTX_4070_TI_SUPER\s*\)\s*return\s+ad103_experimental/.test(src),
    "supported() no longer gates the AD103 canary behind ad103_experimental",
  );
  assert.ok(!kernelIds().includes("0x2705"), "0x2705 must not appear in supported_ids[]");
  assert.deepEqual(ACCEPTED_IDS.AD103, ["0x2705"]);
});
