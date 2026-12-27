import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {planMedia, verifyPlan} from './media-plan.mjs';
import {motion, probe, publicFile, checkReview} from './media-check.mjs';
import {shortlist, searchVideos} from './footage.mjs';

function fixture() {
  const modules = [
    'openingHook',
    'rateWaterfallPair',
    'kineticStatement',
    'splitPhotoDuel',
    'ivoryMagazineOutro',
  ];
  const lines = ['地铁通勤', '利率下降', '阳台的采光', '期房和现房', '买房结论'];
  const time = (i) => ({startFrame: i * 90, endFrame: i * 90 + 90});
  const ep = {
    fps: 30,
    episodeId: 'testing',
    captions: lines.map((text, i) => ({text, ...time(i)})),
    scenes: modules.map((module, i) => ({module, id: 's' + i, ...time(i), props: {}})),
  };
  ep.scenes[0].outTransition = 'slideUp';
  ep.scenes[0].backdrop = {kind: 'image', src: 'ambient:duskGold', startFromVideoFrame: 9};
  ep.scenes[3].props = {leftHeader: {title: '未完工'}, rightHeader: {title: '已入住'}};
  return ep;
}
test('按字幕规划环境、讲解、双屏，反复对轨稳定，视频留够转场和偏移', () => {
  const ep = fixture(),
    jobs = planMedia(ep);
  assert.deepEqual(
    jobs.map((x) => x.kind),
    ['video', 'mg', 'image', 'image', 'image', 'mg'],
  );
  assert.equal(jobs[0].topic, 'road');
  assert.equal(jobs[0].durationSec, 3.5);
  assert.match(jobs[3].prompt, /未完工/);
  assert.match(jobs[4].prompt, /已入住/);
  assert.notEqual(jobs[3].target, jobs[4].target);
  assert.deepEqual(verifyPlan(ep), jobs);
  assert.ok(shortlist(jobs[0]).length >= 2);
  ep.captions[0].text = '住宅小区';
  assert.throws(() => verifyPlan(ep));
  assert.equal(planMedia(ep)[0].topic, 'home');
});
test('纯图片和纯 MG 均不能混过检查，双屏隐藏背景不计入视频', () => {
  const ep = fixture();
  for (const s of ep.scenes) s.mediaRole = 'image';
  ep.scenes[3].backdrop = {kind: 'video', src: 'video/hidden.mp4'};
  planMedia(ep);
  assert.throws(() => verifyPlan(ep), /缺少实景视频/);
  ep.scenes.splice(3, 1);
  ep.scenes.forEach((s) => (s.mediaRole = 'mg'));
  planMedia(ep);
  assert.throws(() => verifyPlan(ep), /缺少实景视频/);
});
test('单图标注锁定画面并拦截超界标签', () => {
  const ep = fixture(),
    s = ep.scenes[2];
  s.backdrop = {kind: 'image', src: 'images/old.png', zoomTo: 1.2, panXFrom: 40};
  s.props.callouts = [{label: '楼顶', at: 195, x: 620, y: 514, labelX: 801, labelY: 346}];
  planMedia(ep);
  assert.equal(s.backdrop.src, 'images/old.png');
  assert.equal(s.backdrop.zoomTo, 1);
  assert.equal(s.backdrop.panXFrom, 0);
  s.props.callouts[0].labelY = 981;
  assert.throws(() => planMedia(ep), /标图文字/);
});
test('取材目录约束和未审核拦截', () => {
  for (const f of ['../escape', 'video/../x', 'video/..\\x', 'video//a', '/tmp/a'])
    assert.throws(() => publicFile('.', f));
  const ep = fixture();
  planMedia(ep);
  assert.throws(() => checkReview('/missing', ep), /目检/);
});
test('在线检索仅发送固定主题并筛除低清、随拍、过短和竖屏', async (t) => {
  const key = process.env.PEXELS_API_KEY;
  process.env.PEXELS_API_KEY = 'test';
  t.after(() => {
    if (key === undefined) delete process.env.PEXELS_API_KEY;
    else process.env.PEXELS_API_KEY = key;
  });
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.match(url, /v1\/videos\/search/);
    assert.equal(url.includes('private'), false);
    const video = (slug, w, h, duration) => ({
      url: 'https://www.pexels.com/video/' + slug + '/',
      duration,
      video_files: [{link: 'https://example.org/sample.mp4', file_type: 'video/mp4', width: w, height: h}],
    });
    return Response.json({
      videos: [
        video('aerial', 1920, 1080, 15),
        video('drone', 1280, 720, 8),
        video('drone', 1080, 1920, 10),
        video('drone-vlog', 1920, 1080, 12),
        video('skyline', 1920, 1080, 1),
      ],
    });
  });
  const results = await searchVideos({topic: 'city', durationSec: 4, text: 'private'});
  assert.equal(results.length, 1);
});
test('实测原片尺寸、时长、运动，静止视频不可用', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xt65-probe-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const job = {frames: 30, offset: 0};
  for (const [name, src] of [
    ['still', 'color'],
    ['small', 'testsrc2'],
    ['moving', 'testsrc2'],
  ]) {
    const file = path.join(root, name + '.mp4');
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      src + '=s=' + (name === 'small' ? '1280x720' : '1920x1080') + ':r=30:d=1',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      file,
    ]);
    if (name === 'small') assert.throws(() => probe(file, 'video', 1), /1080p/);
    else {
      assert.throws(() => probe(file, 'video', 1.5), /不足/);
      assert.equal(probe(file, 'video', 1).width, 1920);
      if (name === 'still') assert.throws(() => motion(file, job), /静帧/);
      else motion(file, job);
    }
  }
});

test('完整取材、复用、确认和文件变化后的检查', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xt65-fetch-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const run = (name, ...args) =>
    execFileSync(process.execPath, [path.join(root, 'scripts', name + '.mjs'), ...args], {stdio: 'pipe'});
  execFileSync(process.execPath, ['scripts/create-project.mjs', root]);
  const ep = fixture();
  ep.scenes = ep.scenes.slice(0, 3);
  ep.scenes[0].backdrop = {src: 'video/local.mp4', kind: 'video'};
  ep.scenes[2].backdrop = {src: 'images/local.png', kind: 'image'};
  planMedia(ep);
  fs.writeFileSync(path.join(root, 'src/episode.json'), JSON.stringify(ep));
  const media = (src, ...args) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', src, ...args]);
  media(
    'testsrc2=s=1920x1080:r=30:d=3.2',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    path.join(root, 'public/video/local.mp4'),
  );
  const still = path.join(root, 'public/images/local.png');
  media('color=s=1920x1080', '-frames:v', '1', still);
  run('fetch-media');
  assert.throws(() => checkReview(root, ep), /目检|确认/);
  run('review-media');
  assert.equal(checkReview(root, ep).length, 3);
  run('fetch-media');
  run('review-media');
  assert.throws(() => run('fetch-media', '--replace', 's0'), /只允许自动替换/);
  const motionFile = path.join(root, 'work/media-motion.mp4');
  const original = fs.readFileSync(motionFile);
  fs.appendFileSync(motionFile, 'changed');
  assert.throws(() => checkReview(root, ep), /不同步/);
  fs.writeFileSync(motionFile, original);
  fs.appendFileSync(still, 'changed');
  assert.throws(() => checkReview(root, ep), /素材发生变化/);
});
