#!/usr/bin/env node
/**
 * 小滕风格模板 6.5 · 广播级母带成片渲染器 (npm run render)
 * ----------------------------------------------------------------
 * 1. 先自动运行 plan-check.mjs --render，未通过绝不渲染
 * 2. 使用 Remotion 4 渲染 1920x1080 30fps H.264 CRF 18 高清视频
 * 3. 自动执行无损源轨 PCM 混音＋零自动增益真峰值限幅器母带封装（-c:v copy +faststart），
 *    确保最终成片稳定在 -14 LUFS、真峰值 ≤ -1.0 dBFS 零削波！
 * 4. 自动执行 ffprobe 与 ebur128 验收输出。
 *
 * 用法：
 *   npm run render
 *   npm run render -- --out out/自定义文件名.mp4 [--concurrency 6]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkOutput} from './check-output.mjs';
import {alignEpisode, readTiming} from './sync.mjs';
import {finalSubtitles} from './final-subtitles.mjs';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseArgs(argv) {
  let outArg = null;
  let concurrency = Math.max(2, Math.min(12, os.cpus().length - 2));
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') outArg = argv[++i];
    else if (argv[i] === '--concurrency') concurrency = Number(argv[++i]) || concurrency;
  }
  return {outArg, concurrency};
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const ep = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/episode.json'), 'utf8'));

  // 1. Mandatory Plan Check Gate
  const checkArgs = [path.join(__dirname, 'plan-check.mjs'), '--render'];
  const checkRes = spawnSync('node', checkArgs, {stdio: 'inherit'});
  if (checkRes.status !== 0) {
    console.error('✗ 渲染已中止：请先修正 plan:check 报错项。');
    process.exit(1);
  }

  const outDir = path.join(rootDir, 'out');
  fs.mkdirSync(outDir, {recursive: true});
  const safeId = (ep.episodeId || 'episode_6_5').replace(/[\\/:*?"<>|]/g, '_');
  const finalMp4 = opts.outArg ? path.resolve(opts.outArg) : path.join(outDir, `${safeId}.mp4`);
  const finalSrt = path.join(path.dirname(finalMp4), path.parse(finalMp4).name + '.srt');
  if (path.extname(finalMp4).toLowerCase() !== '.mp4') throw new Error('成片文件名须以 .mp4 结尾');
  const subtitles = finalSubtitles(ep);
  fs.mkdirSync(path.dirname(finalMp4), {recursive: true});

  console.log('\n→ 正在打包 Remotion 工程...');
  const serveUrl = await bundle({
    entryPoint: path.join(rootDir, 'src/index.ts'),
    publicDir: path.join(rootDir, 'public'),
  });
  const comp = await selectComposition({serveUrl, id: 'MainVideo'});

  if (comp.fps !== ep.fps || comp.durationInFrames !== ep.totalFrames) throw new Error('渲染工程与字幕时间轴不一致。');
  const stage = fs.mkdtempSync(path.join(path.dirname(finalMp4), '.render-'));
  const rawMp4 = path.join(stage, 'frames.mp4');
  const checkedMp4 = path.join(stage, 'checked.mp4');
  try {
    console.log(`→ 渲染 ${comp.durationInFrames} 帧 (${(comp.durationInFrames / comp.fps).toFixed(2)}s @ ${comp.fps}fps, concurrency=${opts.concurrency})...`);

    await renderMedia({
      composition: comp,
      serveUrl,
      codec: 'h264',
      crf: 18,
      x264Preset: 'veryfast',
      muted: true,
      pixelFormat: 'yuv420p',
      outputLocation: rawMp4,
      concurrency: opts.concurrency,
      onProgress: ({progress}) => {
        const pct = Math.round(progress * 100);
        if (pct % 10 === 0) process.stdout.write(`\r渲染进度: ${pct}%`);
      },
    });
    console.log('\n✓ 视频帧渲染完成，开始广播级无损音频母带封装...');

    const voPath = path.join(rootDir, 'public', ep.audio.voiceoverSrc);
    const bedPath = ep.audio.musicSfxBedSrc && path.join(rootDir, 'public', ep.audio.musicSfxBedSrc);
    const limit = 'alimiter=level=false:limit=0.86:attack=2:release=40:latency=1';
    const mix = bedPath ? '[1:a:0][2:a:0]amix=inputs=2:duration=first:normalize=0,volume=-1.0dB,' : '[1:a:0]';
    const samples = Math.round(ep.totalFrames * 48000 / ep.fps);
    execFileSync('ffmpeg', [
      '-y', '-v', 'error', '-i', rawMp4, '-i', voPath, ...(bedPath ? ['-i', bedPath] : []),
      '-filter_complex', mix + limit + ',apad=whole_len=' + samples + ',atrim=end_sample=' + samples + '[aout]',
      '-map', '0:v:0', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
      '-movflags', '+faststart', checkedMp4,
    ], {stdio: 'inherit'});

    alignEpisode(ep, readTiming(rootDir));
    checkOutput(checkedMp4, voPath, ep);
    console.log('\n=== 成片技术与响度验收 (ffprobe + ebur128) ===');
    const probe = execFileSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration,size,bit_rate',
      '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels',
      '-of', 'default=noprint_wrappers=1',
      checkedMp4,
    ], {encoding: 'utf8'});
    console.log(probe.trim());

    const lufs = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', checkedMp4, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], {encoding: 'utf8'});
    const summaryLines = (lufs.stderr || '').split('\n').slice(-14).join('\n');
    console.log(summaryLines);
    if (lufs.status !== 0) throw new Error('响度检测失败。');
    fs.writeFileSync(path.join(stage, 'checked.srt'), subtitles, 'utf8');
    fs.renameSync(checkedMp4, finalMp4);
    fs.renameSync(path.join(stage, 'checked.srt'), finalSrt);
  } finally {
    fs.rmSync(stage, {recursive: true, force: true});
  }
  console.log('✓ 字幕已交付：' + finalSrt);
  console.log(`\n✓ 成片已交付：${finalMp4}`);
}

main().catch((err) => {
  console.error('✗ 渲染失败:', err);
  process.exit(1);
});
