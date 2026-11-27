/**
 * Example PC parts lists. Every gpuSlugs entry is a DEVICES slug.
 *
 * Performance is not stored here. Pages look up BENCH_RUNS by slug and render
 * those rows with their harness and source, or they say that no figure is published.
 * Do not add a percentage, a frame rate, or a predicted uplift to this file.
 */
export type BuildUseCase = "llm" | "gaming" | "rendering" | "workstation" | "budget";

export type BuildTier = "entry" | "mainstream" | "high" | "workstation";

export type BuildPartRole =
  | "cpu"
  | "motherboard"
  | "memory"
  | "gpu"
  | "storage"
  | "psu"
  | "cooler"
  | "case";

export interface BuildPart {
  role: BuildPartRole;
  choice: string;
  note: string | null;
}

export interface BuildPriceRange {
  /** ISO currency code. The unit the range is denominated in. */
  currency: "USD";
  low: number;
  high: number;
  /** Month the public retail snapshot was taken, YYYY-MM. */
  asOf: "2026-11";
  /** Always an estimate. Regional street prices differ. */
  estimate: true;
}

export interface PcBuild {
  slug: string;
  tier: BuildTier;
  useCase: BuildUseCase;
  parts: BuildPart[];
  priceRange: BuildPriceRange;
  /** Non-empty. Size, power, lanes, BIOS. Not a performance claim. */
  compatibility: string[];
  /** Card slugs that exist in DEVICES. */
  gpuSlugs: string[];
  /** Decorative diagram under public/. Null when this list has no assigned plate. */
  image: string | null;
}

const usd = (low: number, high: number): BuildPriceRange => ({
  currency: "USD",
  low,
  high,
  asOf: "2026-11",
  estimate: true,
});

export const BUILDS: PcBuild[] = [
  {
    slug: "single-3090-llm",
    tier: "high",
    useCase: "llm",
    parts: [
      { role: "cpu", choice: "AMD Ryzen 7 7700", note: null },
      { role: "motherboard", choice: "ASUS TUF Gaming B650-PLUS", note: "PCIe 4.0 x16 for the GPU" },
      { role: "memory", choice: "64 GB DDR5-5600, two 32 GB modules", note: "System RAM beside the model" },
      { role: "gpu", choice: "GeForce RTX 3090 24 GB", note: null },
      { role: "storage", choice: "2 TB NVMe SSD", note: null },
      { role: "psu", choice: "850 W 80+ Gold", note: null },
      { role: "cooler", choice: "240 mm AIO", note: null },
      { role: "case", choice: "Mid-tower with 330 mm GPU clearance", note: null },
    ],
    priceRange: usd(1400, 1900),
    compatibility: [
      "The GeForce RTX 3090 reference board is 313 mm long and usually three slots thick. Confirm case clearance and the gap to the next slot.",
      "Board power is 350 W. The published system recommendation for this card is 750 W; the list uses 850 W so the CPU and drives have headroom.",
      "A PCIe 4.0 x16 slot is enough. This site has no same-card measurement for this board.",
    ],
    gpuSlugs: ["rtx-3090"],
    image: null,
  },
  {
    slug: "dual-4090-workstation",
    tier: "workstation",
    useCase: "workstation",
    parts: [
      { role: "cpu", choice: "AMD Ryzen Threadripper 7960X", note: "sTR5, lanes for two GPUs" },
      { role: "motherboard", choice: "ASUS Pro WS TRX50-SAGE WIFI", note: "Two physical x16 slots" },
      { role: "memory", choice: "128 GB DDR5-5200 ECC RDIMM", note: null },
      { role: "gpu", choice: "two GeForce RTX 4090 24 GB", note: null },
      { role: "storage", choice: "4 TB NVMe SSD", note: null },
      { role: "psu", choice: "1600 W 80+ Platinum", note: "Two 450 W boards plus the CPU" },
      { role: "cooler", choice: "360 mm AIO", note: null },
      { role: "case", choice: "Full tower or 4U with space between two triple-slot cards", note: null },
    ],
    priceRange: usd(5500, 8000),
    compatibility: [
      "Two RTX 4090 boards need two physical x16 slots. Many consumer boards fall back to x8 when both slots are filled; Threadripper keeps more lanes.",
      "Each reference board is 304 mm long, three slots thick and 450 W. Leave a gap between the cards and enable above-4G decoding.",
      "Same-card rows for the RTX 4090 are cited on this page. No combined-system figure is published.",
    ],
    gpuSlugs: ["rtx-4090"],
    image: "/images/builds/build-workstation.webp",
  },
  {
    slug: "4070ti-super-llm",
    tier: "mainstream",
    useCase: "llm",
    parts: [
      { role: "cpu", choice: "AMD Ryzen 5 7600", note: null },
      { role: "motherboard", choice: "Gigabyte B650 AORUS ELITE AX", note: null },
      { role: "memory", choice: "32 GB DDR5-6000, two 16 GB modules", note: null },
      { role: "gpu", choice: "GeForce RTX 4070 Ti SUPER 16 GB", note: null },
      { role: "storage", choice: "1 TB NVMe SSD", note: null },
      { role: "psu", choice: "750 W 80+ Gold", note: null },
      { role: "cooler", choice: "Tower air cooler", note: null },
      { role: "case", choice: "Mesh mid-tower", note: null },
    ],
    priceRange: usd(1200, 1700),
    compatibility: [
      "The published system recommendation for this 285 W card is 700 W. The list uses 750 W.",
      "Partner cards differ in length and thickness. Check the case before buying a triple-slot cooler.",
      "Published rows for this board are shown below, in separate tables per harness.",
    ],
    gpuSlugs: ["rtx-4070-ti-super"],
    image: null,
  },
  {
    slug: "2080ti-turing-entry",
    tier: "entry",
    useCase: "llm",
    parts: [
      { role: "cpu", choice: "AMD Ryzen 5 5600", note: null },
      { role: "motherboard", choice: "MSI B550-A PRO", note: null },
      { role: "memory", choice: "32 GB DDR4-3200, two 16 GB modules", note: null },
      { role: "gpu", choice: "GeForce RTX 2080 Ti 11 GB", note: "Separate Turing module" },
      { role: "storage", choice: "1 TB NVMe SSD", note: null },
      { role: "psu", choice: "650 W 80+ Gold", note: null },
      { role: "cooler", choice: "Stock cooler", note: null },
      { role: "case", choice: "Mid-tower with 280 mm GPU clearance", note: null },
    ],
    priceRange: usd(700, 1100),
    compatibility: [
      "This card uses the separate Turing module, not the merged Ampere/Ada module.",
      "The reference board is 267 mm long and 250 W. The published system recommendation is 650 W.",
      "Rows for this card are transcribed from the upstream table. This build adds no measurement of its own.",
    ],
    gpuSlugs: ["rtx-2080-ti"],
    image: null,
  },
  {
    slug: "4090-threadripper-creator",
    tier: "workstation",
    useCase: "rendering",
    parts: [
      { role: "cpu", choice: "AMD Ryzen Threadripper 7970X", note: null },
      { role: "motherboard", choice: "ASUS Pro WS TRX50-SAGE WIFI", note: null },
      { role: "memory", choice: "128 GB DDR5-5200 ECC RDIMM", note: null },
      { role: "gpu", choice: "GeForce RTX 4090 24 GB", note: null },
      { role: "storage", choice: "4 TB NVMe SSD", note: null },
      { role: "psu", choice: "1200 W 80+ Platinum", note: "450 W GPU plus a high-core CPU" },
      { role: "cooler", choice: "360 mm AIO", note: "Mount the radiator so it does not starve the GPU" },
      { role: "case", choice: "Full tower with a front intake and a top radiator mount", note: null },
    ],
    priceRange: usd(4500, 7000),
    compatibility: [
      "The CPU and a 450 W GPU share one case. Use a mesh front and keep the radiator from blocking the GPU intake.",
      "The reference card is 304 mm long. Confirm that the radiator and drive cages leave that much room.",
      "This is a parts list for a creator workstation. No frame rate is published.",
    ],
    gpuSlugs: ["rtx-4090"],
    image: "/images/builds/build-cooling.webp",
  },
  {
    slug: "3060-12gb-budget-llm",
    tier: "entry",
    useCase: "budget",
    parts: [
      { role: "cpu", choice: "AMD Ryzen 5 5600", note: null },
      { role: "motherboard", choice: "ASRock B550M Pro4", note: null },
      { role: "memory", choice: "32 GB DDR4-3200, two 16 GB modules", note: null },
      { role: "gpu", choice: "GeForce RTX 3060 12 GB", note: null },
      { role: "storage", choice: "1 TB NVMe SSD", note: null },
      { role: "psu", choice: "550 W 80+ Bronze", note: null },
      { role: "cooler", choice: "Stock cooler", note: null },
      { role: "case", choice: "Compact mid-tower", note: null },
    ],
    priceRange: usd(550, 850),
    compatibility: [
      "The published system recommendation for the 170 W board is 550 W.",
      "12 GB of video memory is why this card is listed. Partner length varies, so check the case.",
      "No same-card measurement is published for this card, and none is estimated here.",
    ],
    gpuSlugs: ["rtx-3060-12gb"],
    image: "/images/builds/build-budget.webp",
  },
  {
    slug: "dual-3090-vram",
    tier: "workstation",
    useCase: "llm",
    parts: [
      { role: "cpu", choice: "AMD Ryzen 9 7950X", note: null },
      { role: "motherboard", choice: "ASUS ProArt X670E-CREATOR WIFI", note: "Second slot runs at x8 when both are filled" },
      { role: "memory", choice: "128 GB DDR5-4800, four 32 GB modules", note: "Four modules often need a lower speed than two. Check the board QVL." },
      { role: "gpu", choice: "two GeForce RTX 3090 24 GB", note: null },
      { role: "storage", choice: "2 TB NVMe SSD", note: null },
      { role: "psu", choice: "1200 W 80+ Platinum", note: null },
      { role: "cooler", choice: "360 mm AIO", note: null },
      { role: "case", choice: "Full tower with seven or more slots", note: null },
    ],
    priceRange: usd(2200, 3400),
    compatibility: [
      "Two triple-slot cards need a second slot that is not blocked. On this AM5 board the second slot runs at x8 when both are occupied. That describes the link width, not a score.",
      "Two 350 W boards plus the CPU need a 1200 W supply and an empty slot of air between the cards.",
      "Memory capacity adds per card. No combined throughput figure is published.",
    ],
    gpuSlugs: ["rtx-3090"],
    image: "/images/builds/build-llm-rig.webp",
  },
  {
    slug: "gaming-no-unlock",
    tier: "mainstream",
    useCase: "gaming",
    parts: [
      { role: "cpu", choice: "AMD Ryzen 5 7600", note: null },
      { role: "motherboard", choice: "MSI B650 GAMING PLUS WIFI", note: null },
      { role: "memory", choice: "32 GB DDR5-6000, two 16 GB modules", note: null },
      { role: "gpu", choice: "GeForce RTX 3080 10 GB", note: null },
      { role: "storage", choice: "1 TB NVMe SSD", note: null },
      { role: "psu", choice: "750 W 80+ Gold", note: null },
      { role: "cooler", choice: "Tower air cooler", note: null },
      { role: "case", choice: "Mesh mid-tower with 320 mm GPU clearance", note: null },
    ],
    priceRange: usd(900, 1400),
    compatibility: [
      "The unlock changes tensor rate limits. It does not raise game frame rates, and this page publishes no frame-rate figure.",
      "The GeForce RTX 3080 reference board is 285 mm long and 320 W. The published system recommendation is 750 W.",
      "No same-card measurement is published for this card.",
    ],
    gpuSlugs: ["rtx-3080-10gb"],
    image: null,
  },
];

export function getBuild(slug: string): PcBuild | undefined {
  return BUILDS.find((b) => b.slug === slug);
}
