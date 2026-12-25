import { SITE } from "@/lib/site";

export type MediaQuadTopic = "downloads" | "builds" | "home";

const SLOTS = ["hero", "specs", "steps", "showcase"] as const;

const COPY: Record<
  MediaQuadTopic,
  { zh: { heading: string; items: { alt: string; caption: string }[] }; en: { heading: string; items: { alt: string; caption: string }[] } }
> = {
  downloads: {
    zh: {
      heading: "GPU 工具与下载中心可视化图鉴",
      items: [
        { alt: "GPU Unlock 软件下载中心全景图：官方校验通道与跨平台客户端总览", caption: "软件下载中心总览 · 官方 SHA-256 校验与同源高速分发" },
        { alt: "GPU Unlock 核心规格与驱动兼容矩阵图：覆盖 Ampere、Ada 与 Turing 架构", caption: "架构规格与兼容矩阵 · RTX 20/30/40/50 驱动与实测增益对照" },
        { alt: "GPU Unlock 三步部署与基准验证流程图：PCI ID 核对、DKMS 编译与前后压测", caption: "三步部署与压测流程 · 同机卸载/加载双跑可复现校验" },
        { alt: "GPU Unlock 本地 AI 推理工具生态展示图：Ollama、Cherry Studio 与 LocalSend 套件", caption: "本地 AI 工具链生态 · 开源推理、桌面客户端与局域网传输方案" },
      ],
    },
    en: {
      heading: "GPU Unlock Downloads Visual Reference",
      items: [
        { alt: "GPU Unlock verified software download hub overview across Linux and Windows", caption: "Verified software downloads · SHA-256 checksums and fast same-origin delivery" },
        { alt: "GPU Unlock architecture and driver compatibility matrix for Ampere, Ada, and Turing", caption: "Architecture compatibility matrix · Measured FP16/INT8 throughput gains" },
        { alt: "GPU Unlock three-step deployment and benchmark verification workflow diagram", caption: "Three-step deployment guide · Reproducible stock-vs-unlocked verification" },
        { alt: "Local AI inference toolchain showcase featuring Ollama, Cherry Studio, and LocalSend", caption: "Local AI software ecosystem · Inference runtimes and developer utilities" },
      ],
    },
  },
  builds: {
    zh: {
      heading: "GPU 算力装机方案可视化速览",
      items: [
        { alt: "GPU Unlock 算力装机方案全景图：预算级、进阶双卡与多卡工作站总览", caption: "高性价比算力装机总览 · 覆盖 24GB 至 96GB+ 显存规划" },
        { alt: "GPU 显存容量与模型参数规模对照图：7B、32B、70B 与微调配置参数", caption: "显存与模型规模参数矩阵 · 量化推理与全量微调拐点分析" },
        { alt: "AI 工作站装机选件与 24 小时满载压测步骤图：显存、PCIe 拆分与电源校验", caption: "装机选件与稳定性验收步骤 · 风道散热与 ATX 3.1 供电规范" },
        { alt: "桌面静音双卡与 4U 机架式 AI 算力主机部署实景参考图", caption: "多场景算力部署展示 · 桌面静音风道与机架涡轮散热参考" },
      ],
    },
    en: {
      heading: "GPU Rig Builds Visual Reference",
      items: [
        { alt: "GPU Unlock workstation build tiers overview from budget 24GB to multi-GPU 96GB rigs", caption: "Workstation build overview · VRAM planning across budget and pro tiers" },
        { alt: "VRAM capacity and LLM parameter sizing comparison matrix for 7B to 70B models", caption: "VRAM and model sizing matrix · Quantized inference and fine-tuning specs" },
        { alt: "AI rig assembly and 24-hour thermal stress validation workflow diagram", caption: "Build and stress-test steps · PCIe lane split, cooling, and ATX 3.1 power" },
        { alt: "Desktop silent dual-GPU and 4U rackmount AI workstation deployment showcase", caption: "Deployment environments · Silent tower airflow and rackmount references" },
      ],
    },
  },
  home: {
    zh: {
      heading: "GPU Unlock 核心能力与实测图鉴",
      items: [
        { alt: "GPU Unlock 开源 NVIDIA 内核算力解锁与实测基准数据库全景图", caption: "GPU Unlock 核心总览 · 开源内核模块文档与可复现基准库" },
        { alt: "NVIDIA GPU 解锁前后 FP16 与 INT8 吞吐对比规格图：实测与转录数据透明区分", caption: "吞吐倍率与协议规格 · Stock 与 Unlocked 同卡双跑对照" },
        { alt: "从 PCI ID 检索到驱动部署与基准复现的三步上手路径图", caption: "快速上手路径 · 查卡、评估兼容性并复现吞吐提升" },
        { alt: "GPU Unlock 配套工具与软件下载生态展示图：Model Fit 显存计算器与双卡对比", caption: "配套生态与开发工具 · 显存拟合计算器、横评矩阵与软件中心" },
      ],
    },
    en: {
      heading: "GPU Unlock Visual Overview",
      items: [
        { alt: "GPU Unlock open-source NVIDIA kernel module documentation and benchmark corpus overview", caption: "GPU Unlock overview · Open-source kernel modules and measured corpus" },
        { alt: "NVIDIA stock versus unlocked FP16 and INT8 throughput specification matrix", caption: "Measured throughput specs · Transparent first-party benchmark protocol" },
        { alt: "Three-step onboarding path from PCI ID lookup to reproducible benchmark runs", caption: "Onboarding workflow · Verify PCI ID, driver matrix, and run benchmarks" },
        { alt: "GPU Unlock tools and software ecosystem showcase with Model Fit and GPU comparison", caption: "Tools and software ecosystem · Model Fit calculator and download hub" },
      ],
    },
  },
};

export function mediaQuadUrls(topic: MediaQuadTopic): string[] {
  return SLOTS.map((slot) => `${SITE}/images/media-quad/${topic}-${slot}.webp`);
}

export function MediaQuad({
  topic,
  locale,
}: {
  topic: MediaQuadTopic;
  locale: string;
}) {
  const pack = locale === "zh" ? COPY[topic].zh : COPY[topic].en;
  return (
    <section className="section" aria-label={pack.heading}>
      <h2>{pack.heading}</h2>
      <div className="media-quad-grid">
        {SLOTS.map((slot, idx) => {
          const item = pack.items[idx];
          return (
            <figure className="media-quad-fig" key={slot}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/images/media-quad/${topic}-${slot}.webp`}
                alt={item.alt}
                width={900}
                height={600}
                loading={idx === 0 ? "eager" : "lazy"}
                decoding="async"
              />
              <figcaption className="meta">{item.caption}</figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
