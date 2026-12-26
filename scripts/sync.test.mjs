import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {alignEpisode, extractVoice, indexTiming, readTiming} from './sync.mjs';
import {checkSpeech} from './check-output.mjs';
import {sourceClock} from '../tools/subtitle3/media-clock.mjs';
import {extractTimelineAudio, transcribe} from '../tools/subtitle3/pipeline.mjs';

const timing = {
  voiceHash:'test', manifest:{composition:{fps:30,durationInFrames:180}},
  timeline:[{id:1,startFrame:15,endFrame:50,tokens:[{startFrame:15},{startFrame:32}]},
    {id:2,startFrame:90,endFrame:133,tokens:[{startFrame:90},{startFrame:125}]}],
};
const makeEpisode = () => alignEpisode({
  audio:{sfxEvents:[{frame:'@2.2'}]}, captions:[{id:1,text:'采光'},{id:2,text:'户型'}],
  scenes:[{id:'A',props:{titleBeats:[{at:'@1.2-2'}]}},{id:'B',startFrame:'@2',props:{cardAt:'@2.2'}}],
},timing,true);
const temp = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'xt65-check-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
};

test('按句词绝对起点切镜，保留首尾静音、停顿和校对文字', () => {
  const ep = makeEpisode();
  assert.deepEqual(ep.scenes.map(s=>[s.startFrame,s.endFrame]), [[0,90],[90,180]]);
  assert.equal(ep.scenes[0].props.titleBeats[0].at,30);
  assert.equal(ep.audio.sfxEvents[0].frame,125);
  assert.deepEqual(ep.captions.map(c=>[c.startFrame,c.endFrame]),[[15,50],[90,133]]);
  ep.captions[1].text='校对后的户型';
  assert.deepEqual(alignEpisode(structuredClone(ep),timing,true),ep);
  alignEpisode(ep,timing);
});
for (const [name, mutate] of [
  ['字幕推迟一秒',e=>e.captions[0].startFrame+=30],
  ['漏掉一句',e=>e.captions.pop()],
  ['句序颠倒',e=>e.captions.reverse()],
  ['标题提前',e=>e.scenes[0].props.titleBeats[0].at-=15],
  ['分镜整体延后且仍无缝',e=>{e.scenes[0].endFrame=e.scenes[1].startFrame=120;}],
  ['音效错位',e=>e.audio.sfxEvents[0].frame+=30],
  ['更换原声',e=>e.audio.voiceoverSrc='audio/other.wav'],
  ['丢失关键词引用',e=>delete e.scenes[0].sync],
  ['引用不存在的词',e=>e.scenes[1].sync.startFrame='@2.9'],
  ['用大偏移伪造切点',e=>e.scenes[1].sync.startFrame='@2+30'],
  ['混用不同帧率',e=>e.fps=25],
]) test('拦截'+name,()=>{const ep=makeEpisode();mutate(ep);assert.throws(()=>alignEpisode(ep,timing));});

test('同名目录只使用当期三份文件，时间码或原声变化后停止', t => {
  const root=temp(t);
  for (const dir of ['public/audio','subtitles','work']) fs.mkdirSync(path.join(root,dir),{recursive:true});
  const voice=path.join(root,'public/audio/voiceover.wav');
  fs.writeFileSync(voice,'voice');
  const contents = [
    ['自动时间码字幕.srt','1\n00:00:00,500 --> 00:00:01,000\n光\n'],
    ['自动动效时间轴.json', JSON.stringify([{text:'光',fps:30,startMs:500,endMs:1000,startFrame:15,endFrame:30,tokens:[{text:'光'}]}])],
    ['视频对齐信息.json',JSON.stringify({...timing.manifest,source:{audioStreamIndex:1},toolVersion:'3.0.0',alignment:{sentenceCount:1}})],
  ];
  const files=contents.map(([name,data])=>{const f=path.join(root,'subtitles','测试_'+name);fs.writeFileSync(f,data);return f;});
  assert.throws(()=>readTiming(root));
  fs.writeFileSync(path.join(root,'work/sync.json'),JSON.stringify(indexTiming(files,voice)));
  fs.writeFileSync(path.join(root,'subtitles','0_视频对齐信息.json'),'{}');
  assert.equal(readTiming(root).timeline.length,1);
  fs.writeFileSync(voice,'other');
  assert.throws(()=>readTiming(root),/原声/);
  fs.writeFileSync(voice,'voice');
  fs.appendFileSync(files[1],' ');
  assert.throws(()=>readTiming(root),/时间轴/);
});

test('真实双音轨和非零起点，转写与输出选取同一音轨', t=>{
  const dir=temp(t), file=path.join(dir,'two.mov');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=s=64x64:r=25:d=4',
    '-f','lavfi','-i','sine=frequency=600:duration=2','-f','lavfi','-i','sine=frequency=900:duration=2',
    '-filter_complex','[1:a]asetpts=PTS+0.5/TB[a];[2:a]adelay=1500:all=1,aformat=channel_layouts=stereo[b]',
    '-map','0:v','-map','[a]','-map','[b]','-c:v','libx264','-c:a','pcm_s16le','-disposition:a:0','0','-disposition:a:1','default',file]);
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));
  assert.throws(()=>sourceClock(probe,30,0));
  for(const index of [1,2]) {
    const clock=sourceClock(probe,30,index===1?null:index);
    assert.equal(clock.audioStreamIndex,index);
    assert.equal(clock.durationInFrames,120);
    const a=path.join(dir,'transcribe.wav'), b=path.join(dir,'voice.wav');
    extractTimelineAudio({inputPath:file,wavPath:a,clock});
    extractVoice(file,clock,b);
    for(const track of [a,b]) {
      const raw=execFileSync('ffmpeg',['-v','error','-i',track,'-ac','1','-ar','8000','-f','s16le','-']);
      assert.equal(raw.length,64000);
      let i=0;
      while(i<raw.length && Math.abs(raw.readInt16LE(i))<500) i+=2;
      assert.ok(Math.abs(i/16000-(index-0.5))<0.003);
    }
  }
});

test('相同时长的成片若后半段人声晚一秒，也必须拦截',()=>{
  const x=new Float32Array(48000);
  let state=232;
  for(let i=0;i<x.length;i++){state=(state*16807)%2147483647;x[i]=state/2147483647-0.5;}
  const y=x.slice();
  checkSpeech(x,y,timing.timeline,30);
  y.copyWithin(24000,16000);
  assert.throws(()=>checkSpeech(x,y,timing.timeline,30),/字幕编号：2/);
});

test('剔除纯数字静音中的误识别，并保留完整时长与 --zip 配套三文件', {skip: process.platform === 'win32'}, t => {
  const dir = temp(t);
  for (const sub of ['public/audio', 'subtitles', 'work']) fs.mkdirSync(path.join(dir, sub), {recursive: true});
  const wav = path.join(dir, 'tail-silence.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=600:duration=1',
    '-af', 'adelay=500:all=1,apad=whole_dur=4,atrim=end=4', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);
  const fakeWhisper = path.join(dir, 'fake-whisper.mjs');
  const fakeModel = path.join(dir, 'fake-model.bin');
  fs.writeFileSync(fakeModel, 'model');
  fs.writeFileSync(fakeWhisper, `#!/usr/bin/env node
import fs from 'node:fs';
const args = process.argv.slice(2);
const prefix = args[args.indexOf('-of') + 1];
fs.writeFileSync(prefix + '.json', JSON.stringify({
  transcription: [
    {offsets: {from: 500, to: 1500}, text: '看房', tokens: [
      {id: 100, text: '看', offsets: {from: 500, to: 900}, t_dtw: 90, p: 0.96},
      {id: 101, text: '房', offsets: {from: 900, to: 1500}, t_dtw: 150, p: 0.96},
    ]},
    {offsets: {from: 2200, to: 3400}, text: '幻觉', tokens: [
      {id: 102, text: '幻', offsets: {from: 2200, to: 2800}, t_dtw: 280, p: 0.4},
      {id: 103, text: '觉', offsets: {from: 2800, to: 3400}, t_dtw: 340, p: 0.4},
    ]},
  ],
}));
`, {mode: 0o755});
  const result = transcribe({
    inputPath: wav, name: '静音过滤测试', outputDir: path.join(dir, 'subtitles'),
    fps: 30, zip: true, whisperExecutable: fakeWhisper, modelPath: fakeModel,
  });
  assert.equal(result.manifest.composition.durationInFrames, 120);
  assert.deepEqual(result.timeline.map(c => c.text), ['看房']);
  assert.ok(result.manifest.alignment.warnings.some(w => w.includes('已排除 1 段完全落在数字静音中的识别结果')));
  assert.ok(result.files.some(f => f.endsWith('静音过滤测试_时间码字幕包.zip') && fs.existsSync(f)));
  const voice = path.join(dir, 'public/audio/voiceover.wav');
  extractVoice(wav, result.manifest.source, voice);
  const sync = indexTiming(result.files, voice);
  assert.equal(readTiming(dir, sync).timeline.length, 1);
});
