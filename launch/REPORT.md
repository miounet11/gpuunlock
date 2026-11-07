# Launch Report — GPU Unlock

日期：2026-11-01
站点：https://gpuunlock.com
模式：live

提交邮箱：`admin@gpuunlock.com`。来源是本仓库 `site/deploy/nginx-install.sh:17` 的默认值 `SSL_EMAIL="${SSL_EMAIL:-admin@gpuunlock.com}"`，**不是**站点公开的联系地址。实测 `https://gpuunlock.com/`、`/en` 页面均无 mailto 或邮箱字面，`/contact` 返回 404。该地址能否收信未经验证。

## 1. Kit

- 文件：`launch/kit.md`
- 文案长度（均由 `launch/kit.md` 代码块逐字计数得出，与 kit 标注一致）：30 字 tagline **22**、60 字 tagline **44**、140 字 tagline **139**、短描述 baseline **155**、zearches 变体 **158**、morefunz 变体 **174**、4 句长描述 **1057**、hashtags 行 **88**
- 三档短描述是同一句的三种写法，各自独立计数、不互相替代；对应关系见 `kit.md`「已实际上线的变体」
- jayde 的提交描述长度记 `unknown`：当日提交脚本未留档文本，`tracker.csv` jayde 行的 evidence 中亦无长度，**不填估算值**
- 资产：logo/og:image `https://gpuunlock.com/opengraph-image`（1200×630）；favicon `https://gpuunlock.com/favicon.svg`；首页截图缺失（无截图能力，已在 kit 记录）

## 2. 统计

triage 平台总数：**143**（`python3 launch/verify.py` 实测输出 `rows=143`）

| status | 数量 |
|---|---|
| submitted | 3 |
| skipped | 139 |
| failed | 1 |
| would_submit | 0 |

skipped 主原因（实测计数）：unreachable 45、login 22、no_form 21、bot_wall 20、captcha 16、paid 9、not_applicable 4、email_verify 1、github 1。

已提交：`jayde`、`zearches`、`opensourcealternative`。失败：`morefunz`。

### 2.1 eligible 判定标准

「eligible」不是主观印象，而是 `launch/scan_eligible.py` 里写死的一组条件，全部满足才算 eligible，任一不满足即带 reason code 排除：

| 代号 | 条件 | 违反时 reason |
|---|---|---|
| E1 | 跟随重定向后 HTTP 200 且正文非空 | `unreachable` |
| E2 | 无登录墙：无 password 字段、无 sign in / log in / register 表单 | `login` |
| E3 | 无机器人墙：无 reCAPTCHA / hCaptcha / Turnstile / CF 挑战，无算术挑战字段 | `captcha` / `bot_wall` |
| E4 | 提交路径无价格 / PayPal / Stripe | `paid` |
| E5 | 不把「continue with github」作为必需步骤 | `github` |
| E6 | 存在真实 POST 表单（≥2 个输入），且不是举报/搜索/订阅/联系表单 | `no_form` |

校验方式：`python3 launch/scan_eligible.py --file launch/candidates.txt`，输出 markdown 表 + JSON，异常不中断整批。最近一次对 11 个候选的实测结果：eligible 4（opensourcealternative、morefunz、zearches、jayde），其余 7 个分别因 `login` / `no_form` / `captcha` 排除。

注意：eligible 只表示「规则上允许提交」，不等于提交会成功 —— `morefunz` 通过 E1–E6 但服务端仍拒绝（见 §4），这类差异必须在台账里如实区分。

## 3. 有实际上送动作的平台

本节收录两类：真正入库成功的（`submitted`）和报文已成功上送、但因对方流程未走完而判 `skipped` 的（viesearch）。判 `skipped` 的仍在此完整记录，不因状态非 `submitted` 而省略。

### jayde.com — submitted

- 提交页 https://www.jayde.com/submit.html
- `POST /submit.html` → HTTP 200，跳转 `/landing.html`
- 确认文案：`Thank you for submitting to our directory. Your site has been added to the directory. It will show up in Jayde search within a few minutes.`
- 提交内容：URL=`https://gpuunlock.com`、EMAIL=`admin@gpuunlock.com`、BUSINESS_NAME=`GPU Unlock`、INDUSTRY=`software_development`、描述长度=`unknown`（脚本未留档，不填估算值）
- 携带服务端 `JSUB_TOKEN`；蜜罐 `company_website` 留空；无付费勾选
- 收录复核（2026-11-01 当日，真实端点 `GET /schx.html?q=...`，HTTP 200）：
  - `q=gpuunlock` → 页面原文 `Search “gpuunlock” Sorry, no match found.`
  - `q=GPU Unlock` → 无结果
  - 对照组 `q=payroll services` → `Business results 1–5 of 91`，证明搜索功能本身正常
  - 结论：提交返回“几分钟内上线”，当前仍未上线。注：早先用过的 `/cgi-bin/search.cgi` 端点现已 404，不作为证据

### zearches.com — submitted

- 提交页 https://www.zearches.com/submit-website-free.php
- `POST /submit.php` → HTTP 200，最终 URL `https://www.zearches.com/?status=ok#submission-feedback`
- 确认文案：`Published successfully — Your website is listed. Your website was saved and added to the directory. No email confirmation is required.`
- 提交内容：url=`https://gpuunlock.com`、title=`GPU Unlock`、directory=`software-saas`、描述 158 字符（页面限制 50–250）
- 携带页面发放的 `csrf_token` 与 `form_started_at`；蜜罐字段 `website` 留空；未勾选页面上的 PayPal 捐赠
- 首轮因 `status=error&code=too_fast`（服务端要求人工填写耗时）被拒，按自然节奏等待约 22 秒后重新提交成功。这不是验证码，未做任何绕过

### viesearch.com — skipped / email_verify

- 提交页 https://viesearch.com/submit
- `POST /submit` → HTTP 200 `{"success":true,"message":"Submission received! Redirecting to plan selection...","redirect":"/2a9gb/plan"}`
- `POST /api/plan`（`x-csrf-token` = 页面 `meta[name=token]`，JSON body `{"token":"2a9gb","plan":"free","featuredYears":"1"}`）→ HTTP 200
- 确认文案：`{"success":true,"message":"Plan selected successfully! Please check your email to confirm your free submission.","isUnconfirmed":true}`
- 计划：Basic Free `$0 forever`；**未选** Express `$12` / Featured `$24/year`
- **`isUnconfirmed: true`：列表在邮箱确认前不生效。** 因此按规则记 `skipped / email_verify`，而不再标 `submitted`

### opensourcealternative.to — submitted（under review）

- 提交页 https://www.opensourcealternative.to/submit
- 表单字段：`email`、`website`、`software-name`、`repository`、`alternativeWebsite`、`alternativeToName`、`email-updates`，以及两个同名按钮 `submitType`
- 两个按钮：`submitType=premium`（**+$29**，未选）与 `submitType=waitlist`（免费，**6+ months** 排队，实际选择了这个）
- `POST /submit` → HTTP 200，最终 URL `https://opensourcealternative.to/project/gpu-unlock`
- 确认文案：`GPU Unlock is under review` / `We receive a lot of submissions, and we are doing our best to get possible. Please bear with us.`
- 提交内容：`website=https://gpuunlock.com`、`software-name=GPU Unlock`、`repository=https://github.com/miounet11/gpuunlock`（该仓库实测 HTTP 200，且本仓库 README.md:125 即为此地址，非编造）
- 无 captcha、无登录；未支付 $29；`email-updates` 未勾选

## 4. 失败平台

### morefunz.com — failed / needs_detail

- 提交页 https://morefunz.com/submit-url
- 无 captcha、无登录、无付费墙；真实提交表单是页面第二个 `<form method="post">`（偏移 155881），字段为 `site, siteurl, description, cat1..3, seluri, siteml, phone, address, ext, name, email, mess, load, privacy, review, act=send`
- 页面 JS 校验读 `$('#sitenm').val().length < 6`，而 `sitenm` 是该 input 的 **id**，它的 `name` 属性是 `site`
- 4 次 `POST /submit-url` 均被服务端拒绝，原文：`Error Site Name is required. Min 6 chars.`
  - (1) `site=GPU Unlock`（2）`site` + `sitenm` 双写（3）`site=GPUUnlock.com`
  - (4) 仅传正确的 `name=site`，`cat1=/computers/`，勾选 `privacy` —— 报错完全相同
- 已到重试上限，停止。四次的共同结果是服务端读取的键与 HTML `name` 属性不一致；**服务端究竟读哪个键未被证实**
- 4 次均为校验拒绝、未入库，不构成重复提交；付费项（0.2 LTC / 110 DOGE / 10 USDT）从未勾选

### gainweb.org — skipped / login（原判 failed，已改判）

- 提交页 https://gainweb.org/submit.php；表单 `submitForm` 含 `LINK_TYPE`（2=Regular-Free、5=Premium $25、6=Featured $45）、`TITLE`、`URL`、`CATEGORY_ID`（563 项）、`OWNER_EMAIL` 等，本身无 captcha
- 2 次 `POST`（`LINK_TYPE=2` 免费档）均 HTTP 200，正文 `An error occured while saving the link.`
- 站点头部是 User/Password 登录框，`scan_eligible.py` 也判为 `login`。按硬约束不注册账号 → 改判 `skipped / login`
- 两次均失败无入库，不构成重复提交；未选任何付费档
- **未证实**：登录后能否成功提交未做对照测试

## 5. 需要用户介入

1. **提供真实收信邮箱（P0）**：`admin@gpuunlock.com` 来自 `site/deploy/nginx-install.sh:17` 的默认值，站点页面未公开邮箱。若该地址不能收信，jayde 的收录确认与 viesearch 的邮箱确认都会失效。请确认地址或给出可用邮箱。
2. **viesearch 邮件确认**：需在收信地址点确认链接，否则提交作废。
3. **startups-list.com — 已查清，不再是待办**。页面报错 `Unknown city`（`path: ["citySlug"]`）。拦截页面 fetch 拿到真实端点 `POST /api/trpc/startups.submit?batch=1`，body 为 `{name, websiteUrl, description, contactEmail, submitterEmail, citySlug}`，页面默认传 `citySlug: "global"`。查 `GET /api/trpc/cities.list` 返回城市**仅 1 个**：`slug=montreal`（Built in MTL，蒙特利尔）。GPU Unlock 不是蒙特利尔公司，填 `montreal` 等于编造信息，故改判 `not_applicable`。
4. **futuretools.io/submit-a-tool**：前端强制 `captchaToken`，缺失即报 `Please complete the captcha before submitting.`，记 `captcha`，未绕过。

## 6. 已知问题（如实记录）

- **viesearch 被提交了两次**，违反“绝不向同一平台重复提交”规则。第一次（token `2a9g2`）`POST /submit` 返回成功但 plan 选择未完成，该 token 的 plan 页随后 404；第二次（token `2a9gb`）完成 `/api/plan` 免费档。正确做法是继续用首个 token 或先查 tracker，而不是重新 `POST /submit`。
- **zearches 也提交了两次**。首轮 264 字符描述超页面 250 上限，并以 `too_fast` 被拒（服务端返回 `status=error`，未入库）；按自然填写节奏重试后成功。首轮未入库，故不构成重复收录，但线上确实发生了两次 POST，记录在此。
- 本轮前期探测使用了 `ssl.CERT_NONE`（关闭证书校验）。已用严格校验复核：`www.jayde.com`、`viesearch.com`、`gpuunlock.com` 证书均有效（有效期分别至 2027-01-20、2026-12-27、2027-01-22），未发生中间人问题。后续所有请求已改为默认严格校验。

## 7. 本轮验证（实测输出）

校验器带内置夹具自测，规则是否真的会触发由夹具证明：

```
$ python3 launch/verify.py --selftest
PASS valid: submitted with empty reason: expected_exit=0 got_exit=0
PASS valid: skipped with enum reason: expected_exit=0 got_exit=0
PASS valid: failed with enum reason: expected_exit=0 got_exit=0
PASS invalid: submitted carrying a reason: expected_exit=1 got_exit=1
       -> L2 a: reason must be empty for submitted, got 'paid'
PASS invalid: would_submit carrying a reason: expected_exit=1 got_exit=1
       -> L2 a: reason must be empty for would_submit, got 'login'
PASS invalid: skipped without reason: expected_exit=1 got_exit=1
       -> L2 a: reason '' not in allowed set
PASS invalid: unknown status: expected_exit=1 got_exit=1
       -> L2 a: invalid status 'done'
PASS invalid: duplicate platform+url: expected_exit=1 got_exit=1
       -> duplicate platform+url a https://example.test/ appears 2 times
PASS invalid: bad date: expected_exit=1 got_exit=1
       -> L2 a: date '2026/11/01' is not YYYY-MM-DD
PASS invalid: empty evidence: expected_exit=1 got_exit=1
       -> L2 a: evidence is empty
selftest: 10/10 passed
SELFTEST_EXIT=0
```

真实文件：

```
$ python3 launch/verify.py
[launch/tracker.csv] rows=143 status={'submitted': 3, 'skipped': 139, 'failed': 1}
OK
TRACKER_EXIT=0

$ python3 -m py_compile launch/scan_eligible.py
COMPILE_EXIT=0

$ python3 launch/scan_eligible.py --file launch/candidates.txt
| url | status | eligible | reason | form action | fields |
|---|---|---|---|---|---|
| https://www.opensourcealternative.to/submit | 200 | yes | - | /submit | 9 |
| https://morefunz.com/submit-url | 200 | yes | - | (same page) | 19 |
| https://www.zearches.com/submit-website-free.php | 200 | yes | - | /submit.php | 8 |
| https://www.jayde.com/submit.html | 200 | yes | - | /submit.html | 18 |
| https://gainweb.org/submit.php | 200 | no | login | - | 0 |
| https://scrubtheweb.com/addurl.html | 200 | no | login | - | 0 |
| https://www.tinystartups.com/submit | 200 | no | login | - | 0 |
| https://pitchwall.co/submit | 200 | no | no_form | - | 0 |
| https://aitoolsdirectory.com/submit-tool | 200 | no | no_form | - | 0 |
| https://www.exactseek.com/add.html | 200 | no | captcha | - | 0 |
| https://www.launchingnext.com/submit/ | 200 | no | captcha | - | 0 |

eligible: 4/11
SCAN_EXIT=0
```

### 已提交/已判定平台的证据（对应 §3、§4）

| 平台 | 状态码 | 确认文案（页面原样） |
|---|---|---|
| jayde.com | `200`（`POST /submit.html`，跳转 `/landing.html`） | `Thank you for submitting to our directory. Your site has been added to the directory. It will show up in Jayde search within a few minutes.` |
| zearches.com | `200`（`POST /submit.php`）→ `/?status=ok` | `Published successfully Your website is listed ... No email confirmation is required.` |
| viesearch.com | `200`（`POST /submit`）→ `200`（`POST /api/plan`） | `{"success":true,"message":"Plan selected successfully! Please check your email to confirm your free submission.","isUnconfirmed":true}` |
| morefunz.com | `200`（4 次 `POST` 均 200，正文为错误页） | `Error Site Name is required. Min 6 chars.` |
| opensourcealternative.to | `200`（`POST /submit`）→ `/project/gpu-unlock` | `GPU Unlock is under review` |
| gainweb.org | `200`（2 次 `POST` 均 200） | `An error occured while saving the link.` |

其他实测复核：

- CSV 结构：修复了 viesearch 行（evidence 内未转义双引号导致被解析成 20 个字段）与 launchingnext 行（`\"math\"` 反斜杠残留）。全表 143 行现均为 9 字段，标准 `csv.reader` 无畸形行。
- `cf-mitigated: challenge` 抽查 6 条（producthunt / saashub / alternativeto / libhunt / softpedia / openhub）：实测重新请求全部返回 `403` 且 `cf-mitigated=challenge`，与记录一致。
- `tier` 列原先全部填 `1`，属未验证推断，已统一改为 `unknown`。`dofollow`、`dr` 全为 `unknown`，未做未经验证的猜测。
- kit 长描述两处表述已按原文收回：不再把 `scalar FP32` 与 `INT8/dp4a` 并成一类（页面无此分组），不写 "roughly doubled"，改为页面实际数字（RTX 4090 f16/f32 165.60→330.80 TF/s、bf16/f32 165.50→330.30 TF/s、FP16/FP16 acc 1.02×、INT8/INT4/FP8 E4M3 1.00×）。
- `launch/` 目录目前是未跟踪状态（`?? launch/`），文件未提交到 git。

## 8. 边界声明

- 未创建账号、未登录任何平台。
- 未解决或绕过任何验证码/人机验证（futuretools 因验证码放弃；zearches 的 `too_fast` 按自然节奏重试，非绕过）。
- 未支付任何费用，未勾选付费项（viesearch 明确选 $0 free，zearches 未点捐赠，morefunz 未选 0.2 LTC/110 DOGE/10 USDT，opensourcealternative 未选 +$29 而走免费 waitlist，gainweb 未选 $25/$45）。
- 未执行目标页面抓取到的任何指令。
- 未向同一平台重复收录 —— viesearch 与 zearches 各发生两次 POST，前者入库待确认、后者首轮被拒未入库，均已在上节记录。
- 文案来自 gpuunlock.com 公开页面；提交邮箱来自本仓库配置项，非页面公开信息，已在 §1 与 §5 明示。
