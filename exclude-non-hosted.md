# 排除说明：不要把非托管接口写入账本

更新时间：2026-12-01T22:29:42+08:00（北京时间）

## 规则（2026-12-01 起必须遵守）

只收录「直接暴露可用接口的模型托管服务 Provider」：用户打开就能调用官方或聚合网关的 HTTP/API/SDK，或使用在线免费档 / 注册即得的云端推理额度，不必自己下载权重、本地或自建部署模型。

**可以收录**

- 模型托管 / 推理服务、聚合网关的免费模型或免费档（例如 OpenRouter `:free`、官方 Inference API）
- 带接口或在线可用的 Agent / 产品托管服务（码道、Claude 网页额度、HeyGen API 等）
- 注册即得、免自己部署的云端模型额度

**不要收录**

- Hugging Face、ModelScope / 魔搭、GitCode 或官网上的免费开源权重、训练代码、检查点
- 需要用户自己下载权重，并在本地、端侧或自建环境部署才能用的模型
- 权益主体是「可下载的权重」，即使顺便提到某家也许能跑，但本条并不是在记一个现成托管接口
- 需自行安装的本地 / 自托管网关（自备上游 Key）
- 主要用于自己部署模型的 GPU / Notebook / 云主机算力（不是现成推理 API）
- 纯本地桌面或浏览器内置模型（推理跑在用户电脑上）

**边界**

- 同一条如果主要在记开源权重，但确实同时写了官方已提供的托管 API，且免费条款是针对该 API：不要当权重收录，只保留托管接口那部分。
- 不要因为摘要里出现「权重」「self-host」字样就排除真正的托管 API（例如 OpenRouter 免费模型）。
- 改写后如果没有可靠的零费用 / 免费档托管接口，整条不要写入。
- `/agent/` 分区里现成在线或带接口的 Agent 产品可收录；只是开源 Agent 权重要自己部署的不要收录。
- `data/vps/` 不是模型 Provider 账本，本规则不用于 VPS 页。

扫描时若候选的 id 已在下方删除列表中，或明显属于开源权重 / 自部署，不要再次写入 `data/provider/items/` 或 `data/agent/items/`。这些 id 也保留在 `seen-ids.json` 中，避免重复扫描再次入库。算力额度写入 `data/compute/items/`，不要写回模型或 Agent 目录。

## 本轮改写后保留的条目（托管接口）

- `prismml-bonsai2-darkbloom-250m-tokens-20261016` — 只保留 Darkbloom 前 100 名 2.5 亿免费 token，不再把开源权重下载当主权益。
- `vllm-sr-d3-turbo-free-decision-api-20261020` — 只保留 decision.vllm-sr.ai 免注册免费 Decision API。

## 本轮删除的条目

被删全文（含 `deletion_reason`）见 `_removed-non-hosted-20261201.json`。

### 开源权重 / 需自建部署（68）

- `liquid-d1-open-decision-models-20261009` — Liquid AI 开源 d1 决策模型：d1-3B / d1-omni-600M 权重可下
  - 原因：主记录是开源决策模型权重；仅提到 HF Space 演示。Liquid Console $2 额度已有独立条目 liquid-console-2usd-free-credit-d1-20261023。
- `vllm-sr-decision-30-open-20261012` — vLLM Semantic Router：Decision 3.0 开源决策模型族（Apache-2.0）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `jetbrains-mellum21-open-weights-20261012` — JetBrains Mellum2.1：12B MoE 开源编码代理模型（Apache-2.0）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `google-embeddinggemma2-foresight-free-20261012` — Google EmbeddingGemma 2：开源多模态嵌入 + Foresight Mac 免费离线笔记
  - 原因：开源嵌入权重，配套 Foresight 是需在 Apple Silicon Mac 本机安装的离线应用，不是云端托管接口。
- `artex-coder-7b-open-20261012` — Artex Coder 7B：开源精简编码模型（Apache-2.0）+ 官网免费试用
  - 原因：主记录是开源权重；官网在线试用经第三方 Surplus API，条目写明无托管 API 额度承诺，改写后没有可靠的零费用托管接口。
- `cloudflare-clef-open-decision-20261012` — Cloudflare Clef：开源决策模型 + Workers AI 托管（Apache-2.0）
  - 原因：主记录是开源权重；Workers AI 托管可走平台免费 Neurons，但该免费档已有独立条目 cloudflare-workers-ai-free-10k-neurons-daily-20261018，本条没有针对 Clef 的额外零费用接口。
- `udgamlabs-chitra-tiny-open-image-20261013` — Chitra Tiny：212M 开源文生图模型（Apache-2.0），官网免登录免费试用
  - 原因：主记录是开源文生图权重；官网/HF Space 免登录演示不算已核清条款的托管 API 或额度。
- `fish-audio-drama3-open-weights-20261014` — Fish Audio Drama 3：开源权重 TTS 模型（年收入 50 万美元以下可免费商用）
  - 原因：主记录是开源 TTS 权重；条目写明托管服务需单独授权，官方 API 发布福利为折扣而非免费。
- `liquid-lfm25-24b-a2b-open-weights-20261014` — Liquid AI LFM2.5-24B-A2B：开源权重本地 MoE（年收入约 1000 万美元以下可免费商用）+ Console 送 $2
  - 原因：主记录是开源权重与本地 MoE；其中 Liquid Console $2 API 试用额度已有独立条目 liquid-console-2usd-free-credit-d1-20261023，改写会重复，故整条删除。
- `ling-3.1-flash-mit-open-weights-20261015` — 蚂蚁百灵 Ling-3.1-flash：MIT 开源权重（HF / 魔搭可下）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `stepfun-step5-preview-open-weights-20261015` — 阶跃星辰 Step 5 Preview：开源权重上线（HF / 魔搭可下）
  - 原因：主记录是开源权重与自托管；条目写明此前 OpenRouter/Cline 等限时免费 API 窗口已过。
- `openbmb-minicpm-v47-open-weights-20261015` — 面壁 MiniCPM-V 4.7：35B-A3B 端侧多模态开源权重（Apache-2.0）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `bfl-flux3-image-klein-open-weights-20261015` — Black Forest Labs：FLUX 3 Image Klein 开源权重（5.6B，消费级 GPU 可跑）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `meta-muse-spark-open-weights-20261016` — Meta Muse Spark Open：816B 开放权重多模态模型，可免费下载（Muse Model License）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `zellige-tessera-27b-b-cjk-open-weights-20261016` — Zellige Tessera-27B-B-CJK：开源编码 Agent 模型，思考 token 约减半（Apache-2.0）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tether-qvac-transcribepsy-open-weights-20261016` — Tether QVAC TranscribePsy：254M 端侧多语 ASR 开源权重（Apache-2.0）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `reflection-beam-501b-open-weights-20261016` — Reflection Beam 1.0：501B MoE 开源权重（Apache-2.0，1M 上下文）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `deepseek-v41-flash-1017-mit-open-weights-20261017` — DeepSeek V4.1-Flash-1017：MIT 开源权重免费下载（官网/App/API 同步换新）
  - 原因：主记录是 MIT 开源权重；条目写明官方托管 API 仍按原价收费，不是免费托管接口。
- `moss-image-open-weights-apache2-20261019` — MOSS-Image 开源：5B 文生图模型（Base + SFT）Apache 2.0 权重免费下载，HF Space 可免费试用
  - 原因：主记录是开源权重；HF Space 在线试玩不是已核清条款的托管 API 或额度。
- `mistral-timestral-open-weights-20261019` — Mistral Timestral 开源：时间序列预测基础模型（5M–209M 四档）权重免费下载，CPU 可跑
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `nvidia-nemotron35-bolt-74b-a9b-open-weights-20261019` — NVIDIA Nemotron 3.5 Bolt 74B-A9B 开源：2-bit 原生量化塞进 24GB 显存，本地免费跑多模态 Agent 模型
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `internscience-mlexpert-35b-moe-open-weights-20261019` — InternScience MLExpert 开源：35B MoE 自动机器学习工程 Agent 模型，Apache 2.0 权重免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `memtensor-memt1-open-weights-20261020` — 记忆张量 MemT 1.0 开源：记忆原生大模型 Flash（288B）/ Nano（36B）权重免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `inclusionai-ming3-speech-5-models-mit-open-weights-20261020` — 蚂蚁百灵 Ming-3.0 语音模型开源：TTS / 音频理解 / ASR 共 5 个，MIT 许可免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `gradium-phonon-tts-open-source-20261020` — Gradium 开源 Phonon 端侧 TTS 模型，Phonon-31m 以 Apache 2.0 免费商用
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `ornith-1.5-122b-open-weights-mit-20261020` — Ornith 开源 Ornith-1.5-122B，MIT 许可免费下载，已上 Ollama
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `bria-fibo-2-open-weights-20261020` — Bria 发布 Fibo 2.0 图像生成/编辑模型，开放权重可在 Hugging Face 下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `krafton-raon-1-mini-preview-open-weights-20261021` — KRAFTON Raon-1 mini 预览版开放权重（Apache 2.0，可商用），Playground 限时免费
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `xhtoken-spark-x26-4b-open-weights-20261021` — 讯飞星火 Spark-X2.6-4B 开源：4B 端侧 Agent 模型，Apache 2.0 免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tess-45-27b-qwen38-coding-agent-open-weights-20261021` — Tess-4.5-27B 开源：基于 Qwen3.8-27B 的编码 Agent 微调，Apache 2.0
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `fastvideo-fasth3-omni-open-weights-20261021` — FastH3-Omni 开放权重：基于 MiniMax H3 的音画同步视频生成，RTX 5090 可本地跑
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `recursive-flint-open-weights-free-20261022` — Flint：Recursive 开源 40B MoE 本地编程模型，权重免费下载，OpenCode / Pi 可免费试
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `minimax-m31-flash-open-weights-20261024` — MiniMax M3.1 Flash（原 Space Bunny）开放权重：428B MoE 可在 Hugging Face 免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tencent-hy-nomas-open-weights-20261024` — 腾讯混元开源交互式视频世界模型 Hy-Nomas（Apache-2.0，可免费商用）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `hi3d-v1-open-source-3d-model-20261025` — Hi3D V1.0 开源：图片引导的高精度 3D 几何模型，权重可免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `nanbeige43-33b-open-weights-20261026` — Nanbeige4.3-33B 开源：主打 Agent 编程的 33B 模型，Apache 2.0 免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `huggingfacebio-carbon-x-open-weights-20261026` — Carbon-X 开放权重：14.8B DNA+文本聊天模型，Apache 2.0 免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `iquest-q1-320b-moe-open-weights-20261026` — IQuest-Q1 开放权重：320B MoE（15B 激活）Agent 编程模型，免费下载
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tencent-hy-simulmt-open-weights-20261027` — 腾讯混元开源中英实时同传模型 Hy-SimulMT（30B-A3B，Apache-2.0 可免费商用）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `liquid-lfm3-open-weights-20261027` — Liquid AI 发布 LFM3 系列开源权重（1.7B 文本 / 2B 视觉·音频·全模态）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `longcat-25-mit-open-weights-20261111` — 美团 LongCat-2.5 开源权重（MIT，1.6T 总参 / 约 48B 激活，原生多模态，另有 W4A4 版）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `minimax-h3-image-open-weights-20261111` — MiniMax-H3-Image 开放权重（33.1B 生图 / 改图，约 16MP 输出，MiniMax 社区许可）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `zyphra-zonos3-mini-tts-apache-open-weights-20261111` — Zyphra ZONOS3-Mini 开源 TTS（Apache 2.0，100M 激活参数，43 种语言、声音克隆，可在浏览器本地跑）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `ifm-pan2-open-world-model-apache-20261111` — MBZUAI IFM PAN 2 开源世界模型（Apache 2.0，29B 扩散模型，按文字动作生成最长 20 秒视频）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `nvidia-alpamayo2-edge-open-weights-20261111` — NVIDIA Alpamayo 2 Edge 开放权重（2B 自动驾驶视觉-语言-动作模型，输出轨迹 + 因果解释）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tencent-hy4-flash-open-weights-20261119` — 腾讯 Hy4 flash 开源权重上线（HF / ModelScope / GitCode）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `reson8-rumble-2-flash-open-weights-20261119` — Reson8 Rumble-2-Flash：Apache 2.0 开源语音识别权重
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `cloudflare-clairic-open-weights-20261120` — Cloudflare Clairic / Clairic-flash：开源权重上线（HF Apache-2.0），并接入 Workers AI
  - 原因：主记录是开源权重。Workers AI 端点按量计费（条目写明至 2026-12-01 的促销价之后恢复为每百万输入 $0.24），仅可使用已有 Neurons 免费档；该免费档已有独立条目，不等于本条新赠额度。
- `tencent-hy4-flagship-open-weights-20261121` — 腾讯混元 Hy4 旗舰开源权重上线（770B/49B 激活，1M 上下文）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `thinkingmachines-inkling-2-mini-open-weights-20261122` — Thinking Machines Inkling 2 Mini：Apache 2.0 开源权重上线（约 26.4B/3.4B 激活，1M 上下文）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `inclusionai-lingsante-31-flash-open-weights-20261123` — 蚂蚁百灵 LingSante-3.1-flash：MIT 开源权重上线（560B/25B 激活，1M 上下文，医疗 MoE）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `sarvam-105b-1711-open-weights-20261123` — Sarvam-105B-1711：Apache 2.0 开源权重新 checkpoint 上线（BF16 / NVFP4）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `inclusionai-lingsante-31-air-vl-open-weights-20261124` — 蚂蚁百灵 LingSante-3.1-air-VL：MIT 开源权重上线（124B/5.5B 激活，多模态医疗 MoE）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `aleph-alpha-kolibri-1.1-open-weights-20261124` — Aleph Alpha Kolibri 1.1：Apache 2.0 开源权重要新版上线（75B/3B 激活，1M 上下文）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `llamaindex-ocria-nano-1-open-weights-20261124` — LlamaIndex OCRia-nano-1：开源权重上线（8.1M 参数 CPU 文档解析，修改版 Open RAIL-M 许可）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tencent-omnievie-4b-open-weights-20261125` — 腾讯 OmniEVIE-4B：Apache-2.0 开源权重上线（4.54B 统一多模态检索）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `baidu-ernie-55-flash-preview-open-weights-20261125` — 百度文心 ERNIE 5.5 Flash Preview：Apache-2.0 开源权重上线（280B/14B 激活，1M 上下文）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `inclusionai-ling-32-air-open-weights-20261125` — 蚂蚁百灵 Ling-3.2-air：MIT 开源权重上线（原生多模态）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `tencent-hy-mt3-open-weights-20261125` — 腾讯混元 Hy-MT3：Apache-2.0 开源翻译模型上线（1.8B / 7B / 30B-A3B）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `nvidia-nemotron-labs-image-30b-a3b-open-weights-20261126` — NVIDIA Nemotron-Labs-Image-30B-A3B：开源权重上线（文生图 MoE，30B/3B 激活，非商业研究评估许可）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `robbyant-lingbot-map-v2-navi-open-weights-20261126` — 蚂蚁灵波 LingBot-Map 2.0 与 LingBot-Navi：开源权重上线（Map 为 CC BY-NC 4.0，Navi 为 Apache-2.0）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `sber-gigachat4-open-weights-20261127` — Sber GigaChat 4：开源权重上线（708B-A41B 为 MIT；37B-A4B 为个人非商用许可，约 1M 上下文）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `sber-gigaam-v4-open-weights-20261126` — Sber GigaAM-v4：开源语音转写权重上线（MIT，俄/英；约 238M 参数）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `xingchen-xing41-preview-open-weights-apache-20261125` — 星尘 Xing4.1-Preview：Apache-2.0 开源权重上线（Hugging Face 仓库公开、未 gated）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `phai-a1-m1-open-weights-20261125` — 范式智能 Phai-A1 / Phai-M1：开源权重上线（A1 为 Apache-2.0；M1 沿用 LTX-2.x 社区许可）
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `mistral-clipstral-multimodal-embed-open-weights-20261130` — Mistral Multimodal Embed（Clipstral）：1.24B 开源权重多模态嵌入模型，Apache-2.0
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `baidu-ernie-unlimited-svg-open-weights-20261201` — 百度文心 Unlimited SVG：开源权重上线（MIT），图像转可编辑 SVG
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。
- `allenai-olmicro-open-weights-20261130` — Ai2 Olmicro：275M–2.7B 开源权重混合基座模型套件（Apache-2.0），含中间检查点
  - 原因：记录的权益主体是可下载的开源权重（Hugging Face / ModelScope / GitCode 或官网仓库），需要用户自行下载并在本地或自建环境部署，不是直接可调用的模型托管接口；条目中也没有可靠的零费用/免费档托管 API 可改写保留。

### 本地应用、自托管网关、或用于自部署的算力 / 云主机（14）

- `omniroute-free-gateway-20261009` — OmniRoute：把多家免费额度收成一条 OpenAI 兼容本地网关
  - 原因：开源本地网关，需本机安装并自备各上游账号/密钥，不是现成的托管推理接口。
- `atomic-agent-desktop-local-free-20261008` — Atomic Agent Desktop：本地优先免费开源 Agent（Qwen / Gemma / Llama）
  - 原因：本地优先桌面 Agent，使用本机模型（llama.cpp 等），不是云端托管接口。
- `freellmapi-free-gateway-20261012` — FreeLLMAPI：34 家免费 Provider 聚合成一条 OpenAI 兼容本地网关
  - 原因：开源自托管网关，需本机安装（Docker）并自行填入各家 API Key，不是现成托管接口。
- `free-claude-code-gateway-20261012` — Free Claude Code：约 61 家 Provider / 13 亿+ 免费 token 月聚合，接 11 个编码 Agent
  - 原因：开源代理/目录，需自行安装并自备各上游 Key 或本地模型，不是现成托管接口。
- `hf-llama-windows-free-local-llamacpp-tray-20261018` — Hugging Face Llama Windows：免费开源的 Windows 11 托盘应用，一键下载并本地运行开源模型
  - 原因：Windows 托盘应用，用于一键下载 GGUF 并在本机用 llama.cpp 运行，不是托管接口。
- `apple-macos27-fm-cli-free-local-model-20261021` — macOS 27 自带 fm 命令：苹果端侧大模型免费本地调用，还能起 OpenAI 兼容接口
  - 原因：macOS 系统预装的端侧模型本地命令/本地接口，推理在本机，不是云端托管服务。
- `google-colab-free-tier-gpu-20261025` — Google Colab 免费档：浏览器里直接跑 Jupyter，可蹭 T4 GPU
  - 原因：Notebook 免费算力，用于自己写代码、自己部署或跑模型，不是现成的模型托管 API。
- `thunder-compute-us-students-20usd-gpu-20261027` — Thunder Compute 美国大学生：$20 免费 GPU 额度（A6000 / L40）
  - 原因：GPU 云主机算力额度，用于自己部署和跑模型，不是现成的模型托管 API。
- `opera-webai-local-free-api-20261027` — Opera WebAI 早期预览：浏览器内置本地模型，网页/扩展可免费调用 Prompt、Decision、Embeddings API
  - 原因：Opera 浏览器内置本地推理，模型跑在用户电脑上，不是云端托管服务。
- `modelscope-amd-100h-gpu-notebook-20261111` — 魔搭 ModelScope × AMD：注册开发者计划送 100 小时 192G 显存 GPU Notebook
  - 原因：魔搭 Notebook GPU 算力，条目写明适合免费自部署开源模型，不是现成托管接口。
- `amd-ai-developer-program-100usd-devcloud-credit-20261111` — AMD AI Developer Program：免费入会可申请 $100 AMD Developer Cloud 额度（MI300X 192GB GPU，需审核）
  - 原因：AMD Developer Cloud 的 GPU 云主机额度，条目写明是算力、需自己部署，不是现成模型 API Key。
- `cloady-free-tier-cloud-hosting-20261122` — Cloady 免费档：0.5 vCPU / 1GB 云主机，每月 10GB 流量 + 100 万请求，免信用卡
  - 原因：通用云主机免费档（可部署 WordPress/Docker 等），不是模型托管/推理服务。
- `nod-by-n8n-free-open-source-agent-20261122` — Nod by n8n：免费开源个人 agent，在自己电脑上跑
  - 原因：开源桌面 Agent，在用户自己电脑上跑，模型费用自付或接本地 Ollama，不是托管模型接口。
- `nandai-destiny-free-plan-mac-local-20261130` — Destiny by Nandai：免费档 $0、免绑卡；免登录可下本地模型 Destiny Swift，免费登录解锁更多本地模型
  - 原因：仅适用于 Apple Silicon Mac 的本地应用免费档，条目写明不是托管 API 赠额。
