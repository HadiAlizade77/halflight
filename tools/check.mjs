// node tools/check.mjs <out-dir> sim <shard> <shards> : autopilot over this shard's share of 24 seeds, no drawing
// node tools/check.mjs <out-dir> shots : menu and in-run screenshots
// The parts are independent: run them side by side.
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const mode = process.argv[3] || 'shots', shard = +(process.argv[4] || 0), shards = +(process.argv[5] || 1);
const root = new URL('../www/', import.meta.url).pathname, out = process.argv[2] || '.', mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (q.url === '/favicon.ico') { r.writeHead(204); return r.end(); } if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1.5, hasTouch: true }); const errs = [];
p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 1500)); }); p.on('pageerror', e => errs.push(e.stack));
await p.goto(url); await p.waitForTimeout(mode === 'sim' ? 500 : 2500);
if (mode === 'sim') {
  console.log(JSON.stringify(await p.evaluate(([a, n]) => { const r = []; for (let s = 1; s <= 24; s++) if (s % n === a) r.push(halflight.simulate(s * 101, 180)); return r; }, [shard, shards])).replaceAll('},', '},\n'));
} else {
  await p.screenshot({ path: out + '/menu.png' });
  await p.goto(url + '?run&bot&seed=7'); for (let i = 1; i <= 8; i++) { await p.waitForTimeout(1900); await p.screenshot({ path: `${out}/run${i}.png` }); }
  console.log(JSON.stringify(await p.evaluate(() => ({ ms: halflight.stats.ms, q: halflight.quality(), size: halflight.size(), info: halflight.renderer.info.render, D: halflight.g.D }))));
}
console.log(errs.length ? [...new Set(errs)].join('\n---\n') : 'no errors'); await b.close(); srv.close();
