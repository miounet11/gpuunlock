// Same-card stock-vs-unlocked measurements published in the upstream evidence folders.
// Nothing here is extrapolated: each row is one line of a file under docs/evidence/.
//
//   RTX 4090    docs/evidence/rtx4090/{baseline,unlocked-20000,unlocked-40000}.txt
//   RTX 4070 Ti SUPER  docs/evidence/ada2705/tensor-modes-comparison.json
//   RTX 2080 Ti  docs/evidence/turing2080ti/rows.tsv — transcribed from nlzy/turing-unlock

/**
 * Which program produced the number. This is not cosmetic: the MMA-loop rows are the
 * register-resident issue-rate harness, while the CUTLASS row is a single 4096³ kernel
 * timed by the CUTLASS profiler. They answer different questions and must not be read as
 * one table, so the row carries its harness and the page renders them apart.
 */
export type Harness = "mma-loop" | "cutlass";

export interface BenchRow {
  card: string;
  cardSlug: string;
  pciId: string;
  mode: string;
  unit: string;
  stock: number;
  unlocked: number;
  /** unlocked / stock. 1.00 means the unlock did nothing for this path. */
  ratio: number;
  /** Iteration count of the stock run. */
  iters: number;
  /**
   * Iteration count of the unlocked run when it differs from the stock run. The 4090
   * evidence has a 20,000-iteration unlocked pass and a 40,000-iteration repeat, and the
   * published unlocked column comes from the repeat. Recording only one number would
   * make the row look like a same-configuration comparison when it is not.
   */
  unlockedIters?: number;
  /** Defaults to "mma-loop" when omitted; the runner was the standard harness. */
  harness?: Harness;
  /**
   * Dense peak for this quantity at this card's own configuration. Only set when the
   * repository carries a number for the same thing; a peak borrowed from a different
   * quantity would turn "at the limit" into a claim nobody measured.
   */
  ceiling?: number;
  /** "spec" = published by the vendor; "derived" = scaled from a published figure. */
  ceilingKind?: "spec" | "derived";
  /** Where the number comes from, including the arithmetic when it was scaled. */
  ceilingBasis?: string;
  note?: string;
}

export interface BenchRun {
  card: string;
  cardSlug: string;
  chip: string;
  sms: number;
  driver: string;
  powerLimitW: number | null;
  source: string;
  /**
   * Path under `docs/evidence/` whose files contain these rows. It lives in the data
   * because the method page promises every number is a line of a repo file: that promise
   * is only checkable if each run names its file, and `tests/evidence-chain.test.mjs`
   * checks it. An external `source` URL alone is not enough — it can 404 or change.
   */
  evidence: string;
  /** True when the rows are transcribed from an upstream table rather than produced by
   *  this repository's own hardware run. Stated in the data so the distinction survives
   *  into every page that renders the run. */
  transcribed: boolean;
  rows: BenchRow[];
}

export const BENCH_RUNS: BenchRun[] = [
  {
    card: "GeForce RTX 4090",
    cardSlug: "rtx-4090",
    chip: "AD102",
    sms: 128,
    driver: "unrecorded in the evidence file",
    powerLimitW: 450,
    source: "https://github.com/JustAResearcher/gpu-unlock-ada/blob/main/docs/evidence/rtx4090/README.md",
    evidence: "rtx4090",
    transcribed: false,
    rows: [
      // FP16 tensor rate: 330.3 TFLOP/s is the Ada whitepaper's dense figure for this
      // chip at 128 SMs and 2.52 GHz, i.e. 1024 FLOP/cycle/SM. Measured values sit at or
      // a hair above it because the board boosts past the whitepaper's reference clock;
      // the small overshoot is reported as-is rather than trimmed to fit.
      { card: "RTX 4090", cardSlug: "rtx-4090", pciId: "10de:2684", mode: "f16/f16", unit: "TF/s", stock: 325.7, unlocked: 331.6, ratio: 1.018, iters: 20000, unlockedIters: 40000, ceiling: 330.3, ceilingKind: "spec", ceilingBasis: "330.3 TFLOP/s (Ada whitepaper, RTX 4090, 128 SMs, 2.52 GHz, FP16 dense) = 1024 FLOP/cycle/SM", note: "stock run includes one slow sample (306.3); best-of-three" },
      { card: "RTX 4090", cardSlug: "rtx-4090", pciId: "10de:2684", mode: "f16/f32", unit: "TF/s", stock: 165.6, unlocked: 330.8, ratio: 1.998, iters: 20000, unlockedIters: 40000, ceiling: 330.3, ceilingKind: "spec", ceilingBasis: "330.3 TFLOP/s (Ada whitepaper, RTX 4090, 128 SMs, 2.52 GHz, FP16 dense) = 1024 FLOP/cycle/SM" },
      // Same divisor as the FP16 rows, and not a borrowed assumption: the report measured
      // BF16/FP32 independently at 189.6–189.7 TF/s after the unlock against 189.8–189.9
      // for FP16, so the two paths are observed to run at the same rate on this hardware.
      { card: "RTX 4090", cardSlug: "rtx-4090", pciId: "10de:2684", mode: "bf16/f32", unit: "TF/s", stock: 165.5, unlocked: 330.3, ratio: 1.996, iters: 20000, unlockedIters: 40000, ceiling: 330.3, ceilingKind: "spec", ceilingBasis: "330.3 TFLOP/s (Ada whitepaper, RTX 4090, 128 SMs, 2.52 GHz, FP16 dense) = 1024 FLOP/cycle/SM; measured BF16/FP32 is 189.6–189.7 TF/s vs 189.8–189.9 for FP16, i.e. the same rate (docs/ada-2705-report.md)" },
      // The runner prints every mode under one "best TF/s" header, but s8/s32 and dp4a
      // are integer rates. docs/evidence/rtx4090/README.md:17 says the raw label also
      // covers integer operation rates and that the report labels those TOP/s, so the
      // unit is corrected here rather than copied from the runner's column header.
      { card: "RTX 4090", cardSlug: "rtx-4090", pciId: "10de:2684", mode: "s8/s32", unit: "TOP/s", stock: 661.6, unlocked: 659.5, ratio: 0.997, iters: 20000, unlockedIters: 40000, note: "already at full rate before the unlock" },
      { card: "RTX 4090", cardSlug: "rtx-4090", pciId: "10de:2684", mode: "dp4a", unit: "TOP/s", stock: 164.5, unlocked: 164.1, ratio: 0.998, iters: 20000, unlockedIters: 40000 },
      { card: "RTX 4090", cardSlug: "rtx-4090", pciId: "10de:2684", mode: "ffma", unit: "TF/s", stock: 79.1, unlocked: 79.1, ratio: 1.0, iters: 20000, unlockedIters: 40000, note: "FP32 was never rate-limited" },
    ],
  },
  {
    card: "GeForce RTX 4070 Ti SUPER",
    cardSlug: "rtx-4070-ti-super",
    chip: "AD103",
    sms: 66,
    driver: "580.178.04",
    powerLimitW: 240,
    source: "https://github.com/JustAResearcher/gpu-unlock-ada/blob/main/docs/evidence/ada2705/README.md",
    evidence: "ada2705",
    transcribed: false,
    rows: [
      // 1024 FLOP/cycle/SM (the whitepaper's own 330.3 ÷ 128 ÷ 2.52 GHz) × 66 SMs ×
      // 2.82 GHz = 190.6 TFLOP/s. Two independent facts support this divisor: this card's
      // FP16→FP16 path already ran at 189.9 TFLOP/s while still locked, and after the
      // unlock the FP16→FP32 path lands on 188.97 — 99.2% of the derived peak. The unlock
      // removed the accumulate-type restriction, not the rate limit.
      { card: "RTX 4070 Ti SUPER", cardSlug: "rtx-4070-ti-super", pciId: "10de:2705", mode: "f16/f32", unit: "TFLOP/s", stock: 94.96, unlocked: 188.97, ratio: 1.99, iters: 20000, ceiling: 190.6, ceilingKind: "derived", ceilingBasis: "1024 FLOP/cycle/SM (330.3 TFLOP/s ÷ 128 SMs ÷ 2.52 GHz) × 66 SMs × 2.82 GHz = 190.6 TFLOP/s" },
      { card: "RTX 4070 Ti SUPER", cardSlug: "rtx-4070-ti-super", pciId: "10de:2705", mode: "tf32", unit: "TFLOP/s", stock: 47.49, unlocked: 94.51, ratio: 1.99, iters: 20000 },
      { card: "RTX 4070 Ti SUPER", cardSlug: "rtx-4070-ti-super", pciId: "10de:2705", mode: "u4/s32", unit: "TOP/s", stock: 754.81, unlocked: 754.68, ratio: 1.0, iters: 20000, note: "integer path, unaffected" },
      // Same evidence folder, separate CUTLASS profiler run. In GFLOP/s rather than
      // TFLOP/s, which is why the unit is carried per row and not per group.
      // The one row in this file with a ceiling the repository can show its working for.
      // 330.3 TFLOP/s is the Ada whitepaper's RTX 4090 FP8 dense figure at 128 SMs and
      // 2.52 GHz; scaling to this card's 66 SMs and 2.61 GHz gives ~176.4 TFLOP/s, which
      // is docs/ada-2705-report.md's own arithmetic. The measured value sits near a
      // third of that because it is one 4096³ GEMM, not an issue-rate peak — showing
      // the distance is the point, not hiding it.
      { card: "RTX 4070 Ti SUPER", cardSlug: "rtx-4070-ti-super", pciId: "10de:2705", mode: "e4m3/f32", unit: "GFLOP/s", stock: 59325.8, unlocked: 59495.0, ratio: 1.003, iters: 20, harness: "cutlass", ceiling: 176400, ceilingKind: "derived", ceilingBasis: "330.3 TFLOP/s (Ada whitepaper, RTX 4090, 128 SMs, 2.52 GHz, FP8 dense) × 66/128 SMs × 2.61/2.52 GHz = ~176.4 TFLOP/s", note: "CUTLASS 4.8.1, 4096³, device reference required" },
    ],
  },
  {
    card: "GeForce RTX 2080 Ti",
    cardSlug: "rtx-2080-ti",
    chip: "TU102",
    sms: 68,
    driver: "575.51.03",
    powerLimitW: 250,
    source: "https://github.com/nlzy/turing-unlock#performance",
    evidence: "turing2080ti",
    transcribed: true,
    rows: [
      // The ceiling these four rows already quote as a percentage. It derives exactly:
      // 68 SMs × 512 FLOP/cycle/SM (Turing tensor core, FP16 in / FP32 accumulate) ×
      // 1.635 GHz = 56.92 TFLOP/s. Every percentage in the notes below reproduces from
      // this divisor to one decimal, which is why it is trusted. These rows are a
      // transcription of an upstream table, not this repo's own hardware run — see
      // docs/evidence/turing2080ti/README.md, which states that limit explicitly.
      // Unlocked values above 100% are real: the ceiling is the stock spec, and that is
      // the finding, so it is shown rather than trimmed.
      { card: "RTX 2080 Ti", cardSlug: "rtx-2080-ti", pciId: "10de:1e07", mode: "f16/f32", unit: "TFLOP/s", stock: 50.3, unlocked: 68.3, ratio: 1.36, iters: 1024, ceiling: 56.9, ceilingKind: "derived", ceilingBasis: "68 SMs × 512 FLOP/cycle/SM × 1.635 GHz = 56.92 TFLOP/s (Turing FP16→FP32 tensor rate)", note: "M.N.K 1024: 88.4% to 120.0% of the 56.9 TFLOP/s peak" },
      { card: "RTX 2080 Ti", cardSlug: "rtx-2080-ti", pciId: "10de:1e07", mode: "f16/f32", unit: "TFLOP/s", stock: 55.7, unlocked: 91.4, ratio: 1.64, iters: 2048, ceiling: 56.9, ceilingKind: "derived", ceilingBasis: "68 SMs × 512 FLOP/cycle/SM × 1.635 GHz = 56.92 TFLOP/s (Turing FP16→FP32 tensor rate)", note: "M.N.K 2048: 97.9% to 160.6% of peak" },
      { card: "RTX 2080 Ti", cardSlug: "rtx-2080-ti", pciId: "10de:1e07", mode: "f16/f32", unit: "TFLOP/s", stock: 53.7, unlocked: 81.7, ratio: 1.52, iters: 4096, ceiling: 56.9, ceilingKind: "derived", ceilingBasis: "68 SMs × 512 FLOP/cycle/SM × 1.635 GHz = 56.92 TFLOP/s (Turing FP16→FP32 tensor rate)", note: "M.N.K 4096: 94.4% to 143.6% of peak" },
      { card: "RTX 2080 Ti", cardSlug: "rtx-2080-ti", pciId: "10de:1e07", mode: "f16/f32", unit: "TFLOP/s", stock: 52.8, unlocked: 77.9, ratio: 1.48, iters: 8192, ceiling: 56.9, ceilingKind: "derived", ceilingBasis: "68 SMs × 512 FLOP/cycle/SM × 1.635 GHz = 56.92 TFLOP/s (Turing FP16→FP32 tensor rate)", note: "M.N.K 8192: 92.8% to 136.9% of peak" },
    ],
  },
];

/** A row's harness, with the implicit default made explicit. */
export function harnessOf(row: { harness?: Harness }): Harness {
  return row.harness ?? "mma-loop";
}

/**
 * Split rows by harness so a page can label each block. Returns the standard harness
 * first; the CUTLASS block is empty for cards that were not profiled with it.
 */
export function splitByHarness<T extends { harness?: Harness }>(rows: T[]) {
  return {
    mma: rows.filter((r) => harnessOf(r) === "mma-loop"),
    cutlass: rows.filter((r) => harnessOf(r) === "cutlass"),
  };
}

/** The E4M3 FP8 CUTLASS pair, which the fork measured separately and which did not move. */
export const FP8_CUTLASS = {
  card: "RTX 4070 Ti SUPER",
  kernel: "cutlass_tensorop_s16832gemm_e4m3_128x128_64x3_tn_align16",
  stock: { ms: 2.31724, gflops: 59325.8 },
  unlocked: { ms: 2.31066, gflops: 59495.0 },
  ratio: 1.0029,
  source: "https://github.com/JustAResearcher/gpu-unlock-ada/blob/main/docs/evidence/ada2705/README.md",
};
