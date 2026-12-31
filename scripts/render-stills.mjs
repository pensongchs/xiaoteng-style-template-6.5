#!/usr/bin/env node
/**
 * 小滕风格模板 6.5 · 关键帧抽查生成器 (npm run stills)
 * 默认抽查：片头幕、带标注的幕、均匀分布的中间幕、片尾幕，最多 8 帧，
 * 并行渲染，只查排版错误（遮挡、溢出、裁切）。
 * 全量逐幕审片：npm run stills -- --all
 */
import {alignEpisode, readTiming} from './sync.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const ep = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/episode.json'), 'utf8'));
if (!ep.isDemo) alignEpisode(ep, readTiming(rootDir));
const outDir = path.join(rootDir, 'preview');
fs.rmSync(outDir, {recursive: true, force: true});
fs.mkdirSync(outDir, {recursive: true});

const all = process.argv.includes('--all');
const MAX_SAMPLES = 8;

function pickScenes(scenes) {
  if (all || scenes.length <= MAX_SAMPLES) return scenes.map((_, i) => i);
  const picked = new Set([0, scenes.length - 1]);
  scenes.forEach((s, i) => {
    if ((s.props?.callouts ?? []).length && picked.size < MAX_SAMPLES) picked.add(i);
  });
  for (let k = 1; picked.size < MAX_SAMPLES && k < scenes.length; k++) {
    picked.add(Math.round((k * (scenes.length - 1)) / MAX_SAMPLES));
  }
  return [...picked].sort((a, b) => a - b);
}

async function main() {
  console.log('正在打包 Remotion 工程以输出审片关键帧...');
  const serveUrl = await bundle({
    entryPoint: path.join(rootDir, 'src/index.ts'),
    publicDir: path.join(rootDir, 'public'),
  });
  const comp = await selectComposition({serveUrl, id: 'MainVideo'});

  const indices = pickScenes(ep.scenes);
  console.log(all
    ? `全量审片：${indices.length} 幕`
    : `抽查审片：${ep.scenes.length} 幕中抽 ${indices.length} 幕（全量加 --all）`);

  const jobs = [];
  for (const i of indices) {
    const s = ep.scenes[i];
    const span = s.endFrame - s.startFrame;
    const frame = Math.min(
      s.endFrame - 12,
      Math.max(s.startFrame + 10, s.previewAtFrame ?? Math.round(s.startFrame + span * 0.72))
    );
    jobs.push({
      sceneIndex: i,
      frame,
      dst: path.join(outDir, `${String(i + 1).padStart(2, '0')}_${s.id}_${s.module}_f${frame}.jpg`),
    });
    if (all) {
      const marks = s.props?.callouts ?? [];
      const markFrames = new Set(marks.map(m => Math.min(m.at + 12, (m.outAt ?? s.endFrame) - 5)));
      for (const markFrame of markFrames) {
        if (markFrame === frame) continue;
        jobs.push({
          sceneIndex: i,
          frame: markFrame,
          dst: path.join(outDir, String(i + 1).padStart(2, '0') + '_标图_f' + markFrame + '.jpg'),
        });
      }
    }
  }

  const CONCURRENCY = 4;
  let cursor = 0;
  let done = 0;
  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      await renderStill({
        composition: comp,
        serveUrl,
        frame: job.frame,
        output: job.dst,
        imageFormat: 'jpeg',
        jpegQuality: 90,
      });
      done++;
      console.log(`✓ [${done}/${jobs.length}] ${path.basename(job.dst)}`);
    }
  }
  await Promise.all(Array.from({length: Math.min(CONCURRENCY, jobs.length)}, worker));

  const thumbsDir = path.join(outDir, '.thumbs');
  fs.mkdirSync(thumbsDir, {recursive: true});
  const seen = new Set();
  let thumbCount = 0;
  for (const job of jobs) {
    if (seen.has(job.sceneIndex)) continue;
    seen.add(job.sceneIndex);
    thumbCount++;
    const thumb = path.join(thumbsDir, `${String(thumbCount).padStart(2, '0')}.jpg`);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', job.dst, '-vf', 'scale=640:360', '-q:v', '3', thumb]);
  }
  const cols = Math.min(4, thumbCount);
  const rows = Math.ceil(thumbCount / cols);
  const mosaic = path.join(outDir, '00_全片审片总览.jpg');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-framerate', '1',
    '-i', path.join(thumbsDir, '%02d.jpg'),
    '-vf', `tile=${cols}x${rows}:padding=6:margin=6:color=#141312`,
    '-frames:v', '1', '-q:v', '3',
    mosaic,
  ]);
  fs.rmSync(thumbsDir, {recursive: true, force: true});
  console.log(`\n✓ 审片帧已输出至 preview/，总览图：preview/00_全片审片总览.jpg`);
}

main().catch((err) => {
  console.error('✗ 审片出图失败:', err);
  process.exit(1);
});
