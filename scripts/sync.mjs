import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {formatSrtTime} from '../tools/subtitle3/pipeline.mjs';

const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const voiceSrc = 'audio/voiceover.wav';

export function extractVoice(input, clock, out) {
  fs.mkdirSync(path.dirname(out), {recursive: true});
  const samples = Math.round(clock.durationSeconds * 48000);
  if (!Number.isInteger(clock.audioStreamIndex)) throw new Error('字幕 3.0 没有指定音轨。');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-copyts', '-start_at_zero', '-i', input,
    '-map', '0:' + clock.audioStreamIndex, '-vn',
    '-af', `aresample=48000:async=1:first_pts=0,apad=whole_len=${samples},atrim=end_sample=${samples}`,
    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', out,
  ], {stdio: 'inherit'});
}

export function computeVoiceLevels(wav, fps, frames) {
  const raw = execFileSync('ffmpeg', [
    '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-',
  ], {maxBuffer: 128 * 1024 * 1024});
  const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  // 每帧独立换算样本边界，避免 16000 / 30 的余数随时长累积。
  const sample = f => Math.min(pcm.length, Math.round(f * 16000 / fps));
  return Array.from({length: frames}, (_, f) => {
    const a = sample(f), b = sample(f + 1);
    let sum = 0;
    for (let i = a; i < b; i++) sum += pcm[i] ** 2;
    return +Math.min(1, Math.sqrt(sum / Math.max(1, b - a)) * 5.2).toFixed(3);
  });
}

const suffixes = ['自动时间码字幕.srt', '自动动效时间轴.json', '视频对齐信息.json'];
export function indexTiming(files, voice) {
  const items = suffixes.map(suffix => {
    const file = files.find(f => f.endsWith('_' + suffix));
    if (!file) throw new Error('字幕 3.0 未生成' + suffix);
    return {name: path.basename(file), sha256: hash(file)};
  });
  return {items, voiceHash: hash(voice)};
}

// 同一工程可能存在多期字幕。以 captions 本次实际输出的三份文件为准。
export function readTiming(root, index = null) {
  const saved = path.join(root, 'work/sync.json');
  if (!index && !fs.existsSync(saved)) throw new Error('请先用 npm run captions 生成当期字幕 3.0 时间码。');
  const {items, voiceHash} = index ?? json(saved);
  if (!items) throw new Error('时间码生成未完成，请先完成 npm run captions。');
  const files = suffixes.map((suffix, i) => {
    const item = items[i];
    const file = path.join(root, 'subtitles', path.basename(item.name));
    if (!item.name.endsWith('_' + suffix) || !fs.existsSync(file) || hash(file) !== item.sha256) {
      throw new Error(suffix + ' 缺失或已变化，请重新生成时间码，校对只改校对稿。');
    }
    return file;
  });
  if (hash(path.join(root, 'public', voiceSrc)) !== voiceHash) throw new Error('原声与生成时间码时不一致，请重新运行 captions。');
  const timeline = json(files[1]), manifest = json(files[2]);
  const {fps, durationInFrames} = manifest.composition;
  if (!manifest.toolVersion.startsWith('3.') || fps !== 30 || !timeline.length ||
      timeline.length !== manifest.alignment.sentenceCount || !Number.isInteger(manifest.source.audioStreamIndex)) {
    throw new Error('字幕 3.0 的帧率、句数或音轨信息异常。');
  }
  const srt = timeline.map((c, i) => {
    if (c.fps !== fps || c.startFrame < (timeline[i-1]?.endFrame ?? 0) || c.endFrame <= c.startFrame ||
        c.endFrame > durationInFrames || c.tokens.map(t => t.text).join('').trim() !== c.text) {
      throw new Error('第 ' + (i + 1) + ' 句时间码或词元异常，请复核。');
    }
    return [i + 1, formatSrtTime(c.startMs) + ' --> ' + formatSrtTime(c.endMs), c.text].join('\n');
  }).join('\n\n');
  if (srt !== fs.readFileSync(files[0], 'utf8').trim()) throw new Error('SRT 和逐词时间轴不一致。');
  return {timeline, manifest, voiceHash};
}

function resolveCue(ref, timeline, total) {
  const match = /^@(start|end|[1-9]\d*(?:\.(?:end|[1-9]\d*))?)([+-]\d+)?$/.exec(ref);
  if (!match || Math.abs(Number(match[2] ?? 0)) > 6) throw new Error('无效时间标记 ' + ref + '，例如 @2.3，微调最多 6 帧。');
  const [sentence, token] = match[1].split('.');
  const c = timeline[Number(sentence) - 1];
  const frame = sentence === 'start' ? 0 : sentence === 'end' ? total :
    token === 'end' ? c?.endFrame : token ? c?.tokens[Number(token) - 1]?.startFrame : c?.startFrame;
  if (!Number.isInteger(frame)) throw new Error('时间轴找不到 ' + ref);
  return frame + Number(match[2] ?? 0);
}

// 编排时用 @句序号.词序号。生成数值帧后保留引用，质检重新读取时间码独立核算。
export function alignEpisode(ep, timing, apply = false) {
  const {timeline, manifest, voiceHash} = timing;
  const {fps, durationInFrames: total} = manifest.composition;
  const assign = (obj, key, value, label) => {
    if (apply) obj[key] = value;
    else if (obj[key] !== value) throw new Error(label + ' 与字幕 3.0 不一致，请运行 npm run align。');
  };
  if (apply && ep.voiceHash && ep.voiceHash !== voiceHash) throw new Error('当前分镜属于另一份口播，请按新时间码重新编排。');
  assign(ep, 'fps', fps, '帧率');
  assign(ep, 'totalFrames', total, '总帧数');
  assign(ep, 'voiceHash', voiceHash, '本期原声');
  assign(ep.audio, 'voiceoverSrc', voiceSrc, '口播音轨');
  if (ep.captions?.length !== timeline.length) throw new Error('字幕句数与时间轴不符，须保留每句的 id 和顺序。');
  for (const [i, c] of ep.captions.entries()) {
    if (c.id !== i + 1) throw new Error('字幕顺序错误，第 ' + (i+1) + ' 句 id 应为 ' + (i+1));
    for (const key of ['startFrame','endFrame']) assign(c, key, timeline[i][key], '字幕 #' + c.id + ' ' + key);
  }

  const bind = (scene, obj, key, field, fallback) => {
    const ref = apply && typeof obj[key] === 'string' ? obj[key] : scene.sync?.[field] ?? fallback;
    if (!ref) throw new Error('分镜 ' + scene.id + ' 的 ' + field + ' 缺少句词时间标记。');
    if (apply) (scene.sync ??= {})[field] = ref;
    assign(obj, key, resolveCue(ref, timeline, total), '分镜 ' + scene.id + ' ' + field);
  };
  ep.scenes.forEach((scene, i) => bind(scene, scene, 'startFrame', 'startFrame', i === 0 ? '@start' : undefined));
  for (const [i, scene] of ep.scenes.entries()) {
    assign(scene, 'endFrame', ep.scenes[i+1]?.startFrame ?? total, '分镜 ' + scene.id + ' 结束帧');
    if ((i === 0 && scene.startFrame !== 0) || scene.startFrame >= scene.endFrame) throw new Error('请核对分镜顺序 ' + scene.id);
    const visit = (obj, prefix) => {
      for (const [key, value] of Object.entries(obj ?? {})) {
        const field = prefix + '.' + key;
        if (key === 'at' || key.endsWith('At')) {
          bind(scene, obj, key, field);
          if (obj[key] < scene.startFrame || obj[key] >= scene.endFrame + (key === 'outAt' ? 1 : 0)) {
            throw new Error('分镜 ' + scene.id + ' 的 ' + field + ' 在本幕之外，请核对对应台词。');
          }
        } else if (value && typeof value === 'object') visit(value, field);
      }
    };
    visit(scene.props, 'props');
    visit(scene.impacts, 'impacts');
  }
  for (const [i, event] of (ep.audio.sfxEvents ?? []).entries()) {
    if (apply && typeof event.frame === 'string') event.cue = event.frame;
    if (event.cue) assign(event, 'frame', resolveCue(event.cue, timeline, total), '音效 #' + (i+1));
  }
  return ep;
}
