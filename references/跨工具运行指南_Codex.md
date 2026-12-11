# 跨工具运行指南（OpenAI Codex CLI / Antigravity / macOS & Windows）

本模板为跨平台、跨 Agent 标准设计，不含任何开发者本机绝对路径，可在 **OpenAI Codex CLI**、**Google Antigravity**、**Claude Code** 及 **DeepSeek Harness** 中开箱即用。

---

## 一、环境前置要求

| 依赖 | 最低版本 | 安装命令（如尚未安装） |
|---|---|---|
| **Node.js** | `>= 20.18`（推荐 `22.x`） | macOS: `brew install node` ｜ Windows: `winget install OpenJS.NodeJS.LTS` |
| **FFmpeg & FFprobe** | `>= 5.0` | macOS: `brew install ffmpeg` ｜ Windows: `winget install Gyan.FFmpeg` |
| **Python 3**（可选） | `>= 3.9` | 仅在使用 `--zip` 打包剪映字幕包时需要（macOS 自带） |
| **Whisper.cpp 1.5.5 + small** | 自动安装 | 首次运行 `npm run setup:whisper` 或 `npm run prepare` 自动下载至 `~/.cache/xiaoteng-template-6-5/whisper.cpp/` |

---

## 二、在 OpenAI Codex CLI 中安装与使用

### 1. 安装 Skill
将本仓库克隆到 Codex 的 Skills 目录：
```bash
git clone https://github.com/pensongchs/xiaoteng-style-template-6.5.git ~/.codex/skills/xiaoteng-style-template-6-5
```
Codex 会自动识别根目录的 `SKILL.md`、`AGENTS.md` 以及 `agents/openai.yaml`（显示名：`小滕风格模板6.5`）。

### 2. 一句话单音频出片
在 Codex 对话中直接拖入你的口播音频文件（`.mp3` / `.wav` / `.mp4`），输入：
```text
使用 $xiaoteng-style-template-6-5 帮我把这段音频做成完整 1080p 科普成片，工程建在 ./episodes/本期主题
```
Codex 将自动依次完成：
1. `node ~/.codex/skills/xiaoteng-style-template-6-5/scripts/create-project.mjs ./episodes/本期主题`
2. `cd ./episodes/本期主题 && npm run setup`（若本机存在 `~/.codex/shared-node-dependencies/ensure.mjs` 会自动复用共享依赖；同时自动下载并 SHA256 校验 4 款免费商用字体）
3. `npm run prepare -- "<你的音频绝对路径>" "当期中文主题"`（自动跑通内置字幕 3.0 对轨、提取 0ms 原声与音浪包络）
4. 自动阅读 `work/captions-draft.json`，校对同音字与合规词，按五材质交替与前 60 秒 2–4 秒微节拍编写 `src/episode.json`
5. 编写 `work/media-plan.json` 并运行 `npm run fetch:media` 现搜现下 100% 正放实景视频（有 ImageGen 时自动生成关键写实配图），目检 `work/media-contact-sheet.jpg`
6. 运行 `npm run build:audio` 合成 17 类抓耳实录音效＋5 阶录音室配乐底床
7. 运行 `npm run typecheck && npm run plan:check && npm run stills`，目检 `preview/` 确认零瑕疵
8. 运行 `npm run render` 输出 `-14 LUFS / ≤ -1.0 dBFS` 广播级 1080p 成片！

---

## 三、在 Antigravity / 其他兼容 Agent 中使用

将仓库放入 `.agents/skills/xiaoteng-style-template-6-5` 或用户 Skills 目录后，流程与上方 8 步完全一致。

---

## 四、常见问题排查

1. **`prepare` 提示缺少 Whisper.cpp 或编译慢**：
   - 运行 `npm run setup:whisper` 自动安装；
   - 若本机已安装过《时间码字幕生成工具 3.0》或 Homebrew `whisper-cpp`，直接设置环境变量即可秒复用：
     ```bash
     export WHISPER_BIN="/你的路径/whisper.cpp/main"
     export WHISPER_MODEL="/你的路径/whisper.cpp/ggml-small.bin"
     ```
2. **Windows 下 Remotion 浏览器报错**：
   - 确保使用 **64 位 Node.js (x64)**；如本机已有 Chrome/Edge，可通过 `REMOTION_BROWSER_EXECUTABLE` 指定浏览器路径。
3. **字体下载超时（网络受限环境）**：
   - 将 4 款免费商用字体（`HealthReg.ttf`、`HealthBold.ttf`、`PHBlack.woff2`、`JCSong.ttf`）放入 `~/.cache/xiaoteng-template-6-5/fonts/` 或工程 `public/fonts/`，`setup.mjs` 会自动跳过下载直接校验放行。
4. **先验证环境是否能正常出片（不提供音频）**：
   ```bash
   npm run setup
   npm run build:audio
   npm run plan:check -- --allow-demo
   npm run stills
   npm run render -- --allow-demo
   ```
   上述命令会在 1 分钟内输出 18 秒安装验证样片，确认字体、图表、17 类音效与广播限幅全链路正常！
