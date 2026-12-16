// Smoke test: loads the game in headless Chrome (desktop + phone), starts a run,
// exercises pause / restart / thumbstick, and fails on any console error.
// Setup:  cd tools && npm install
// Run:    (from the game folder) python3 -m http.server 8123   then   node tools/smoke-test.mjs
// Env:    CHROME_PATH (default /usr/bin/google-chrome), GAME_URL (default http://localhost:8123/)
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const URL = process.env.GAME_URL || 'http://localhost:8123/';
const out = new globalThis.URL('./out/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
let failed = false;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed = true; };

for (const mode of ['desktop', 'phone']) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  if (mode === 'phone') await page.emulate({ viewport: { width: 844, height: 390, isMobile: true, hasTouch: true, isLandscape: true }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile' });
  else await page.setViewport({ width: 1280, height: 720 });
  await page.goto(URL + '?god&wave=5', { waitUntil: 'load' });
  await wait(1500);
  await page.evaluate(() => document.getElementById('playbtn').click());
  await wait(1500);
  const st = () => page.evaluate(() => ({ state: window.__tg.S.state, paused: window.__tg.S.paused, yaw: window.__tg.S.yaw }));
  check((await st()).state === 'wave', `${mode}: run starts`);
  // spawn one of each enemy type and let the game run
  await page.evaluate(() => ['tank', 'armored', 'craft', 'heli', 'transport', 'runner', 'sapper', 'bomber', 'boss'].forEach(t => window.__tg.spawnEnemy(t, { lane: 'C' })));
  await page.evaluate(() => { window.__tg.S.firing = true; });
  await wait(4000);
  await page.screenshot({ path: `${out}${mode}-play.jpg`, type: 'jpeg', quality: 70 });
  if (mode === 'phone') {
    const cdp = await page.target().createCDPSession();
    const y0 = (await st()).yaw;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 300, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 300, id: 1 }] });
    await wait(1500);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check((await st()).yaw < y0 - 0.2, 'phone: thumbstick turns the turret');
    await page.tap('#pausebtn');
  } else {
    await page.keyboard.press('p');
  }
  await wait(300);
  check((await st()).paused, `${mode}: pause opens`);
  await page.screenshot({ path: `${out}${mode}-pause.jpg`, type: 'jpeg', quality: 70 });
  await page.evaluate(() => document.getElementById('restartbtn').click());
  await wait(500);
  const s2 = await st();
  check(s2.state === 'wave' && !s2.paused, `${mode}: restart works`);
  check(errs.length === 0, `${mode}: no console errors` + (errs.length ? '\n  ' + errs.join('\n  ') : ''));
  await page.close();
}
await browser.close();
console.log(failed ? 'SMOKE TEST FAILED' : 'SMOKE TEST PASSED', `(screenshots in tools/out/)`);
process.exit(failed ? 1 : 0);
