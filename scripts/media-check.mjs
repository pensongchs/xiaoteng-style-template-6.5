import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {verifyPlan, digest} from './media-plan.mjs';

export function publicFile(root, target) {
  if (
    !/^(video|images)\/[^\\:\x00]+$/u.test(target) ||
    target.split('/').some((x) => !x || x === '..' || x === '.')
  )
    throw Error('素材路径必须在 public/video 或 public/images 内');
  const file = path.join(root, 'public', target);
  let current = path.join(root, 'public');
  for (const part of target.split('/')) {
    current = path.join(current, part);
    if (fs.lstatSync(current, {throwIfNoEntry: false})?.isSymbolicLink())
      throw Error('素材请使用工程内文件：' + target);
  }
  return file;
}
export function probe(file, kind, seconds = 0) {
  const v = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', file], {
      timeout: 30000,
    }),
  ).streams[0];
  if (!v || !(v.width > 0 && v.height > 0)) throw Error('找不到画面');
  if (kind === 'image') {
    if (!['png', 'mjpeg', 'webp', 'bmp'].includes(v.codec_name) || +v.nb_frames > 1)
      throw Error('需要静态配图');
  } else {
    const [n, d] = v.avg_frame_rate.split('/').map(Number);
    if (
      v.width < 1920 ||
      v.height < 1080 ||
      v.width <= v.height ||
      !(n / d >= 23) ||
      (v.side_data_list ?? []).some((x) => x.rotation % 180)
    )
      throw Error('需要原生横版 1080p 及以上、至少 23fps 的实拍');
    if (!(Number(v.duration) + 0.001 >= seconds)) throw Error('素材时长不足，需 ' + seconds.toFixed(2) + ' 秒');
  }
  return {width: v.width, height: v.height, seconds: Number(v.duration) || 0};
}

export function motion(file, job) {
  const size = 160 * 90;
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-ss',
      String(job.offset / 30),
      '-i',
      file,
      '-an',
      '-t',
      String(job.frames / 30),
      '-vf',
      'fps=6,scale=160:90,format=gray',
      '-f',
      'rawvideo',
      '-',
    ],
    {timeout: 90000, maxBuffer: 32 * 1024 * 1024},
  );
  const count = Math.floor(raw.length / size);
  let changes = 0,
    frozen = 0,
    maxFrozen = 0;
  for (let i = 1; i < count; i++) {
    let diff = 0;
    for (let j = i * size; j < (i + 1) * size; j++) diff += Math.abs(raw[j] - raw[j - size]);
    if (diff / size > 0.45) {
      changes++;
      frozen = 0;
    } else maxFrozen = Math.max(maxFrozen, ++frozen);
  }
  if (count < 2 || changes < (count - 1) * 0.5 || maxFrozen >= 7) throw Error('静帧过多或缺乏可见运动，换镜头');
}

export function previewHashes(work) {
  return ['media-contact-sheet.jpg', 'media-motion.mp4'].map((name) => {
    const file = path.join(work, name);
    if (!fs.existsSync(file) || !fs.statSync(file).size) throw Error('审片文件缺失：' + name + '，请重新取材');
    return digest(fs.readFileSync(file));
  });
}

export function checkReview(root, ep, approve = false) {
  const jobs = verifyPlan(ep);
  const work = path.join(root, 'work');
  const read = (name) => JSON.parse(fs.readFileSync(path.join(work, name), 'utf8'));
  if (!fs.existsSync(path.join(work, 'media-manifest.json')))
    throw Error('请先运行 npm run fetch:media，再目检素材');
  const manifest = read('media-manifest.json');
  if (
    manifest.plan !== digest(JSON.stringify(jobs)) ||
    JSON.stringify(manifest.previews) !== JSON.stringify(previewHashes(work))
  )
    throw Error('分镜与审片表不同步，请重新取材');
  const hashes = new Set();
  for (const job of jobs.filter((j) => j.kind !== 'mg')) {
    const item = manifest.items.find((it) => it.target === job.target);
    if (!item || item.kind !== job.kind) throw Error(job.scene + ' 尚未取材');
    const file = publicFile(root, job.target);
    const hash = digest(fs.readFileSync(file));
    if (hashes.has(hash)) throw Error('重复素材：' + job.target);
    hashes.add(hash);
    if (item.sha256 !== hash) throw Error('素材发生变化，请再次取材并目检：' + job.target);
    if (approve) {
      probe(file, job.kind, job.durationSec);
      if (job.kind === 'video') motion(file, job);
    }
  }
  const signature = digest(JSON.stringify(manifest));
  if (approve) fs.writeFileSync(path.join(work, 'media-review.json'), JSON.stringify({signature}));
  else if (
    !fs.existsSync(path.join(work, 'media-review.json')) ||
    read('media-review.json').signature !== signature
  )
    throw Error('先看头中尾审片表和运动预览，确认构图、授权及图文对应后运行 npm run media:approve');
  return jobs;
}
