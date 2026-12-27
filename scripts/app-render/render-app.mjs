// Renders maps with the live web app in a real Chrome and saves the Post-processing view.
//   node render-app.mjs <list.json> <out folder> [pages at once, default 2] [only these ids, comma separated]
// list.json: [{ "id": "yosemite", "url": "https://app.trailprint3d.com/#map=..." }, ...]
// Writes <out>/img/<id>.webp (1200x900), <out>/thumb/<id>.webp (480x360) and <out>/log/<id>.json (where the
// elements came from, warnings).
// Maps that are already there are skipped, so it can be stopped and started again.
// A job's "view" (compass direction) turns the camera there and lowers it to 27 degrees (mountains).
// NO_OSM=1: a map that needs OpenStreetMap (Overpass) is not made; its id goes to <out>/needs-osm.txt.
// Without NO_OSM only pass such ids on purpose, one page at a time, with PAUSE=120 (seconds between maps).
// Needs: npm i playwright-core, and Chrome (or Edge: set BROWSER_CHANNEL=msedge). Nothing is counted in the app's usage stats: /api/track,
// sendBeacon and Google Analytics are blocked. Use Chrome, not the Claude app's built-in browser:
// there Overture maps silently fall back to OpenStreetMap (no nested workers).
import fs from 'node:fs';import path from 'node:path';import { chromium } from 'playwright-core';
const [list, out, n = '2', only] = process.argv.slice(2);
const want = only && new Set(only.split(','));
const NO_OSM = process.env.NO_OSM === '1', osmList = path.join(out, 'needs-osm.txt');
const later = new Set(fs.existsSync(osmList) ? fs.readFileSync(osmList, 'utf8').split('\n').filter(Boolean) : []);
const jobs = JSON.parse(fs.readFileSync(list, 'utf8')).filter((j) => (!want || want.has(j.id)) && !fs.existsSync(path.join(out, 'log', j.id + '.json')) && !(NO_OSM && later.has(j.id)));
for (const d of ['img', 'thumb', 'log']) fs.mkdirSync(path.join(out, d), { recursive: true });
const capture = fs.readFileSync(new URL('./app-capture.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
const blank = await (await browser.newContext()).newPage(); // turns the screenshots into WebP
const total = jobs.length; let done = 0, limited = ''; // a server that answers 429 (too many requests) stops the run
async function one(job) {
  // a fresh context per map: no settings are left over from the map before
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2, locale: 'en-US' });
  const t = Date.now(), info = { id: job.id, overture: 0, overtureBad: 0, osm: 0, worldcover: 0, tilesBad: 0, console: [] };
  try {
    await ctx.route(/\/api\/track|google-analytics|googletagmanager/, (r) => r.abort());
    let osm; const needsOsm = new Promise((_, no) => { osm = no; }); needsOsm.catch(() => {});
    if (NO_OSM) await ctx.route(/overpass/, (r) => { r.abort(); osm(new Error('needs OpenStreetMap')); });
    await ctx.addInitScript(() => { navigator.sendBeacon = () => true; });
    ctx.on('response', (r) => {
      const u = r.url(), bad = r.status() >= 400;
      if (r.status() === 429 && !limited) { limited = new URL(u).host; jobs.length = 0; console.log('STOP: 429 from', limited, 'at', job.id); }
      if (/\/api\/overture/.test(u)) bad ? info.overtureBad++ : info.overture++;
      else if (/overpass/.test(u)) info.osm++;
      else if (/planetarycomputer|worldcover/i.test(u)) info.worldcover++;
      else if (/mapterhorn|elevation-tiles/.test(u) && bad) info.tilesBad++;
    });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (/warn|error/.test(m.type()) && info.console.length < 15) info.console.push(m.text().slice(0, 200)); });
    page.on('dialog', (d) => { info.console.push('dialog: ' + d.message().slice(0, 200)); d.accept().catch(() => {}); });
    await page.goto(job.url, { waitUntil: 'load', timeout: 60000 });
    await page.waitForSelector('#send', { timeout: 30000 });
    await page.waitForTimeout(2500);
    for (const name of [/^decline$/i, /^got it$/i, /^close$/i]) await page.getByRole('button', { name }).first().click({ timeout: 400 }).catch(() => {});
    await page.click('#send');
    await Promise.race([page.waitForURL(/post_process/, { timeout: 240000 }), needsOsm]);
    await page.waitForSelector('#viewport canvas', { timeout: 60000 });
    await page.waitForTimeout(4000);
    info.text = (await page.evaluate(() => [...document.querySelectorAll('[class*=toast],[class*=warn],[role=alert],[role=status]')].map((e) => e.textContent.trim()).filter(Boolean).join(' | '))).slice(0, 600);
    if (limited) throw new Error('stopped, 429 from ' + limited);
    await page.evaluate(`(async()=>{const VIEW=${job.view??null};${capture}})()`);
    await page.waitForTimeout(600);
    const png = (await page.screenshot({ type: 'png' })).toString('base64');
    const small = await blank.evaluate(async (data) => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
      const as = (w, h, q) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); return c.convertToBlob({ type: 'image/webp', quality: q }).then((b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(b); })); };
      return [await as(1200, 900, 0.82), await as(480, 360, 0.8)];
    }, png);
    fs.writeFileSync(path.join(out, 'img', job.id + '.webp'), Buffer.from(small[0], 'base64'));
    fs.writeFileSync(path.join(out, 'thumb', job.id + '.webp'), Buffer.from(small[1], 'base64'));
    info.seconds = Math.round((Date.now() - t) / 1000);
    fs.writeFileSync(path.join(out, 'log', job.id + '.json'), JSON.stringify(info));
    console.log(++done + '/' + total, job.id, info.seconds + 's', 'overture', info.overture, 'osm', info.osm, 'bad tiles', info.tilesBad);
  } catch (e) { if (/needs OpenStreetMap/.test(e)) fs.appendFileSync(osmList, job.id + '\n'); console.log('FAIL', job.id, String(e).split('\n')[0], info.console.slice(-2).join(' / ')); } finally { await ctx.close(); }
}
await Promise.all(Array.from({ length: +n }, async () => { while (jobs.length) { await one(jobs.shift()); if (process.env.PAUSE && jobs.length) await new Promise((ok) => setTimeout(ok, process.env.PAUSE * 1000)); } }));
await browser.close();
if (limited) process.exitCode = 2;
