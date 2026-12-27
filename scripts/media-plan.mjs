import {createHash} from 'node:crypto';

export const digest = (data) => createHash('sha256').update(data).digest('hex');
export const themes = {
  road: 'aerial city highway junction traffic drone',
  building: 'aerial construction cranes skyline drone',
  home: 'residential apartment district aerial park drone',
  office: 'modern glass office financial district drone',
  night: 'night city lights aerial skyline drone',
  city: 'cinematic skyline sunset aerial city drone',
};
function themeFor(text, module) {
  if (/通勤|道路|车流|路网|地铁|交通|高架|过江|出行|路口|分岔/.test(text) || module === 'prismForkRibbons')
    return 'road';
  if (/工地|开工|在建|施工|塔吊|停工|建设|交付|期房/.test(text)) return 'building';
  if (/社区|住宅|小区|楼间距|物业|宜居|学区|二手房|改善|居住|绿化/.test(text)) return 'home';
  if (/金融|产业|写字楼|商务|办公|商业|企业|融资|资金|利率|银行|贷款|经济/.test(text)) return 'office';
  if (/夜|风险|下行|下跌|压力|低迷|收缩|下滑/.test(text)) return 'night';
  return 'city';
}

export function slots(scene) {
  return ['splitPhotoDuel', 'dualCitySparkHud'].includes(scene.module)
    ? [
        [scene.props, 'leftBackdrop', 'left'],
        [scene.props, 'rightBackdrop', 'right'],
      ]
    : [[scene, 'backdrop', 'main']];
}
const isFile = (bd) => bd?.src && !bd.src.startsWith('ambient:') && !/^(video|images)\/auto65-/.test(bd.src);
function chooseRole(s, side, text, bd) {
  if (s.mediaRole && s.mediaRole !== 'auto') return s.mediaRole;
  if (isFile(bd)) return bd.kind;
  if (side !== 'main' || s.imageBrief || s.props?.callouts?.length) return 'image';
  if (s.module === 'openingHook') return 'video';
  if (
    [
      'newsprintCommunique',
      'archiveDiff',
      'rateWaterfallPair',
      'swissPressureGauge',
      'policyCompassOrbit',
      'divergingBar3D',
      'economistLadder3D',
      'fiscalSankeyFlow',
      'brassBalanceScale',
      'threeMaterialPillars',
      'ivoryMagazineOutro',
      'slashedConsensus',
      'hostMagazineCard',
    ].includes(s.module)
  )
    return 'mg';
  if (/采光|遮挡|朝向|户型|动线|楼间距|渗水|漏水|裂缝|阳台|厨房|卫生间|精装|毛坯|噪音|楼道|外墙/.test(text))
    return 'image';
  return 'video';
}

// 只根据实际渲染的槽位生成任务。保留人工指定的文件和取景参数。
export function planMedia(ep) {
  const jobs = [],
    ids = new Set();
  for (const s of ep.scenes) {
    if (!s.id || ids.has(s.id)) throw Error('分镜编号缺失或重复：' + s.id);
    ids.add(s.id);
    const marks = s.props?.callouts ?? [];
    if (marks.length && !['splitPhotoDuel', 'kineticStatement'].includes(s.module))
      throw Error(s.id + ' 请在单图大字或双屏对比模块标图');
    for (const m of marks) {
      if (
        !m.label?.trim() ||
        m.label.length > 10 ||
        ![m.x, m.y, m.labelX, m.labelY].every(Number.isFinite) ||
        m.x < 30 ||
        m.x > 1890 ||
        m.y < 90 ||
        m.y > 905 ||
        m.labelY < 135 ||
        m.labelY > 855 ||
        Math.min(m.labelX, 1920 - m.labelX) < m.label.length * 18 + 65 ||
        !Number.isInteger(m.at) ||
        (m.outAt ?? s.endFrame) - m.at < 17
      )
        throw Error(s.id + ' 请检查标图文字、坐标，并给标注留足 17 帧入场和停留时间');
    }
    const text = ep.captions
      .filter((c) => c.startFrame < s.endFrame && c.endFrame > s.startFrame)
      .map((c) => c.text)
      .join(' ');
    for (const [obj, key, side] of slots(s)) {
      const old = obj[key] ?? {};
      const kind = chooseRole(s, side, text, old);
      if (!['mg', 'video', 'image'].includes(kind)) throw Error(s.id + ' 请指定 video、image 或 mg');
      if (marks.length && kind !== 'image') throw Error(s.id + ' 固定标注需使用配图');
      if (kind === 'mg' && side !== 'main') throw Error(s.id + ' 双屏请配两张图或两段实景');
      const label = side === 'main' ? '' : s.props[side + 'Header']?.title || s.props[side + 'Title'] || side;
      const topic = s.mediaTopic ?? themeFor(label || text, s.module);
      if (!Object.hasOwn(themes, topic)) throw Error(s.id + ' 无效取材主题 ' + topic);
      const keep = kind !== 'mg' && isFile(old) && old.kind === kind;
      const seed = digest(JSON.stringify([ep.episodeId, s.id, side, text, label, topic, s.imageBrief])).slice(
        0,
        14,
      );
      const preset =
        {ivory: 'lightIvory', jade: 'emeraldNight', bronze: 'duskGold', vermilion: 'crimsonRain'}[
          s.primarySurface
        ] ?? 'warmCharcoal';
      const src = keep
        ? old.src
        : kind === 'mg'
          ? 'ambient:' +
            (s.module === 'ivoryMagazineOutro'
              ? 'lightIvory'
              : preset === 'lightIvory'
                ? 'warmCharcoal'
                : preset)
          : kind === 'video'
            ? 'video/auto65-' + seed + '.mp4'
            : 'images/auto65-' + seed + '.png';
      const bd = {...old, kind, src};
      if (kind === 'video') {
        bd.zoomFrom ??= 1;
        bd.zoomTo ??= 1;
        bd.scrim ??=
          s.module === 'openingHook' || s.module === 'kineticStatement' ? 'balancedCenter' : 'warmDarkStage';
      }
      if (kind === 'image' && s.props?.callouts?.length) {
        Object.assign(bd, {zoomFrom: 1, zoomTo: 1, panXFrom: 0, panXTo: 0, panYFrom: 0, panYTo: 0});
      }
      obj[key] = bd;
      const offset = kind === 'video' ? (bd.startFromVideoFrame ?? 0) : 0;
      if (!Number.isInteger(offset) || offset < 0) throw Error(s.id + ' 素材起播帧错误');
      const frames = s.endFrame - s.startFrame + (s.outTransition && s.outTransition !== 'none' ? 6 : 0);
      const job = {scene: s.id, side, kind, target: src, text, label, offset, frames};
      if (kind === 'video')
        Object.assign(job, {topic, query: themes[topic], durationSec: (frames + offset) / ep.fps});
      if (kind === 'image' && !keep)
        job.prompt = [
          '中文房产讲解配图，建筑摄影质感，真实尺度与材质，自然光，画面干净，无文字、标线、标识和水印。',
          side === 'main'
            ? '16:9 横构图，为标题、标注和底部字幕留白。'
            : '左右对照使用同一机位、比例和光线。只生成单幅，关键对象留在中央 45% 宽度。当前主体为' +
              label +
              '。',
          s.imageBrief || '按以下台词提炼需要讲解的空间细节',
          text,
        ].join(' ');
      jobs.push(job);
    }
  }
  return jobs;
}

export function verifyPlan(ep) {
  const copy = structuredClone(ep);
  const jobs = planMedia(copy);
  if (JSON.stringify(copy.scenes) !== JSON.stringify(ep.scenes))
    throw Error('取材与分镜不一致，请重新运行 npm run align');
  if (!jobs.some((j) => j.kind === 'video'))
    throw Error('全片缺少实景视频。请在开篇或转场安排优质航拍辅助标题，保留重点配图和 MG。');
  return jobs;
}
