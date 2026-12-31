# 小滕风格模板 6.5 — Agent 执行总契约（Codex / Antigravity / Claude 通用）

本文件是 `xiaoteng-style-template-6-5` 的顶层 Agent 契约。完整细则与步骤见 [SKILL.md](SKILL.md) 及 `references/` 下 5 份专项手册。

**安装、部署或更新时**，只装 `xiaoteng-style-template-6-5`。字幕 3.0 已内置，不安装独立字幕 Skill。Remotion 插件由学员在 Codex 插件中心安装，不代装或更新插件。请在目标电脑执行[本地依赖安装清单](references/跨工具运行指南_Codex.md)，先补齐系统工具，再在安装目录运行 `npm run setup:whisper`，一次准备运行包、字体、渲染浏览器、Whisper.cpp 和多语言 small 模型。报告安装结果和缺项后停止，不建视频工程、不运行测试、不转写或渲染。以下制作步骤仅在收到当期口播素材后执行。

## 制作规则

1. **单音频即入口**：收到用户 1 个口播音频或视频文件即直接开工，不要求用户补交文案稿、SRT、时间轴或额外提示词。自动拟定中文主题，字幕校对后直接继续制作，最终一起交付同名的 SRT 字幕与带字幕的 MP4。
2. **单期工程放在 Skill 外**：收到当期素材后，用 `node <SKILL_ROOT>/scripts/create-project.mjs <PROJECT_ROOT>` 建立独立工程，在当期目录运行 `npm run setup` 与 `npm run captions`。
3. **先转时间码，再按台词匹配画面**。收到口播先执行 `npm run captions`，用内置字幕 3.0 输出 SRT、逐词时间轴和视频对齐信息。三份文件齐全后再校对同音词和违禁词，按实际句词选镜。用句词编号编排分镜与动效，运行 `npm run align` 后依据 `work/shot-timing.json` 逐幕匹配素材。不得自行估算时间、删停顿或换用其他音轨。交付前核对头、中、尾和易错词。
4. **五材质杂志级视觉体系**：严格交替运用 `ivory`（暖象牙纸）、`bronze`（烟熏古铜）、`jade`（孔雀翡翠）、`obsidian`（暖炭黑曜石）、`vermilion`（朱砂漆红）；严禁全片堆砌灰蓝暗框；严禁连续 3 幕使用同一种深色材质。
5. **前 1 分钟快节奏微节拍 ＋ 电影级片头大标题**：开场 0–10 秒必须用 `openingHook` 的 `titleBeats` 编排 2–4 拍居中电影级无框片头大标题（拉丝金线菱形眉标 ＋ 超大江城律动宋拉幕大字 ＋ 展开香槟金细线 ＋ 可选 4px 建筑竖棱铭牌或砸落印章），**严禁在片头使用小的椭圆药丸文本框**；前 60 秒每 2–4 秒必须有紧扣台词的视觉推进（严禁画面干等台词超过 5 秒），首帧 6 帧内必出前景标题。
6. **曲线与数据必须无框或紧致**：优先调用 20 款声明式模块中的无框 3D 柱图、无框棱镜光带、无框激光底线、无框黄铜天平与 248px 底角曲线 HUD，严禁把曲线装进巨型暗盒。
7. **MG、文字和配图讲解，实景辅助**。先用图表、标题和重点生图标注讲清台词。开篇、段落转折选用稳定清晰的城市航拍或建筑运镜，无固定占比，禁用随手拍。按[取材指南](references/字幕3.0与素材取材指南.md)执行 `npm run align`，读取 `work/media-tasks.json`，制作配图、标注后对轨。执行 `npm run fetch:media`，看 `work/media-contact-sheet.jpg` 和 `work/media-motion.mp4`，合格后执行 `npm run media:approve`。
8. **17 类抓耳实录音效 + 5 阶配乐**：按 `references/音效与混音手册.md` 编排 `audio.sfxEvents` 与 `audio.bgmStages`，运行 `npm run build:audio` 自动混音。
9. **强制质检闭环**：渲染前必须依次通过 `npm run typecheck` → `npm run plan:check` → `npm run stills`（抽查最多8帧，目检 `preview/00_全片审片总览.jpg` 无排版错误即可；全量加 `--all`）→ `npm run render`（自动完成 `-14 LUFS / ≤ -1.0 dBFS` 广播级母带封装与 `ffprobe + ebur128` 验收）。
10. **无个人 ID 与无卡通形象纯杂志布局**：`src/episode.json` 中默认不写入个人账号 ID（`brand.name` 留空，仅填主题 `openingBadge` 与收尾 `tagline`）；`hostMagazineCard` 与 `ivoryMagazineOutro` 统一采用无卡通形象、双栏齐平的纯杂志编辑构图。
