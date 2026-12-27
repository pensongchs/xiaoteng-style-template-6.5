import {planMedia, slots} from './media-plan.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {alignEpisode, readTiming} from './sync.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = path.join(root, 'src/episode.json');
try {
  const timing = readTiming(root);
  const ep = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (ep.isDemo || !ep.scenes?.length) throw new Error('请先按当期台词编排分镜，关闭 isDemo。');
  if (!ep.captions?.length) {
    const draft = JSON.parse(fs.readFileSync(path.join(root, 'work/captions-draft.json'), 'utf8'));
    if (draft.voiceHash !== timing.voiceHash) throw new Error('校对稿与本期原声不符。');
    ep.captions = draft.captions.map(({id, text, hl}) => ({id, text, hl}));
  }
  alignEpisode(ep, timing, true);
  ep.voiceLevels = JSON.parse(fs.readFileSync(path.join(root, 'work/voice-levels.json'), 'utf8'));
  const items = planMedia(ep);
  fs.writeFileSync(path.join(root, 'work/media-tasks.json'), JSON.stringify({items}, null, 2));
  const shots = ep.scenes.map(s => ({
    scene: s.id, startFrame: s.startFrame, endFrame: s.endFrame,
    durationFrames: s.endFrame - s.startFrame, cues: s.sync,
    lines: ep.captions.filter(c => c.endFrame > s.startFrame && c.startFrame < s.endFrame)
      .map(c => ({id: c.id, text: c.text})),
    media: slots(s).map(([obj,key]) => obj[key].src),
  }));
  fs.writeFileSync(path.join(root, 'work/shot-timing.json'), JSON.stringify(shots, null, 2));
  fs.writeFileSync(file + '.tmp', JSON.stringify(ep, null, 2) + '\n');
  fs.renameSync(file + '.tmp', file);
  console.log('work/media-tasks.json 取材分工', ...['video','image','mg'].map(k=>k+' '+items.filter(j=>j.kind===k).length));
  console.log(`字幕 3.0 已匹配 ${ep.captions.length} 句、${ep.scenes.length} 幕、${ep.totalFrames} 帧。`);
} catch (err) {
  console.error('对轨失败：' + err.message);
  process.exitCode = 1;
}
