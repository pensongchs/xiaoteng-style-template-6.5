#!/usr/bin/env node
/**
 * 小滕风格模板 6.5 · 单音频一键入口（深度融合《时间码字幕生成工具 3.0》）
 * -------------------------------------------------------------------------
 * 学员只需提供 1 个音频或视频文件即可自动完成：
 * 1. 调用内置字幕 3.0 引擎（Whisper.cpp 1.5.5 DTW + 停顿边缘修正），输出：
 *    - subtitles/{主题}_自动时间码字幕.srt
 *    - subtitles/{主题}_自动动效时间轴.json
 *    - subtitles/{主题}_视频对齐信息.json
 *    - 可选 --zip：同步导出剪映可用的《时间码字幕包.zip》
 * 2. 0ms 原位提取 48kHz 立体声 public/audio/voiceover.wav（绝不裁切静音、零漂移）
 * 3. 计算逐帧人声 RMS 响度包络 work/voice-levels.json（驱动底部字幕音浪图标）
 * 4. 生成 work/captions-draft.json（自动去标点空格断句 + 关键词候选 + 需复核同音词清单 + 停顿分幕参考）
 *
 * 用法：
 *   npm run captions -- "/完整路径/口播音频.mp3" "当期中文主题" [--fps 30] [--zip] [--audio-stream 流编号]
 */
import fs from 'node:fs';
import {resolveWhisper} from './whisper.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {indexTiming, readTiming, extractVoice, computeVoiceLevels} from './sync.mjs';
import {transcribe} from '../tools/subtitle3/pipeline.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseCli(argv) {
  const pos = [];
  let fps = 30, streamIndex = null;
  let zip = false;
  let autoInstallWhisper = true;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fps') fps = Number(argv[++i]);
    else if (a === '--audio-stream') {
      if (!/^\d+$/.test(argv[++i])) throw new Error('--audio-stream 需要非负整数流编号');
      streamIndex = Number(argv[i]);
    } else if (a === '--zip') zip = true;
    else if (a === '--no-install-whisper') autoInstallWhisper = false;
    else if (a === '--auto-install-whisper') autoInstallWhisper = true;
    else if (a.startsWith('--')) throw new Error('未知参数：' + a);
    else pos.push(a);
  }
  if (fps !== 30) throw new Error('6.5 输出固定 30fps，源视频无需转帧。');
  if (!pos[0]) {
    console.error('用法：npm run captions -- "/完整路径/音频或视频.mp3" "当期中文主题" [--fps 30] [--zip] [--audio-stream 流编号]');
    process.exit(1);
  }
  return {
    inputPath: path.resolve(pos[0]),
    theme: pos[1] || '本期口播视频',
    fps, streamIndex,
    zip,
    autoInstallWhisper,
  };
}

function cleanNoPunctuation(text) {
  return text
    .replace(/[，,、；;：:!?。！？…—《》“”"'（）()【】\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function suggestKeywords(cleanText) {
  const nums = cleanText.match(/[+-]?\d+(?:\.\d+)?[%万亿元年个月倍套成]?/g) ?? [];
  const pieces = cleanText.split(' ').filter((p) => p.length >= 2 && p.length <= 6);
  const out = [];
  for (const n of nums) {
    if (out.length < 2 && n.length >= 2 && !out.includes(n)) out.push(n);
  }
  for (const p of pieces) {
    if (out.length < 2 && p.length >= 2 && p.length <= 5 && !out.some((x) => p.includes(x) || x.includes(p))) {
      out.push(p);
    }
  }
  return out.slice(0, 2);
}

async function main() {
  const opts = parseCli(process.argv.slice(2));
  if (!fs.existsSync(opts.inputPath)) {
    throw new Error(`找不到输入音视频文件：${opts.inputPath}`);
  }

  console.log(`=== 小滕风格模板 6.5 · 字幕 3.0 单音频对轨 ===`);

  const subDir = path.join(rootDir, 'subtitles');
  const workDir = path.join(rootDir, 'work');
  fs.mkdirSync(subDir, {recursive: true});
  fs.mkdirSync(workDir, {recursive: true});

  // 新一轮转写中断时，禁止沿用上一次的时间码。
  fs.writeFileSync(path.join(workDir, 'sync.json'), JSON.stringify({pending: true}));
  const result = transcribe({
    ...await resolveWhisper(rootDir, opts.autoInstallWhisper),
    streamIndex: opts.streamIndex,
    inputPath: opts.inputPath,
    name: opts.theme,
    outputDir: subDir,
    fps: opts.fps,
    zip: opts.zip,
  });

  const {manifest} = result;
  const totalFrames = manifest.composition.durationInFrames;
  const durationSeconds = manifest.source.durationSeconds;

  const voiceWav = path.join(rootDir, 'public/audio/voiceover.wav');
  console.log(`→ 提取 0ms 精确对齐原声轨道 (${durationSeconds.toFixed(2)}s / ${totalFrames} 帧 @ ${opts.fps}fps)...`);
  extractVoice(opts.inputPath, manifest.source, voiceWav);
  const sync = indexTiming(result.files, voiceWav);
  const {timeline} = readTiming(rootDir, sync);

  console.log('→ 计算逐帧 RMS 声波包络（驱动底部字幕音浪图标）...');
  const voiceLevels = computeVoiceLevels(voiceWav, opts.fps, totalFrames);
  fs.writeFileSync(path.join(workDir, 'voice-levels.json'), JSON.stringify(voiceLevels));

  const captionsDraft = timeline.map((c, idx) => {
    const clean = cleanNoPunctuation(c.text);
    return {
      id: idx + 1,
      startFrame: c.startFrame,
      endFrame: c.endFrame,
      startSec: Number((c.startMs / 1000).toFixed(2)),
      endSec: Number((c.endMs / 1000).toFixed(2)),
      rawText: c.text,
      cue: '@' + (idx + 1),
      tokens: (c.tokens ?? []).map((t, i) => ({cue: '@' + (idx + 1) + '.' + (i + 1), text: t.text, startFrame: t.startFrame})),
      text: clean,
      hl: suggestKeywords(clean),
    };
  });

  const longGaps = (manifest.gaps ?? [])
    .filter((g) => g.endMs - g.startMs >= 450)
    .map((g) => ({
      startSec: Number((g.startMs / 1000).toFixed(2)),
      endSec: Number((g.endMs / 1000).toFixed(2)),
      midFrame: Math.round(((g.startMs + g.endMs) / 2) * opts.fps / 1000),
      durationMs: g.endMs - g.startMs,
    }));

  const draftSummary = {
    theme: opts.theme, voiceHash: sync.voiceHash,
    fps: opts.fps,
    totalFrames,
    durationSeconds: Number(durationSeconds.toFixed(3)),
    voiceoverSrc: 'audio/voiceover.wav',
    captionCount: captionsDraft.length,
    reviewTokensCount: manifest.alignment.review.length,
    suggestedActPauses: longGaps,
    captions: captionsDraft,
  };

  fs.writeFileSync(path.join(workDir, 'captions-draft.json'), JSON.stringify(draftSummary, null, 2));

  fs.writeFileSync(path.join(workDir, 'sync.json'), JSON.stringify(sync, null, 2));

  console.log('\n✓ 字幕 3.0 对轨与原声准备全部完成！');
  console.log(`  - 原声轨道：public/audio/voiceover.wav (${durationSeconds.toFixed(2)}s, ${totalFrames} 帧)`);
  console.log(`  - 字幕草稿：work/captions-draft.json (${captionsDraft.length} 句，请人工/AI 校对同音错字与违禁词)`);
  console.log(`  - 音浪包络：work/voice-levels.json (${voiceLevels.length} 帧)`);
  console.log('下一步：由 AI 根据 work/captions-draft.json 校对文案、用句词编号编排 src/episode.json，运行 npm run align。');
}

main().catch((err) => {
  console.error('✗ 准备阶段失败:', err.message);
  process.exit(1);
});
