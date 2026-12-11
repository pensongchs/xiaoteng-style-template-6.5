# 1 分钟快速上手（小滕风格模板 6.5）

## 方式 A：交给 Codex / Antigravity 全自动成片（推荐）

1. 克隆仓库到你的 Skills 目录（例如 Codex 为 `~/.codex/skills/xiaoteng-style-template-6-5`）。
2. 打开新对话，直接发送你的 **1 个口播音频（或视频）文件**，说：
   > 用 `$xiaoteng-style-template-6-5` 把这段音频做成 1080p 科普成片。
3. AI 会自动建项 → 跑内置字幕 3.0 对轨 → 校对文字 → 按五材质与 20 款模块编写 `src/episode.json` → 现搜现下正放实景 → 合成 17 类抓耳音效与 5 阶配乐 → 抽帧审片 → 渲染输出 `-14 LUFS` 成片。

## 方式 B：命令行手动验证模板安装

```bash
# 1. 在独立工作目录创建工程（不要在 Skill 仓库内直接渲染）
node scripts/create-project.mjs ../my-episode-01
cd ../my-episode-01

# 2. 一键安装依赖与 4 款免费商用字体
npm run setup

# 3. 验证内置 18 秒多材质演示样片（含实录音效与母带限幅）
npm run build:audio
npm run plan:check -- --allow-demo
npm run stills
npm run render -- --allow-demo

# 4. 换入你的真实口播音频开工！
npm run prepare -- "/绝对路径/你的口播.mp3" "当期中文主题"
```

更多细节请阅读 [SKILL.md](SKILL.md) 与 `references/` 下的 5 份专项手册。
