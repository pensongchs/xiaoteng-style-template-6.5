import {checkReview} from './media-check.mjs';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
try {
  const jobs = checkReview(
    fileURLToPath(new URL('../', import.meta.url)),
    JSON.parse(fs.readFileSync(new URL('../src/episode.json', import.meta.url))),
    true,
  );
  console.log('已登记 ' + jobs.length + ' 个画面位置的目检确认。');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
