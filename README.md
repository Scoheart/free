# 免费 · Free

模型、编程 Agent、算力、VPS 的免费额度放在同一个静态站里。四个路径：

| 路径 | 内容 |
| --- | --- |
| `/provider/` | 模型、网关、API 额度（原来的 Providers） |
| `/agent/` | 编程 Agent、CLI、IDE 的免费额度（原来的 Agents） |
| `/compute/` | 免费 GPU、云沙箱和按量算力 |
| `/vps/` | 免费 VPS、DMIT / 搬瓦工补货、黑五优惠 |

`/` 打开 `/provider/`。手机上四个 tab 固定在顶部：模型 · Agent · 算力 · VPS。

页面标题是「免费 · 模型」「免费 · Agent」「免费 · 算力」「免费 · VPS」。根页面是「免费 · Free」。

`paid-provider/` 是单独的付费 / 非免费托管模型 API 账本，不属于这个免费站。

## 地址

- Netlify：https://scoheart-free.netlify.app/
- GitHub Pages：仓库改名为 `free` 之后是 https://scoheart.github.io/free/

Vite 使用相对资源路径。同一份构建产物支持域名根路径和 `/free/` 子路径。

## 平台链接

顶部栏目在当前页面内切换并更新地址栏。每个栏目地址都支持直达、刷新和浏览器前进后退。切换栏目或平台时，原列表会显示到目标数据就绪。

模型和 Agent 默认展示全部活动，按截止时间从近到远排序。未标明截止时间的活动排在后面。选中一个平台后，列表与搜索只显示该平台的活动。选择「全部平台」可以取消平台筛选。

选中的平台写在 **hash** 上，不写成多出来的路径（静态托管没有 `/provider/groq` 这个文件）：

- `/provider/#groq`
- `/agent/#opencode`
- `/compute/#modal`

带不带目录斜杠都可以。服务器如果把 `/provider` 补成 `/provider/`，hash 会留下来，结果一样。

旧链接会自动换成上面的形式，并保持平台选中：

| 旧 hash | 打开 |
| --- | --- |
| `#providers/groq` | `/provider/#groq` |
| `#agents/opencode` | `/agent/#opencode` |
| `#providers` | `/provider/` |
| `#agents` | `/agent/` |
| `#groq` | 这个平台所在的栏目。两边都有时进 `/provider/` |
| `#opencode` | `/agent/#opencode` |

写错栏目也会纠正：`/agent/#groq` 会到 `/provider/#groq`，因为 Groq 在模型页。`/vps/#providers/groq` 同样会离开 VPS 页。

VPS 用同一套 hash 选择厂商。slug 取页面上的厂商名：转成小写，空白换成 `-`，再去掉其余符号。中文原样保留。

- `/vps/#dmit` 是 DMIT
- `/vps/#oracle-cloud` 是 Oracle Cloud
- `/vps/#vultr` 是 Vultr
- `/vps/#搬瓦工` 是搬瓦工
- `/vps/#bandwagonhost` 是黑五里的 BandwagonHost

`#vps/dmit` 会打开 `/vps/#dmit`。选「全部平台」会清掉 hash，三个栏目都回来。没有对应厂商时，页面说明没有这个平台，并可以回到全部。

`#free`、`#stock`、`#bf` 仍滚到免费方案、补货监控和黑五优惠，不当成平台。

厂商来自免费方案的 `provider`、补货监控的 `name`、黑五官方的 `provider`。搬瓦工和 BandwagonHost 在数据里是两个名字，所以是两个平台。第三方线索没有厂商字段；正文提到当前平台时才留下。筛掉的栏目会藏起来，不再显示空的「暂时没有」。

## 数据源

模型活动的「共享模型目录」按需读取 与活动源同一提交的 AI Registry v4 索引，校验 SHA-256 后仅加载唯一匹配的供应商分片。分片通过索引中的 SHA-256、字节数和模型数校验。已确认的 ID 可以直接记录在活动的 `provider_id` 和 `model_ids` 字段。共享编辑入口下，每家供应商的 `provider.toml` 和 `models/` 维护标准资料，`gateway.toml` 和 `extensions/` 维护别名、免费资格等扩展。 [公开索引](https://raw.githubusercontent.com/Scoheart/ai-registry/main/dist/models/index.json) · [SHA-256 校验值](https://raw.githubusercontent.com/Scoheart/ai-registry/main/dist/models/index.json.sha256) · [共享编辑入口](https://github.com/Scoheart/ai-registry/tree/main/data/models/providers)

模型、MCP 和 Agent 活动由 [AI Registry](https://github.com/Scoheart/ai-registry) 统一维护。巡查只更新 Registry 下的 `data/models/offers/`、`data/mcps/offers/` 或 `data/agents/offers/`，每个活动一个文件。MCP 活动通过 `section` 选择现有的 `provider` 或 `agent` 页面。算力和 VPS 继续在本站维护。

在 Registry 运行 `npm run build:offers`。Free 在开发和构建时读取三个 `dist/<topic>/offers.json`，核对 SHA-256，再生成详情、索引和首屏。可指定 `AI_REGISTRY_DIST=/绝对路径/ai-registry/dist` 或 `AI_REGISTRY_REF=<完整提交哈希>`，二者不同时使用。都未指定时优先读取同级 `../model-providers/dist`，独立检出时从 GitHub 获取 Registry main 的同一个提交。缺失、校验失败和重复 ID 都会阻止构建。先发布 Registry 快照，再重新构建 Free。

| 路径 | 内容 |
| --- | --- |
| `data/provider/items/<id>.json` | 模型和关联 MCP 活动的 GitHub Pages 产物，禁止手改 |
| `data/agent/items/<id>.json` | Agent 和关联 MCP 活动的 GitHub Pages 产物，禁止手改 |
| `data/compute/items/<id>.json` | 算力条目全文。`category` 用 `compute` |
| `data/vps/items/<id>.json` | 一条免费方案、一家补货厂商、一条黑五官方或线索 |
| `data/<topic>/list.json` | 进行中的短索引，给校验和工具用。不含 `claim_guide` / `claim_steps`。浏览器首屏不请求它 |
| `data/<topic>/directory.json` | 首屏目录：平台名、slug、条数、领取状态 |
| `data/<topic>/pages/<n>.json` | 「全部活动」的一页，30 条。点「加载更多活动」再请求下一页 |
| `data/<topic>/platforms/<slug>.json` | 一个平台的进行中条目。点平台标签时才请求 |
| `data/<topic>/search-offers.json` | 按截止时间排列的搜索记录，含平台 slug 和活动摘要，聚焦搜索框或输入时加载 |
| `data/<topic>/search.json` | 兼容已打开旧页面的搜索索引 |
| `data/<topic>/expired.json` | 已过期或已被取代的短索引。模型、Agent、算力有这份；页面默认不请求 |
| `data/vps/meta.json` | VPS 的更新时间、分组顺序和栏目说明。`list.json` 由它和详情拼出来 |
| `data/vps/list.json` | 由详情拼出的完整对象，给校验用。浏览器首屏不请求它 |
| `data/vps/directory.json` | VPS 首屏：平台名、slug、条数，以及更新时间 |
| `data/vps/sections/` | `free.json`、`stock.json`、`bf.json`。看全部平台时按栏目加载 |
| `data/vps/platforms/<slug>.json` | 一个厂商在免费方案、补货和黑五里的记录 |

`/provider/`、`/agent/` 和 `/compute/` 预渲染平台目录及前 8 条活动。接管后直接用 HTML 内的数据补齐 30 条和其余平台标签。切换平台、加载下一页和查看领取步骤各自按需请求。搜索只读当前栏目的搜索记录，结果为空时再查其他栏目。`/vps/` 先请求 `data/vps/directory.json`，再按当前 hash 请求栏目或厂商文件。数据地址带构建版本号，Netlify 上带内容哈希的脚本和样式使用长期缓存。

## VPS 数据

当 `"sample": true` 时，页面会显示「示例数据，等待首次同步」。下面的生成脚本写入 `"sample": false` 的监控数据。

`data/vps/list.json` 顶层字段如下。详情在 `data/vps/items/`，分组顺序和更新时间在 `data/vps/meta.json`。

| 字段 | 含义 |
| --- | --- |
| `schema_version` | 固定 `1` |
| `sample` | `true` 时页面显示示例提示 |
| `updated_at_beijing` | 页头的最后更新时间，取三份扫描时间里最晚的一个 |
| `scanned_at_beijing` | `stock` / `black_friday` / `free_vps` 各自的扫描时间 |
| `free_vps` | 免费 VPS 情报，只保留 `genuine: true` |
| `stock.providers` | 固定两家：DMIT、搬瓦工 |
| `stock.source_notes` | 监控源异常的短说明 |
| `black_friday.official` | 各厂商官方状态 |
| `black_friday.leads` | 第三方线索，页面标明「仅线索，未经官方确认」 |
| `black_friday.date_note` | 日期说明 |

免费条目：`id`、`provider`、`type`（`always_free` / `trial` / `student` / `paas` / `other`）、`type_label`（一直免费、试用额度、学生额度、非 root 的 PaaS）、`specs[]`（`label` + `value`）、`free_conditions`（`card_required`、`card_notes`、`region_limits`、`idle_reclaim`、`deadline`、`deadline_note`）、`official_url`、`posts[]`（`url`、`time_beijing`、`author`、`role`）、`notes`。X 上的帖子显示为「据 X 上的帖子」。

补货套餐：`key`、`display_name`、`config`、`specs[]`、`price`、`stock`（`in_stock` 绿色「有货」，其他灰色「缺货」）、`limited`、`last_restock`、`order_urls[]`（`label` + `url`）。搬瓦工同时给 `bandwagonhost.com` 和 `bwh81.net`。对不上目录时价格和链接留空，页面不会编一个价格。

厂商上还有 `checked_at_beijing`、`official_url`、`sources[]`（`name`、`url`、`checked_at_beijing`）。DMIT 看来源 `vpsrestock.com` 和 `t.me/dmitnews`，搬瓦工看 `vpsrestock.com` 和 `stock.bwg.la`。

黑五官方：`provider`、`status`、`status_label`（现在能下单 / 预告未开卖 / 今年不办）、`status_kind`（`now` / `soon` / `off`）、`orderable_now`、`summary`、`sources[]`、`sale_hub`、`plans[]`（`name`、`price`、`specs`、`url`）。

## 从监控目录更新 VPS 数据

```bash
python3 scripts/build_vps.py --in /path/to/vps-watch --out data/vps
```

`--in` 里只读这三个文件（`schema_version` 1，时间字段是北京时间 `*_beijing`）：

- `stock-state.json`：`scanned_at_beijing`、`dmit`、`bandwagonhost`。套餐在 `watched_plans`。搬瓦工的价格和下单链接不在套餐上，脚本用 `pid`、`display_name`、`aliases` 去 `catalog_stock_bwg_la` 和 `catalog_vpsrestock` 里对。先对 `pid`，再对规范化后的名字。对不上就留空。
- `bf-seen.json`：`official`、`leads_third_party_only`、`black_friday_2026_date_note`。
- `free-vps-seen.json`：`items`。只输出 `genuine` 为 true 的条目。`dropped` 和 `watch_accounts` 不输出。

同目录的 `signups.json` 不会被打开。缺字段就空着。邮箱、密码、密钥样式的字符串不会写进结果。

然后：

```bash
./build-site.sh
```

## 开发

前端使用 React、TypeScript、Vite 和 Radix UI。 Vite 的页面入口在 `web/`。

- `web/src/catalog/` 包含三个目录页的导航、数据读取、搜索和组件。
- `scripts/prerender-catalog.tsx` 用目录页组件生成首屏和接管数据。
- `web/src/vps/` 包含 VPS 数据类型、页面和样式。
- `web/src/shared/` 提供通用布局和文本处理。
- `scripts/build_vps.py` 接收监控目录，`scripts/vps/` 负责整理公开数据。
- `tests/` 包含页面渲染、路由和 VPS 数据测试。

安装 Node.js 22.12 或更新版本。Python 3 用于 VPS 数据生成和测试。

```bash
npm ci
npm run dev
```

运行 `npm run build` 后再运行 `npm test`，回归测试会读取最新的 `dist/`。

## 部署

- GitHub Pages 从 `main` 根目录发布。`./build-site.sh` 生成 `dist/`，并同步根目录的页面和资源文件。
- Netlify 由 `npm run build` 生成 `dist/`。手动发布时上传整个 `dist/`。关联 Git 的构建读取 `netlify.toml`。

Netlify 的跳转规则写在 `web/public/_redirects`，构建时复制到发布目录。运行 `npm run preview` 可预览产物。

Netlify 发布整个 `dist/`。四个栏目都从 `dist/data/<topic>/` 读取。构建在临时目录合并 Registry 活动与本站的算力和 VPS 数据，验证通过后才替换 `dist/`。

共享目录按明确的 `provider_id` 和 `model_ids` 展示模型额度。名称匹配只供查找。活动赠金、账号余量和模型额度分开处理。长说明保留在完整详情里。
