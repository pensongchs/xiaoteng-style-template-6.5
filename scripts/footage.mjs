import {digest, themes} from './media-plan.mjs';

// 仅存来源页和构图标签。每次选中时再核对单条许可、画幅及可用时长。
const catalog = [
  ['huge-city-at-dusk-in-an-aerial-view-49842', 10, 'city night office'],
  ['aerial-shot-of-a-city-at-night-42342', 15, 'night city road'],
  ['aerial-panorama-of-an-apartments-area-in-a-city-42329', 24, 'home'],
  ['aerial-panorama-of-a-residential-area-in-a-city-42335', 23, 'home'],
  ['aerial-view-of-the-glass-corporate-buildings-of-a-big-49845', 21, 'office night city'],
  ['slow-aerial-tour-over-a-big-city-49797', 10, 'city office'],
  ['big-buildings-of-a-sunny-city-from-above-49832', 16, 'office city'],
  ['aerial-shot-to-a-big-highway-in-a-city-49798', 20, 'road'],
  ['zoom-out-aerial-view-of-a-city-road-intersection-50995', 22, 'road night'],
  ['construction-zone-in-a-city-in-an-aerial-shot-42333', 13, 'building'],
  ['buildings-under-construction-aerial-view-4010', 10, 'building'],
  ['huge-city-with-a-large-park-in-an-aerial-shot-40666', 16, 'home city'],
  ['aerial-panoramic-view-of-a-big-city-49822', 30, 'city office'],
  ['big-city-with-skyscrapers-in-an-aerial-panoramic-shot-49833', 13, 'office city'],
];

export function shortlist(job) {
  return catalog
    .map(([slug, seconds, tags]) => {
      const id = slug.split('-').at(-1);
      const rank = tags.split(' ').indexOf(job.topic);
      return {
        id,
        seconds,
        rank,
        page: 'https://mixkit.co/free-stock-video/' + slug + '/',
        url: 'https://assets.mixkit.co/videos/' + id + '/' + id + '-1080.mp4',
        license: 'Mixkit Stock Video Free License',
        order: digest(job.target + slug),
      };
    })
    .filter((c) => c.rank >= 0 && c.seconds >= job.durationSec)
    .sort((a, b) => a.rank - b.rank || a.order.localeCompare(b.order));
}

async function get(url, headers = {}) {
  const response = await fetch(url, {headers, signal: AbortSignal.timeout(14000)});
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response;
}
export async function confirmSource(candidate) {
  const html = await (await get(candidate.page)).text();
  if (
    !html.includes('data-license="videoFree"') ||
    html.includes('data-license="videoRestricted"') ||
    !html.includes('1920x1080') ||
    !html.includes('/videos/' + candidate.id + '/')
  ) {
    throw Error('原站未确认该条免费授权和全高清规格');
  }
}

const cache = new Map();
export async function searchVideos(job) {
  if (!process.env.PEXELS_API_KEY) return [];
  const query = themes[job.topic];
  if (!cache.has(query)) {
    const params = new URLSearchParams({query, orientation: 'landscape', size: 'large', per_page: '20'});
    const data = await (
      await get('https://api.pexels.com/v1/videos/search?' + params, {
        Authorization: process.env.PEXELS_API_KEY,
      })
    ).json();
    cache.set(query, data.videos);
    console.log('视频来源 Pexels · https://www.pexels.com/');
  }
  return cache.get(query).flatMap((v) => {
    if (
      v.duration < job.durationSec ||
      !/drone|aerial|skyline|bird[s-]*eye|skyscraper/i.test(v.url) ||
      /selfie|vlog|walking|handheld|phone|portrait/i.test(v.url)
    )
      return [];
    const file = v.video_files
      .filter((f) => f.file_type === 'video/mp4' && f.width >= 1920 && f.height >= 1080 && f.width > f.height)
      .sort((a, b) => a.width - b.width)[0];
    if (!file) return [];
    return [{page: v.url, url: file.link, author: v.user?.name, license: 'https://www.pexels.com/license/'}];
  });
}
