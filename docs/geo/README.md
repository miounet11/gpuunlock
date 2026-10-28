# GEO：对标 agentskillshub.top 的完整方案

目标站点：`https://agentskillshub.top/`（AI/agent 技能目录）
本站：`https://gpuunlock.com`（GPU Unlock 内核模块文档 + 实测数据）

## 一、对标站点到底做了什么

抓取并解析了它的 8 个 sitemap 分片、`robots.txt`、`llms.txt`、`skill.md`，以及 5 类模板页。它的 GEO 流量不是靠内容质量单点取胜，而是靠**把站点做成一个可被机器直接读取的数据产品**：

| 维度 | 观察到的事实 |
| --- | --- |
| URL 规模 | `sitemap-top.xml` 约 4140 条，覆盖 `/skill/<owner>/<repo>/`、`/best/<use-case>/`；另有 categories / scenarios / comparisons / book / blog / daily 六个分片，合计约 4450 条 |
| URL 语义 | 每类 URL 对应一种**明确的人类提问**，而不是分类目录：`best/mcp-for-github`、`langchain-vs-langgraph`、`daily/2026-10-27` |
| 程序化生成 | 同一模板 × 数据注册表（仓库列表、对比对、场景），一条数据产出一个 canonical URL |
| 机器入口 | 根路径直接提供 `skill.md`（带 YAML frontmatter 的 agent 指令文件）、`llms.txt`、`llms-full.txt` |
| 结构化数据 | JSON-LD 多类型：`Dataset`（把榜单声明为数据集，带 license 和 variableMeasured）、`Person`（作者，建立 E-E-A-T）、`ItemList`（榜单顺序）、`FAQPage` |
| 信任页 | `how-we-grade`：单独一页讲评分方法与已知局限，供引用者核实 |
| 分发 | `daily` 分片形成日更节奏，配合 IndexNow 类主动推送 |

**核心机制拆解**（这是真正可复制的部分）：

1. **一条数据 = 一个 URL**。不是"一篇文章覆盖一个主题"，而是"一个实体 × 一种意图"各占一个 canonical 页面，因此长尾问句能精确命中。
2. **页面自带不可推断的事实**。每个页面都有 Quick Facts / 数值表格，AI 摘录时不需要跨页拼接。
3. **把站点声明为数据集**。`Dataset` 节点 + `llms-full.txt` 全量镜像，让"引用这个网站"变成低成本动作。
4. **诚实标注缺口**。没有数据的地方写明"没有"，而不是省略——这既提升可信度，也是 LLM 偏好的引用特征。

## 二、本站可以对齐的资产（已有 vs 缺口）

本站已有：72 个 accepted PCI ID、15 张卡片页、3 张卡的实测 `BENCH_RUNS`（stock vs unlocked 同行对比）、7 语言、`llms.txt`、`robots.txt`、JSON-LD graph。

缺口（本次已补齐或正在补齐）：

| 缺口 | 本次动作 |
| --- | --- |
| 长尾 URL 只有卡片页，没有"PCI ID"与"best for X"意图页 | 新增 `/id/[pciId]`、`/compare/[pair]`、`/best/[useCase]`，共 121 个页面 × 7 语言 |
| 长尾页只有 sitemap 登记、没有任何内链 | 新增 `/id`、`/compare`、`/best` 三个枢纽页；卡片页加相关链接区；页脚全站入口；`geo-audit` 增加内链规则防回归 |
| sitemap 是单文件 | 改为 `generateSitemaps` 六分片：core / cards / modes / ids / compare / best |
| `robots.txt` 只放行 4 个 AI 爬虫 | 扩到 20 个，含 `OAI-SearchBot`、`ChatGPT-User`、`Perplexity-User`、`meta-externalagent`、`CCBot` |
| 没有 `llms-full.txt` | 新增全量镜像路由 |
| 没有 `skill.md` | 新增带 YAML frontmatter 的 agent 指令入口 |
| 没有 Dataset / FAQPage / ItemList 结构化数据 | `lib/jsonld.ts` 增加三个构造器；`Dataset` 接入方法页，`ItemList` 接入两个枢纽页；FAQPage 仅接在真实问答页 |
| 没有方法论/信任页 | 新增 `/how-we-measure` |
| 没有 GEO 一致性检查 | 新增 `scripts/geo-audit.mjs` + 测试 |

## 三、页面矩阵（目标态）

```
/[locale]                              首页
/[locale]/gpus                         卡片索引
/[locale]/gpus/[slug]                  单卡详情（14）
/[locale]/benchmarks                   模式索引（10 个有实测的模式组）
/[locale]/benchmarks/[mode]            单模式实测（含 stock/unlocked 表）
/[locale]/id                             PCI ID 枢纽（按芯片分组）  ← 新增
/[locale]/id/[pciId]                     PCI ID 页（72）            ← 新增
/[locale]/compare                        对比枢纽（按世代分组）      ← 新增
/[locale]/compare/[pair]                 同代对比（43）             ← 新增
/[locale]/best                            用例枢纽（按 kind 分组）    ← 新增
/[locale]/best/[useCase]                 用例榜单（6）              ← 新增
/[locale]/windows                      Windows 移植
/[locale]/how-we-measure               方法论与局限          ← 新增
/skill.md                              agent 指令            ← 新增
/llms.txt                              站点摘要              ← 增强
/llms-full.txt                         全量数据镜像          ← 新增
/sitemap.xml                           sitemap 索引（列 6 个分片）  ← 新增
/sitemap/[id].xml                      六分片 sitemap        ← 改造
```

规模：`(8 + 15 + 10 + 72 + 43 + 6) × 7 = 1078` 条 URL，与构建产物逐项吻合（core 56 / cards 105 / modes 70 / ids 504 / compare 301 / best 42），全部静态生成；三条长尾路由设 `dynamicParams = false`，未知 ID 直接 404 而不是渲染空壳。

## 四、每类页面的 GEO 写法

**PCI ID 页 `/id/10de-2684`**
- title：`PCI ID 10de:2684 — AD102 RTX 4090 support`
- H1 就是 ID 本身，第一段给出 chip / family / module / status 四要素
- Quick facts 表格：Chip、Vendor、Module、Status、Generation、Card page
- 同 chip 的其他 ID 互链（`pciIdsOnChip`），形成簇
- 关键取舍：**有 accepted ID 但没有卡片页时，明确写"模块匹配，但没人写过这块板"**，不给假数据

**对比页 `/compare/rtx-3090-vs-rtx-3080`**
- 只在**同一代内**生成组合。跨代对比不生成，因为两边跑在不同 harness 上，排名会变成 harness 的属性
- 同模块/异模块分别有不同开场句
- 结论句三态：两边都有实测 / 只有一边有 / 都没有。没有数据不写 1.00×

**用例页 `/best/llm-fp16-inference`**
- 只按已有实测排名；无数据的卡列在最后但不计 0 分
- 每个用例的 intro 是字面文案，不是模板套壳，因为声明必须可核查
- 输出 `CollectionPage` + `ItemList`（`itemListOrder: Descending`）+ `BreadcrumbList`；**不输出 `FAQPage`**——站点没有为这些页面准备可核查的问答对，凑问题反而是编造

**方法论页 `/how-we-measure`**
- 四个小节：两套 harness / 状态含义 / **拒绝发布什么** / 已知局限
- `Dataset` 节点带 `measurementTechnique`、`variableMeasured`、`size`、`distribution`
- "拒绝发布什么"这一节是引用可信度的来源：不发布未被限速路径的收益、不发布板卡平均值、不把 spec 当实测、不跨代排名

## 五、机器可读入口

`skill.md` 用 YAML frontmatter 声明站点能力，正文给出四件事：站点的权威边界（有 accepted ID 与实测，只负责一半）、数值的口径、不该从这里找什么（安装步骤在 `gpu-unlock.com`）、引用格式建议。

`llms.txt` 按小节组织：身份 → 用途 → 用例榜单 → 72 个 PCI ID → 43 个对比 → 如何引用 → 仓库。每一行都是 `- [标题](URL): 一句话事实`，可直接被拼接进答案。

`llms-full.txt` 镜像全部实测行与 ID 状态，让"读全站"只需一次请求。

## 六、度量与回归

`site/scripts/geo-audit.mjs` 静态检查以下几类资产是否自洽：
- A robots 是否显式放行主流 AI 爬虫且都 allow
- B sitemap 是否用 `generateSitemaps`，分片与真实路由目录一致；`/sitemap.xml` 索引是否存在且不漏分片
- C llms.txt 是否有小节标题和至少 5 条链接
- D skill.md 是否有合法 frontmatter 且含主域名
- E jsonld 是否导出 Dataset/FAQPage/ItemList
- F 三个长尾路由是否都有 `generateStaticParams` + `generateMetadata` + `dynamicParams = false`
- G `llms-full.txt` 是否存在
- H `id` / `compare` / `best` 三族是否都有枢纽页，且枢纽页真的链向子页

H 和 B 里的索引检查都是**针对已发生缺陷**补的，不是预防性设计：

- H：504 个 ID 页、301 个对比页曾只进 sitemap、全站无任何链接指向，爬虫只能靠运气发现。
- B：分片改造后 `generateSitemaps` 只产出 `/sitemap/<id>.xml`，`robots.txt` 指向的 `/sitemap.xml` 实测返回 404，等于整个 sitemap 提交链路失效。

`npm test` 里跑，任何一项资产被删掉都会失败，防止回归。

## 七、落地节奏

| 阶段 | 内容 | 状态 |
| --- | --- | --- |
| 1 | 意图注册表 + 三条长尾路由 | 已完成 |
| 2 | 机器入口（skill.md / llms-full.txt）+ 结构化数据 | 已完成 |
| 3 | sitemap 分片 + robots 扩表 + `/sitemap.xml` 索引 + 部署校验器跟随索引 | 已完成 |
| 4 | 方法论页 + 枢纽页内链 + geo-audit（A–H 共 8 类）+ 回归测试 | 已完成 |
| 5 | 提交后向 Google/Bing 提交 sitemap，观察 4–8 周收录与 AI 引用 | 待部署后执行 |

## 八、与目标站的差异（刻意不照搬的）

- **不做日更 `daily` 分片**。本站的数据是实测，改动有成本；凭空造日更内容会稀释可信度。若要做，只做"本周新增实测行"这类真实增量。
- **不做 `/skill/<owner>/<repo>` 这类第三方目录**。它是目录站，本站是单一项目文档，套用会产出薄页面。
- **不做 `Person` 作者节点**。没有可验证的真人作者署名时，声明作者反而是负面信号；等有作者页再加。
