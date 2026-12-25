#!/usr/bin/env python3
"""Generate 12 lightweight 900x600 (3:2) WebP visual cards for gpuunlock.com under public/images/media-quad/."""

from __future__ import annotations

import io
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 900, 600
MAX_BYTES = 24 * 1024
OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "images" / "media-quad"

FONTS = (
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
)

def load_font(size: int):
    for fp in FONTS:
        if os.path.isfile(fp):
            try:
                return ImageFont.truetype(fp, size)
            except OSError:
                continue
    return ImageFont.load_default()

CARDS = {
    "downloads": {
        "accent": (16, 185, 129),
        "bg2": (12, 34, 42),
        "badge": "GPU UNLOCK · DOWNLOADS",
        "slots": {
            "hero": ("GPU 工具与 AI 软件下载中心", "NVIDIA Ampere / Ada / Turing 内核模块与官方客户端高速下载", [("验证方式", "SHA-256 校验"), ("支持平台", "Linux / Windows"), ("内核覆盖", "RTX 20/30/40/50"), ("安全通道", "官方同源直连")]),
            "specs": ("核心规格与兼容矩阵", "PCI ID 覆盖清单、Tensor 吞吐实测倍率与驱动版本对照", [("Ampere", "RTX 3090 / A6000"), ("Ada", "RTX 4090 / L40S"), ("Turing", "RTX 2080 Ti"), ("实测增益", "最高 2.0× FP16")]),
            "steps": ("三步快速部署与校验流程", "1. 核对 PCI ID 与驱动版本 → 2. 编译加载模块 → 3. 双次基准对比", [("Step 1", "核对 PCI 设备号"), ("Step 2", "构建 DKMS 内核模块"), ("Step 3", "对比解锁前后吞吐"), ("Step 4", "保留回滚快照")]),
            "showcase": ("AI 本地推理与工具链生态", "搭配 Ollama / Cherry Studio / LocalSend 构建离线算力工作站", [("本地模型", "Ollama / vLLM"), ("桌面客户端", "Cherry Studio"), ("局域网传输", "LocalSend"), ("监控排障", "nvidia-smi + nvtop")]),
        },
    },
    "builds": {
        "accent": (56, 189, 248),
        "bg2": (13, 28, 48),
        "badge": "GPU UNLOCK · RIG BUILDS",
        "slots": {
            "hero": ("高性价比 GPU 算力装机方案", "面向本地大模型推理、微调训练与多卡工作站的实测配置清单", [("覆盖档位", "预算 / 进阶 / 多卡"), ("显存规划", "24GB - 96GB+"), ("功耗散热", "风道与水冷实测"), ("兼容核验", "主板 PCIe 通道")]),
            "specs": ("显存带宽与整机预算对比", "按模型参数规模与并发需求拆解单卡/双卡/四卡性价比拐点", [("7B-14B", "单卡 16-24GB VRAM"), ("32B-70B", "双卡 48GB 量化"), ("全量微调", "高带宽 PCIe 4/5"), ("电源冗余", "ATX 3.1 1000W+")]),
            "steps": ("装机选件与稳定性压测步骤", "1. 锁定 VRAM 容量 → 2. 校验 PCIe 间距 → 3. 满载烤机与温度曲线", [("选卡", "优先显存与散热"), ("主板", "双槽 x8/x8 拆分"), ("供电", "独立 12V-2x6 线缆"), ("验收", "24h 推理稳定性")]),
            "showcase": ("典型工作站与静音机箱场景", "实验室机架、桌面双卡 AI 开发机与静音风道散热实战参考", [("桌面双卡", "静音塔式风道"), ("机架部署", "4U 涡轮直吹"), ("节能调度", "功率墙与温控"), ("运维监控", "功耗与显存遥测")]),
        },
    },
    "home": {
        "accent": (139, 92, 246),
        "bg2": (20, 18, 46),
        "badge": "GPU UNLOCK · BENCHMARKS",
        "slots": {
            "hero": ("GPU Unlock 算力释放与实测档案", "开源 NVIDIA 内核模块文档、实测基准数据库与全平台工具下载", [("开源驱动", "Ampere / Ada / Turing"), ("基准协议", "同机双跑可复现"), ("数据公开", "JSON-LD & llms.txt"), ("多语支持", "7 种语言同步")]),
            "specs": ("FP16 / INT8 实测性能提升对比", "所有数据基于同卡卸载与加载模块双次运行记录，拒绝虚标", [("测试协议", "Stock vs Unlocked"), ("指标单位", "TF/s & TOP/s"), ("架构支持", "SM Speed Select"), ("透明标注", "实测与转录分离")]),
            "steps": ("从查卡到压测的完整上手路径", "1. 检索 PCI ID → 2. 阅读风险提示 → 3. 部署并运行基准验证", [("查卡", "按型号/PCI ID 检索"), ("评估", "核对驱动与内核版本"), ("部署", "按安装文档执行"), ("复现", "记录前后吞吐倍率")]),
            "showcase": ("开源生态与配套开发工具推荐", "精选跨平台软件、显存拟合工具与 AI 研发效率套件", [("显存拟合", "Model Fit 计算器"), ("参数横评", "双卡对比矩阵"), ("工具集合", "开发与监控软件"), ("文档索引", "完整 FAQ 与研究")]),
        },
    },
}

def render_card(topic: str, slot: str, cfg: dict, out_path: Path) -> int:
    title, subtitle, items = cfg["slots"][slot]
    accent = cfg["accent"]
    bg2 = cfg["bg2"]
    img = Image.new("RGB", (W, H), (8, 12, 22))
    draw = ImageDraw.Draw(img)
    for y in range(0, H, 2):
        t = y / H
        c = (int(8 + t * (bg2[0] - 8)), int(12 + t * (bg2[1] - 12)), int(22 + t * (bg2[2] - 22)))
        draw.line([(0, y), (W, y)], fill=c, width=2)
    draw.rounded_rectangle([24, 24, W - 24, H - 24], radius=20, outline=accent, width=2)
    draw.rounded_rectangle([24, 24, W - 24, 32], radius=4, fill=accent)

    f_badge = load_font(15)
    f_title = load_font(31)
    f_sub = load_font(17)
    f_k = load_font(15)
    f_v = load_font(20)
    f_foot = load_font(14)

    badge_text = f"{cfg['badge']} · {slot.upper()}"
    bw = int(f_badge.getlength(badge_text)) + 26
    draw.rounded_rectangle([48, 50, 48 + bw, 82], radius=16, fill=(15, 29, 44), outline=accent, width=1)
    draw.text((61, 57), badge_text, font=f_badge, fill=accent)

    draw.text((48, 106), title, font=f_title, fill=(248, 250, 252))
    draw.text((48, 152), subtitle[:48], font=f_sub, fill=(148, 163, 184))

    gap = 18
    cw = (W - 96 - gap) // 2
    ch = 132
    top = 212
    for idx, (k, v) in enumerate(items[:4]):
        r, c_idx = divmod(idx, 2)
        x0 = 48 + c_idx * (cw + gap)
        y0 = top + r * (ch + gap)
        draw.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], radius=14, fill=(14, 24, 38), outline=(38, 58, 82), width=1)
        draw.text((x0 + 20, y0 + 18), k, font=f_k, fill=accent)
        draw.text((x0 + 20, y0 + 54), v, font=f_v, fill=(241, 245, 249))

    draw.text((48, H - 56), "gpuunlock.com · Measured NVIDIA Kernel Benchmarks & Verified Software Downloads", font=f_foot, fill=(100, 116, 139))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for q in (78, 72, 66, 58, 50):
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=q, method=6)
        raw = buf.getvalue()
        if len(raw) <= MAX_BYTES or q == 50:
            out_path.write_bytes(raw)
            return len(raw)
    return 0

def main() -> int:
    total = 0
    for topic, cfg in CARDS.items():
        for slot in ("hero", "specs", "steps", "showcase"):
            fp = OUT_DIR / f"{topic}-{slot}.webp"
            sz = render_card(topic, slot, cfg, fp)
            total += sz
            print(f"{fp.name}: {sz} bytes")
    print(f"OK: 12 WebPs generated, total={total} bytes ({total/1024:.1f} KB)")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
