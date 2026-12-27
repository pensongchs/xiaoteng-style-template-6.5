#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pipeline} from 'node:stream/promises';
import {execFileSync} from 'node:child_process';
import {verifyPlan, digest} from './media-plan.mjs';
import {probe, publicFile, motion, previewHashes} from './media-check.mjs';
import {shortlist, confirmSource, searchVideos} from './footage.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const work = path.join(root, 'work');
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const ff = (args) => execFileSync('ffmpeg', ['-nostdin', '-y', '-v', 'error', ...args], {timeout: 180000});
const fileHash = (file) => digest(fs.readFileSync(file));
const sourceKey = (it) => it.page || it.url?.split('?')[0];
const manifestFile = path.join(work, 'media-manifest.json');

async function download(candidate, job, file, temp) {
  const url = new URL(candidate.url);
  if (url.protocol !== 'https:' || !candidate.license) throw Error('直链需要 HTTPS 和已核实的授权说明');
  if (candidate.id) await confirmSource(candidate);
  const res = await fetch(url, {signal: AbortSignal.timeout(120000)});
  if (!res.ok || !res.url.startsWith('https:')) throw Error('素材下载 HTTP ' + res.status);
  const input = path.join(temp, 'input');
  await pipeline(res.body, fs.createWriteStream(input));
  const start = Number(candidate.startSec ?? 0);
  if (!Number.isFinite(start) || start < 0) throw Error('素材起点非法');
  const original = probe(input, job.kind, start + (job.durationSec ?? 0));
  let output = input;
  if (job.kind === 'video') {
    output = path.join(temp, 'clip.mp4');
    ff([
      '-ss',
      String(start),
      '-i',
      input,
      '-an',
      '-vf',
      'fps=30,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1',
      '-frames:v',
      String(job.frames + job.offset),
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      output,
    ]);
    probe(output, 'video', job.durationSec);
    motion(output, job);
  }
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.renameSync(output, file);
  return {
    url: candidate.url,
    page: candidate.page,
    license: candidate.license,
    author: candidate.author,
    startSec: start,
    original,
  };
}

async function select(job, file, temp, used, manual) {
  const errors = [];
  async function tryList(candidates) {
    for (const c of candidates) {
      if (used.has(sourceKey(c))) continue;
      try {
        console.log('  ' + (c.page ?? '授权直链'));
        return await download(c, job, file, temp);
      } catch (e) {
        const message = e.message.split('\n')[0].slice(0, 180);
        console.warn('  未采用：' + message);
        errors.push(message);
      }
    }
  }
  if (manual) {
    const result = await tryList([manual]);
    if (result) return result;
  } else if (job.kind === 'video') {
    if (process.env.PEXELS_API_KEY) {
      try {
        const result = await tryList(
          (await searchVideos(job)).filter((c) => !used.has(sourceKey(c))).slice(0, 2),
        );
        if (result) return result;
      } catch (e) {
        console.warn('Pexels 不可用，改查精选库：' + e.message);
      }
    }
    const result = await tryList(
      shortlist(job)
        .filter((c) => !used.has(sourceKey(c)))
        .slice(0, 3),
    );
    if (result) return result;
  } else throw Error('请按 work/media-tasks.json 生成或放入配图 public/' + job.target);
  throw Error('没有合格且不重复的素材，请换候选或补入已授权原片。' + errors.join(' / '));
}

function previews(file, job, temp, index) {
  const base = path.join(temp, String(index).padStart(4, '0'));
  if (job.kind === 'video') {
    const first = job.offset / 30,
      duration = job.frames / 30;
    ff([
      '-ss',
      String(first),
      '-i',
      file,
      '-an',
      '-t',
      String(duration),
      '-vf',
      'fps=3/' + duration + ',scale=384:216,tile=3x1',
      '-frames:v',
      '1',
      '-q:v',
      '3',
      base + '.jpg',
    ]);
    ff([
      '-ss',
      String(first),
      '-i',
      file,
      '-an',
      '-t',
      String(duration),
      '-vf',
      'scale=640:360,fps=15',
      '-c:v',
      'libx264',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      base + '.mp4',
    ]);
    return true;
  }
  ff([
    '-i',
    file,
    '-vf',
    'scale=1152:216:force_original_aspect_ratio=decrease,pad=1152:216:(ow-iw)/2:(oh-ih)/2:color=0x141312',
    '-frames:v',
    '1',
    base + '.jpg',
  ]);
  return false;
}

async function run(temp) {
  const ep = json(path.join(root, 'src/episode.json'));
  if (ep.isDemo) throw Error('请先按当期字幕编排正式分镜并运行 npm run align');
  const jobs = verifyPlan(ep);
  const plan = digest(JSON.stringify(jobs));
  const prior = fs.existsSync(manifestFile) ? json(manifestFile) : {};
  const old = prior.items ?? [];
  const rejected = new Set(prior.rejected ?? []);
  const flags = process.argv.slice(2);
  const replace = flags[0] === '--replace' ? flags[1] : null;
  if (flags[0] === '--replace' && !jobs.some((j) => j.scene === replace && j.kind === 'video'))
    throw Error('换片请指定视频场景编号');
  const overrides = path.resolve((!replace && flags[0]) || path.join(work, 'media-plan.json'));
  const manual = fs.existsSync(overrides) ? json(overrides).items : [];
  const items = [],
    used = new Set(rejected),
    clips = [],
    errors = [];
  const files = jobs.filter((j) => j.kind !== 'mg');
  if (new Set(files.map((j) => j.target)).size !== files.length)
    throw Error('多个分镜使用同一路径，请分配独立素材');
  const retained = new Map();
  for (const job of files) {
    const file = publicFile(root, job.target);
    const prev = old.find((it) => it.target === job.target);
    if (!fs.existsSync(file)) continue;
    const same = prev && prev.sha256 === fileHash(file);
    if (same && sourceKey(prev)) used.add(sourceKey(prev));
    if (replace === job.scene && job.kind === 'video') {
      if (!same || !prev.url || !job.target.startsWith('video/auto65-'))
        throw Error('只允许自动替换本工具下载且未经修改的视频');
      rejected.add(sourceKey(prev));
    } else if (!(same && rejected.has(sourceKey(prev)))) {
      retained.set(job.target, same ? prev : {source: job.prompt ? '按台词配图' : '本期提供'});
    }
  }
  for (const job of files) {
    console.log(job.scene, job.side, job.kind, job.topic ?? job.label);
    try {
      const file = publicFile(root, job.target);
      const custom = manual.find((m) => m.target === job.target && !rejected.has(sourceKey(m)));
      const source = retained.get(job.target) ?? (await select(job, file, temp, used, custom));
      if (sourceKey(source)) used.add(sourceKey(source));
      probe(file, job.kind, job.durationSec);
      if (job.kind === 'video' && retained.has(job.target)) motion(file, job);
      const sha256 = fileHash(file);
      if (
        items.some((it) => it.sha256 === sha256 || (sourceKey(source) && sourceKey(it) === sourceKey(source)))
      )
        throw Error('与其他分镜素材重复');
      const index = items.length + 1;
      if (previews(file, job, temp, index)) clips.push("file '" + String(index).padStart(4, '0') + ".mp4'");
      items.push({...source, scene: job.scene, side: job.side, target: job.target, kind: job.kind, sha256});
    } catch (e) {
      errors.push(job.scene + ' ' + job.side + ' ' + e.message);
    }
  }
  // 保留失败换片的来源记录，重试时不会重新采用已否决的素材。
  const incomplete = old.filter(
    (x) => !items.some((it) => it.target === x.target) && jobs.some((j) => j.target === x.target),
  );
  fs.writeFileSync(
    manifestFile,
    JSON.stringify({plan, items: [...items, ...incomplete], rejected: [...rejected]}, null, 2),
  );
  if (errors.length) throw Error(errors.join('\n'));
  ff([
    '-framerate',
    '1',
    '-start_number',
    '1',
    '-i',
    path.join(temp, '%04d.jpg'),
    '-vf',
    'tile=1x' + items.length + ':padding=5:color=0x141312',
    '-frames:v',
    '1',
    '-q:v',
    '2',
    path.join(work, 'media-contact-sheet.jpg'),
  ]);
  fs.writeFileSync(path.join(temp, 'clips.txt'), clips.join('\n') + '\n');
  ff(['-f', 'concat', '-i', path.join(temp, 'clips.txt'), '-c', 'copy', path.join(work, 'media-motion.mp4')]);
  fs.writeFileSync(
    manifestFile,
    JSON.stringify({plan, items, rejected: [...rejected], previews: previewHashes(work)}, null, 2),
  );
  console.log(
    '请逐项查看 work/media-contact-sheet.jpg 和 work/media-motion.mp4。换片用 npm run fetch:media -- --replace 场景编号，合格后 npm run media:approve。',
  );
}
fs.mkdirSync(work, {recursive: true});
const temp = fs.mkdtempSync(path.join(work, 'review-'));
try {
  await run(temp);
} catch (e) {
  console.error('取材未完成：' + e.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(temp, {recursive: true, force: true});
}
