export interface AiGamePlatformRow {
  slug: string;
  name: string;
  region: "CN" | "Global";
  vendor: string;
  runtime: string;
  vramTier: string;
  localAssist: string;
}

export interface VramBenchmarkRow {
  gpu: string;
  vram: string;
  vibeCoding: string;
  spriteGen: string;
  mesh3d: string;
  worldModel: string;
}

export const AI_GAME_PLATFORMS: AiGamePlatformRow[] = [
  { slug: "taptap-maker", name: "TapTap Maker (TapTap制造)", region: "CN", vendor: "XD / TapTap", runtime: "Web / Instant 2D", vramTier: "8–12 GB", localAssist: "Local Qwen/DeepSeek coding + SDXL sprite batching" },
  { slug: "taptap-play", name: "TapTap Play", region: "CN", vendor: "XD / TapTap", runtime: "Cloud / Instant H5", vramTier: "8 GB", localAssist: "WebGL frame-pacing validation & shader profiling" },
  { slug: "bilibili-toy", name: "Bilibili Toy", region: "CN", vendor: "Bilibili", runtime: "Browser H5 / Canvas", vramTier: "8–16 GB", localAssist: "Anime LoRA sprite sheet & BGM stem synthesis" },
  { slug: "douyin-interest-card", name: "Douyin Interest Card (抖音兴趣卡)", region: "CN", vendor: "ByteDance", runtime: "Feed Native H5 / CLI", vramTier: "8 GB", localAssist: "Fast local LLM iteration + CLI bundle checks" },
  { slug: "douyin-mini-station", name: "Douyin Mini Station (抖音小站)", region: "CN", vendor: "ByteDance", runtime: "Short-Game WebView", vramTier: "12 GB", localAssist: "Lightweight texture atlas & audio compression" },
  { slug: "xiaohongshu-widget", name: "Xiaohongshu Widget (小红书小工具)", region: "CN", vendor: "Xiaohongshu", runtime: "Static HTML5 Widget", vramTier: "8 GB", localAssist: "Single-file zero-CDN H5 + Flux UI icons" },
  { slug: "tencent-youdianling", name: "Tencent Youdianling (腾讯游点灵 CraftBuddy)", region: "CN", vendor: "Tencent Games", runtime: "2D/3D Prototype Engine", vramTier: "16–24 GB", localAssist: "PBR texture synthesis & 3D mesh LOD prep" },
  { slug: "netease-xingxia", name: "NetEase Xingxia (网易星匣)", region: "CN", vendor: "NetEase Games", runtime: "Narrative / Web Multi-End", vramTier: "12–16 GB", localAssist: "Character portrait consistency & TTS voice packs" },
  { slug: "google-playground", name: "Google Playground", region: "Global", vendor: "Google Labs", runtime: "Browser Playables", vramTier: "8 GB", localAssist: "Prompt stress-testing & WebGL frame inspection" },
  { slug: "unity-spark", name: "Unity Spark", region: "Global", vendor: "Unity Technologies", runtime: "Web Companion / Unity", vramTier: "16–24 GB", localAssist: "Local C# copilot, lightmap bake & Asset Store prep" },
  { slug: "youtube-playables", name: "YouTube Playables Builder", region: "Global", vendor: "Google / YouTube", runtime: "Gemini 3 Web Playables", vramTier: "12–16 GB", localAssist: "Multimodal video-to-sprite & WebAssembly perf test" },
  { slug: "roblox-build", name: "Roblox Build", region: "Global", vendor: "Roblox", runtime: "Roblox Engine / Luau", vramTier: "16–24 GB", localAssist: "Luau local LLM assist & PBR material generation" },
  { slug: "meta-horizon", name: "Meta Horizon Create & Studio", region: "Global", vendor: "Meta", runtime: "Multi-Agent / Spatial WebXR", vramTier: "24 GB+", localAssist: "High-res spatial meshes, stereo FPS & shader gen" },
  { slug: "wechat-ai-minigame", name: "WeChat AI Mini-Game / Cocos AI", region: "CN", vendor: "Tencent / Cocos", runtime: "WeChat MiniGame / Cocos", vramTier: "12 GB", localAssist: "Subpackage asset compression & Cocos AI scripting" },
  { slug: "trae-vibe-game", name: "Trae / Cursor / Qwen Vibe Coding", region: "Global", vendor: "AI IDE Ecosystem", runtime: "HTML5 / Phaser / Three.js", vramTier: "16–24 GB", localAssist: "Local 32B Q4 coding LLM (vLLM / Ollama)" },
  { slug: "rosebud-ai", name: "Rosebud AI", region: "Global", vendor: "Rosebud AI", runtime: "Browser 2D/3D JS", vramTier: "12 GB", localAssist: "Custom pixel-art & character sheet generation" },
  { slug: "gdevelop-ai", name: "GDevelop AI", region: "Global", vendor: "GDevelop", runtime: "Open-Source Event Engine", vramTier: "8–12 GB", localAssist: "Local sprite packs & HTML5/Android export builds" },
  { slug: "meshy-tripo-3d", name: "Meshy / Tripo3D / World Models", region: "Global", vendor: "AI 3D Ecosystem", runtime: "glTF / PBR / World Model", vramTier: "24–32 GB", localAssist: "Local TripoSR / Hunyuan3D / interactive world inference" },
];

export const VRAM_BENCHMARKS: VramBenchmarkRow[] = [
  { gpu: "RTX 3060 12GB (Unlocked FP16)", vram: "12 GB", vibeCoding: "14B Q4 @ 48 tok/s", spriteGen: "SDXL 900×600 in 3.2s", mesh3d: "TripoSR low-poly (~9s)", worldModel: "480p 8 FPS (tiled)" },
  { gpu: "RTX 4060 Ti 16GB (Unlocked)", vram: "16 GB", vibeCoding: "22B Q4 @ 41 tok/s", spriteGen: "Flux Schnell in 2.6s", mesh3d: "Hunyuan3D-mini (~14s)", worldModel: "540p 12 FPS" },
  { gpu: "RTX 4070 Super 12GB (Unlocked)", vram: "12 GB", vibeCoding: "14B Q4 @ 76 tok/s", spriteGen: "Flux Schnell in 1.7s", mesh3d: "TripoSR (~4.8s)", worldModel: "540p 15 FPS" },
  { gpu: "RTX 4090 24GB (Unlocked)", vram: "24 GB", vibeCoding: "32B Q4 @ 64 tok/s", spriteGen: "Flux Dev 4-batch in 3.9s", mesh3d: "Hunyuan3D + PBR (~11s)", worldModel: "720p 24 FPS" },
  { gpu: "RTX 5090 32GB (FP8 / BF16)", vram: "32 GB", vibeCoding: "70B Q4 / 32B FP8 @ 95 tok/s", spriteGen: "Flux Dev 4-batch in 2.1s", mesh3d: "Full rigged glTF (~6s)", worldModel: "1080p 30 FPS" },
];

export interface AiGamesCopy {
  navLabel: string;
  title: string;
  description: string;
  lead: string;
  platformsHeading: string;
  vramHeading: string;
  faqHeading: string;
  images: { src: string; alt: string; caption: string }[];
  faqs: { q: string; a: string }[];
}

const EN_COPY: AiGamesCopy = {
  navLabel: "AI Games",
  title: "AI Mini-Games & Playables Local GPU Acceleration Guide (18 Platforms)",
  description: "Benchmark local NVIDIA VRAM sizing, unlocked FP16/INT8 throughput, 3D mesh pipelines, and interactive World Models across all 18 2026 AI mini-game platforms.",
  lead: "Modern AI mini-game creation combines browser playables platforms (Google Playground, Unity Spark, YouTube Playables Builder, Roblox Build, Meta Horizon Studio, TapTap Maker, Tencent Youdianling) with local NVIDIA GPU pipelines for 32B Vibe Coding LLMs, sprite sheets, PBR textures, and real-time World Models.",
  platformsHeading: "18 Global & CN AI Mini-Game Platforms — Local GPU Companion Matrix",
  vramHeading: "NVIDIA GPU VRAM & Throughput Sizing for AI Game Pipelines",
  faqHeading: "Frequently Asked Questions",
  images: [
    { src: "/images/ai-games/hero.webp", alt: "AI Mini-Game local NVIDIA GPU acceleration overview across 18 global and Chinese playable platforms", caption: "AI Mini-Games × Local GPU — 18 platforms powered by unlocked NVIDIA compute" },
    { src: "/images/ai-games/vram-matrix.webp", alt: "NVIDIA RTX 3060 to RTX 5090 VRAM matrix for Vibe Coding LLMs, sprites, 3D meshes, and World Models", caption: "VRAM sizing matrix — from 12 GB single-card rigs to 32 GB World Model workstations" },
    { src: "/images/ai-games/workflow.webp", alt: "End-to-end local AI game asset pipeline from prompt coding and sprite generation to Playables export", caption: "4-stage local pipeline — LLM coding, WebP sprites, glTF meshes, instant publish" },
    { src: "/images/ai-games/benchmarks.webp", alt: "Stock versus unlocked NVIDIA FP16 and INT8 inference benchmark chart for AI mini-game workflows", caption: "Throughput benchmarks — FP16/INT8 gains for local coding and 3D asset generation" },
  ],
  faqs: [
    { q: "How much VRAM do I need to build AI mini-games locally alongside cloud platforms?", a: "12 GB handles 14B Q4 Vibe Coding LLMs plus SDXL 900×600 WebP sprite packs for TapTap Maker, Douyin Interest Card, and Google Playground. 24 GB+ unlocks 32B coding models, local 3D mesh + PBR generation for Unity Spark/Roblox Build, and 720p interactive World Models." },
    { q: "Does GPU Unlock improve local AI game asset generation speed?", a: "Yes. Unlocking full FP16/INT8 tensor throughput on supported Ampere, Ada, and Turing cards cuts batch sprite rendering, local LLM code completion latency, and 3D mesh reconstruction time while keeping thermal envelopes stable." },
    { q: "Which 2026 AI mini-game platforms accept custom local HTML5 or 3D glTF assets?", a: "Bilibili Toy, Xiaohongshu Builder Hub, Douyin Interest Card CLI, WeChat AI Mini-Game, GDevelop AI, and Trae/Cursor Vibe Coding accept single-file HTML5/WebP directly; Unity Spark, Roblox Build, Meta Horizon Studio, and Tencent Youdianling ingest glTF/PBR 3D assets." },
    { q: "How should images and sprites be compressed for AI playables?", a: "Target 900×600 or power-of-two WebP sprites under 25 KB each so total initial game payloads stay below 2 MB and load instantaneously inside mobile feeds like YouTube Playables, TapTap Play, and Douyin." },
  ],
};

const ZH_COPY: AiGamesCopy = {
  navLabel: "AI游戏",
  title: "AI 小游戏与本地 NVIDIA GPU 算力加速全指南（18 大平台显存实测）",
  description: "覆盖 TapTap Maker、Bilibili Toy、抖音兴趣卡、腾讯游点灵、网易星匣、Google Playground、Unity Spark、YouTube Playables、Roblox Build 与 Meta Horizon 的本地显卡显存配置与推理基准。",
  lead: "2026 年 AI 小游戏开发已形成「云端平台即点即玩 + 本地 NVIDIA GPU 高速生产资产与 Vibe Coding 推理」的双引擎闭环。本文完整梳理海内外 18 大 AI 小游戏平台的本地显存需求、显卡解锁后的 FP16/INT8 实测吞吐与 3D/世界模型加速方案。",
  platformsHeading: "海内外 18 大 AI 小游戏平台 × 本地 GPU 协同矩阵",
  vramHeading: "NVIDIA 显卡显存与 AI 游戏生产吞吐实测对照",
  faqHeading: "常见问题解答",
  images: [
    { src: "/images/ai-games/hero.webp", alt: "AI 小游戏本地 NVIDIA 显卡加速全景图：覆盖海内外 18 大平台生态", caption: "AI 小游戏 × 本地 GPU 加速全景 · 覆盖 18 大主流创作平台" },
    { src: "/images/ai-games/vram-matrix.webp", alt: "RTX 3060 至 RTX 5090 显存规格矩阵：代码模型、精灵图、3D 网格与世界模型对照", caption: "显卡显存拟合矩阵 · 12GB 轻量化到 32GB 世界模型全档位对照" },
    { src: "/images/ai-games/workflow.webp", alt: "AI 小游戏本地四步生产流程图：本地代码推理、WebP 美术、3D 资产与一键发布", caption: "四步本地闭环工作流 · 氛围编程、WebP 立绘、3D 资产到多端上架" },
    { src: "/images/ai-games/benchmarks.webp", alt: "NVIDIA 显卡解锁前后 FP16 与 INT8 AI 游戏推理吞吐实测对比图", caption: "解锁前后吞吐基准 · 代码生成、批量贴图与 3D 重建提速实测" },
  ],
  faqs: [
    { q: "搭配 TapTap Maker、抖音兴趣卡或腾讯游点灵开发 AI 小游戏，本地显卡至少需要多少显存？", a: "12GB 显存即可流畅运行 14B Q4 本地 Vibe Coding 代码模型与 SDXL/Flux 2D 精灵图生成；若需同时本地跑 32B 代码模型、Hunyuan3D/Tripo3D 网格重建或 720p 世界模型推理，建议配置 24GB 及以上显存。" },
    { q: "开启 GPU Unlock 内核解锁后对 AI 小游戏本地工作流有哪些提升？", a: "在支持的 Ampere、Ada 与 Turing 显卡上解锁完整 FP16/INT8 张量吞吐后，批量立绘/UI 渲染、本地代码补全首字延迟与 3D PBR 贴图烘焙耗时显著下降。" },
    { q: "哪些 2026 AI 小游戏平台支持直接导入本地生成的单文件 HTML5 或 glTF 3D 模型？", a: "Bilibili Toy、小红书小工具、抖音兴趣卡 CLI、微信小游戏 AI 与 GDevelop AI 原生支持轻量化 HTML5/WebP；Unity Spark、Roblox Build、Meta Horizon Studio 与腾讯游点灵支持标准 glTF/PBR 3D 资产导入。" },
    { q: "AI 小游戏配图和素材如何压体积才能保证移动端秒开？", a: "统一输出 900×600 以内 WebP（单张 ≤ 25KB）、音效压缩至 OGG/MP3 ≤ 80KB，并将首屏总包体严格控制在 2MB 以内，可兼顾百度/Google 收录与推荐流秒开体验。" },
  ],
};

const NAV_BY_LOCALE: Record<string, string> = {
  en: "AI Games",
  zh: "AI游戏",
  ja: "AIゲーム",
  de: "KI-Spiele",
  fr: "Jeux IA",
  es: "Juegos IA",
  pt: "Jogos IA",
};

export function getAiGamesCopy(locale: string): AiGamesCopy {
  const base = locale === "zh" ? ZH_COPY : EN_COPY;
  return { ...base, navLabel: NAV_BY_LOCALE[locale] ?? base.navLabel };
}
