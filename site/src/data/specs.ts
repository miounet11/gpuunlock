/**
 * Public hardware specifications for the cards described on this site.
 *
 * Boundary: these are product facts from vendor / public spec sheets. They are NOT
 * unlock measurements. Gain figures live in benchmarks.ts and must never be copied
 * into this file. Missing values stay null — the UI renders a dash, never a guess.
 */
export type GpuSpec = {
  slug: string;
  chip: string;
  architecture: string;
  vramGB: number | null;
  vramType: string | null;
  cudaCores: number | null;
  smCount: number | null;
  tdpW: number | null;
  recommendedPsuW: number | null;
  bus: string | null;
  launchYear: number | null;
  memoryBusBits: number | null;
  /** Reference-board length in millimetres. Null when partners differ or no single length is published. */
  lengthMm: number | null;
  /** Why a field is blank, when the reason is not obvious from the null itself. */
  notes: string | null;
  source: string;
};

export const GPU_SPECS: GpuSpec[] = [
  { slug: "rtx-4090", chip: "AD102", architecture: "Ada Lovelace", vramGB: 24, vramType: "GDDR6X", cudaCores: 16384, smCount: 128, tdpW: 450, recommendedPsuW: 850, bus: "PCIe 4.0 x16", launchYear: 2022, memoryBusBits: 384, lengthMm: 304, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/40-series/rtx-4090/" },
  { slug: "rtx-4070-ti-super", chip: "AD103", architecture: "Ada Lovelace", vramGB: 16, vramType: "GDDR6X", cudaCores: 8448, smCount: 66, tdpW: 285, recommendedPsuW: 700, bus: "PCIe 4.0 x16", launchYear: 2024, memoryBusBits: 256, lengthMm: null, notes: "No single reference-board length is published for this partner-sold card.", source: "https://www.nvidia.com/en-us/geforce/graphics-cards/40-series/rtx-4070-family/" },
  { slug: "rtx-3090-ti", chip: "GA102", architecture: "Ampere", vramGB: 24, vramType: "GDDR6X", cudaCores: 10752, smCount: 84, tdpW: 350, recommendedPsuW: 750, bus: "PCIe 4.0 x16", launchYear: 2022, memoryBusBits: 384, lengthMm: null, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3090-ti/" },
  { slug: "rtx-3090", chip: "GA102", architecture: "Ampere", vramGB: 24, vramType: "GDDR6X", cudaCores: 10496, smCount: 82, tdpW: 350, recommendedPsuW: 750, bus: "PCIe 4.0 x16", launchYear: 2020, memoryBusBits: 384, lengthMm: 313, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3090/" },
  {
    slug: "rtx-3080-ti-20gb",
    chip: "GA102",
    architecture: "Ampere",
    vramGB: 20,
    vramType: "GDDR6X",
    cudaCores: null,
    smCount: null,
    tdpW: 350,
    recommendedPsuW: 750,
    bus: "PCIe 4.0 x16",
    launchYear: null,
    memoryBusBits: 320,
    lengthMm: null,
    notes: "Public specification databases disagree on the CUDA core count of the 20 GB GA102-250 board, so the core count and SM count are left unpublished.",
    source: "https://www.techpowerup.com/gpu-specs/geforce-rtx-3080-ti-20-gb.c3831",
  },
  { slug: "rtx-3080-10gb", chip: "GA102", architecture: "Ampere", vramGB: 10, vramType: "GDDR6X", cudaCores: 8704, smCount: 68, tdpW: 320, recommendedPsuW: 750, bus: "PCIe 4.0 x16", launchYear: 2020, memoryBusBits: 320, lengthMm: 285, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3080/" },
  {
    slug: "rtx-3080-20gb",
    chip: "GA102",
    architecture: "Ampere",
    vramGB: 20,
    vramType: "GDDR6X",
    cudaCores: 8704,
    smCount: 68,
    tdpW: 320,
    recommendedPsuW: 750,
    bus: "PCIe 4.0 x16",
    launchYear: 2020,
    memoryBusBits: 320,
    lengthMm: null,
    notes: "Video memory is the upgraded configuration named by this device. CUDA cores, SMs, bus width and board power follow the published GeForce RTX 3080 specification. The vendor page does not list a 20 GB model.",
    source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3080/",
  },
  { slug: "rtx-3070", chip: "GA104", architecture: "Ampere", vramGB: 8, vramType: "GDDR6", cudaCores: 5888, smCount: 46, tdpW: 220, recommendedPsuW: 650, bus: "PCIe 4.0 x16", launchYear: 2020, memoryBusBits: 256, lengthMm: 242, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3070/" },
  { slug: "rtx-3070-ti", chip: "GA104", architecture: "Ampere", vramGB: 8, vramType: "GDDR6", cudaCores: 6144, smCount: 48, tdpW: 290, recommendedPsuW: 750, bus: "PCIe 4.0 x16", launchYear: 2021, memoryBusBits: 256, lengthMm: null, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3070-ti/" },
  { slug: "rtx-3060-12gb", chip: "GA106", architecture: "Ampere", vramGB: 12, vramType: "GDDR6", cudaCores: 3584, smCount: 28, tdpW: 170, recommendedPsuW: 550, bus: "PCIe 4.0 x16", launchYear: 2021, memoryBusBits: 192, lengthMm: null, notes: "Sold by partners, so no single board length is published here.", source: "https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3060/" },
  {
    slug: "ga103-2414",
    chip: "GA103",
    architecture: "Ampere",
    vramGB: null,
    vramType: null,
    cudaCores: null,
    smCount: null,
    tdpW: null,
    recommendedPsuW: null,
    bus: null,
    launchYear: null,
    memoryBusBits: null,
    lengthMm: null,
    notes: "The module accepts this device ID. No single board specification is published for it.",
    source: "https://www.techpowerup.com/gpu-specs/geforce-rtx-3080-ti-gpu-ga103.c3826",
  },
  { slug: "rtx-2080-ti", chip: "TU102", architecture: "Turing", vramGB: 11, vramType: "GDDR6", cudaCores: 4352, smCount: 68, tdpW: 250, recommendedPsuW: 650, bus: "PCIe 3.0 x16", launchYear: 2018, memoryBusBits: 352, lengthMm: 267, notes: null, source: "https://www.nvidia.com/en-us/geforce/graphics-cards/rtx-2080-ti/" },
  {
    slug: "tu102-1e04",
    chip: "TU102",
    architecture: "Turing",
    vramGB: 11,
    vramType: "GDDR6",
    cudaCores: 4352,
    smCount: 68,
    tdpW: 250,
    recommendedPsuW: 650,
    bus: "PCIe 3.0 x16",
    launchYear: 2018,
    memoryBusBits: 352,
    lengthMm: 267,
    notes: "PCI ID 10de:1e04 is GeForce RTX 2080 Ti. Figures are that card's published reference specification, not a Quadro board.",
    source: "https://www.nvidia.com/en-us/geforce/graphics-cards/rtx-2080-ti/",
  },
  {
    slug: "tu104-1e82",
    chip: "TU104",
    architecture: "Turing",
    vramGB: 8,
    vramType: "GDDR6",
    cudaCores: 2944,
    smCount: 46,
    tdpW: 215,
    recommendedPsuW: 650,
    bus: "PCIe 3.0 x16",
    launchYear: 2018,
    memoryBusBits: 256,
    lengthMm: null,
    notes: "PCI ID 10de:1e82 is GeForce RTX 2080. Partner boards differ in length.",
    source: "https://www.techpowerup.com/gpu-specs/geforce-rtx-2080.c3224",
  },
  {
    slug: "tu106-1f08",
    chip: "TU106",
    architecture: "Turing",
    vramGB: 6,
    vramType: "GDDR6",
    cudaCores: 1920,
    smCount: 30,
    tdpW: 160,
    recommendedPsuW: 500,
    bus: "PCIe 3.0 x16",
    launchYear: 2019,
    memoryBusBits: 192,
    lengthMm: null,
    notes: "PCI ID 10de:1f08 is GeForce RTX 2060 Rev. A. Figures follow the published RTX 2060 reference specification.",
    source: "https://www.techpowerup.com/gpu-specs/geforce-rtx-2060.c3310",
  },
];

export const SPEC_BY_SLUG = new Map(GPU_SPECS.map((s) => [s.slug, s]));
