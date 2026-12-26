import {execFileSync} from 'node:child_process';
import {rate} from '../tools/subtitle3/media-clock.mjs';

const sampleRate = 8000;
function pcm(file) {
  const data = execFileSync('ffmpeg', ['-v','error','-xerror','-i',file,'-map','0:a:0','-vn',
    '-ac','1','-ar',String(sampleRate),'-f','f32le','-'], {maxBuffer: 256 * 1024 * 1024});
  return new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
}

// 比对编码后的人声与原声。按句检测，避免只靠两个流的总时长判断同步。
export function checkSpeech(reference, output, captions, fps) {
  const sample = frame => Math.round(frame * sampleRate / fps);
  const failures = [];
  let checked = 0;
  for (const c of captions) {
    const from = sample(c.startFrame), to = Math.min(reference.length, sample(c.endFrame));
    let energy = 0;
    for (let i = from; i < to; i++) energy += reference[i] ** 2;
    if (energy < 1e-9 || to <= from) {
      failures.push(c.id);
      continue;
    }
    const score = lag => {
      let product = 0, volume = 0;
      for (let i = from; i < to; i++) {
        const y = output[i + lag] ?? 0;
        product += y * reference[i];
        volume += y * y;
      }
      return product / Math.sqrt(energy * volume || 1);
    };
    // AAC 通常由容器补偿延迟，容许一帧内的解码差异。
    let match = score(0);
    for (let lag = 1; match < 0.35 && lag <= Math.floor(sampleRate / fps); lag++) {
      match = Math.max(match, score(lag), score(-lag));
    }
    if (match < 0.35) failures.push(c.id);
    else checked++;
  }
  if (!checked || failures.length) throw new Error('无法确认成片人声同步，请检查原声、混音和时间码。字幕编号：' + failures.slice(0, 10).join(', '));
  return checked;
}

export function checkOutput(file, voice, ep) {
  const {streams} = JSON.parse(execFileSync('ffprobe', ['-v','error','-show_streams','-of','json',file], {encoding:'utf8'}));
  const video = streams.find(s => s.codec_type === 'video');
  const audio = streams.find(s => s.codec_type === 'audio');
  const duration = ep.totalFrames / ep.fps;
  if (!video || !audio || +video.nb_frames !== ep.totalFrames || rate(video.avg_frame_rate) !== ep.fps ||
      ![video, audio].every(s => Math.abs(+s.start_time) < 0.001 && Math.abs(+s.duration - duration) <= 1 / ep.fps + 0.001)) {
    throw new Error('成片音视频起点、帧率、帧数或时长与字幕 3.0 不一致。');
  }
  const checked = checkSpeech(pcm(voice), pcm(file), ep.captions, ep.fps);
  console.log(`✓ 成片时间轴一致，已核对 ${checked} 句人声波形。`);
}
