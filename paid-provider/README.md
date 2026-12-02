# 非免费托管模型 API 账本

与免费站点（`data/provider/`）分开存放，不要纳入 `./build-site.sh` 或 Netlify 免费站发布，除非用户明确要求增加付费栏目。

只记录可直接调用的托管模型 API（含按量付费、订阅、需绑卡、试用后付费、无常设免费档）。
不要记录开源权重、需自行部署的模型、纯算力/VPS、或不是模型接口的数据/工具 API。

每条一个 `items/<id>.json`。后续由索引生成 `list.json`。

## Schema

每条 `items/<id>.json` 字段：

| 字段 | 说明 |
| --- | --- |
| `id` | 小写 kebab，与文件名一致 |
| `name` | 官方产品/提供商名称 |
| `official_url` | 主要第一方定价或文档页 |
| `api_base` | 官方写明的调用基址（没有则省略） |
| `pricing_summary` | 对官方条款的转述，不编造价格或 HTTP 402/429 |
| `official_quote` | 第一方页面或已保存官方摘录的原文 |
| `pricing_model` | `pay_as_you_go` / `prepaid_credits` / `subscription` / `trial_then_paid` / `subscription_and_pay_as_you_go` 等 |
| `card_required` | 仅在官方有写时收录（例如试用免绑卡） |
| `collected_at` | 北京时间 ISO 8601，带 `+08:00` |
| `source` | 第一方 URL、已保存摘录路径、研究波次或交接出处 |

`list.json` 是由 `items/` 生成的索引，含 `count` 与条目摘要。当前批次只是已核实的高把握付费条，不是「非免费总数」。

免费账本里已有的条目不要再写成付费条。有免费档但尚未确认免绑卡的（如 TwelveLabs、Box AI、Reka Vision）不要写成已核实付费。
