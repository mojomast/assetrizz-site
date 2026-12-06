/** Headless check: loads the site, clicks every widget, fails on any console error or 4xx.
 *  usage: node scripts/check.mjs <url> [outdir] [only-hero]   (needs Chrome; set CHROME_BIN if not /usr/bin/google-chrome) */
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
const url = process.argv[2] || 'http://127.0.0.1:8767/assetrizz-site/';
const out = process.argv[3] || 'shots/';
const heroOnly = process.argv[4] === 'hero';
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const problems = [], notes = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text() + ' ' + (m.location()?.url || '')); if (m.type() === 'warning') notes.push('warn: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()} ${r.url()}`); });
page.on('requestfailed', (r) => problems.push(`failed ${r.url()} ${r.failure()?.errorText}`));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
await page.setViewport({ width: 1440, height: 900 });
await page.goto(url, { waitUntil: 'networkidle0', timeout: 90000 });
await page.evaluate(() => document.fonts.ready); await wait(1500);
await page.screenshot({ path: out + '01-hero.png' });
if (heroOnly) { console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'ok'); await browser.close(); process.exit(0); }
const at = async (sel, name, prep, offset = 90) => {
  await page.evaluate((s, o) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - o); }, sel, offset);
  await wait(1300); if (prep) await prep(); if (name) await page.screenshot({ path: out + name });
};
const click = async (sel) => { await page.waitForSelector(sel); await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await wait(150); await page.click(sel); };
// sound toggle (muted by default -> on)
const mutedFirst = await page.$eval('#snd', (b) => b.textContent);
await click('#snd'); await wait(500);
const mutedAfter = await page.$eval('#snd', (b) => b.textContent);
notes.push(`sound button: "${mutedFirst}" -> "${mutedAfter}"`);
// stage select
await at('#select', '02-select.png', async () => { await page.hover('.tile:nth-child(5)'); await wait(400); });
// what
await at('#what', null, async () => { await page.click('.dialog'); await wait(400); }, 60);
await at('.stats', '03-what.png', null, 200);
// vault
await at('#vault .vault-ui', null, null, 140);
await page.type('#q', 'tree'); await wait(700);
await click('#slots .slot:nth-child(3)'); await wait(300);
await click('#f-style [data-style="pixel_16bit"]'); await wait(300); await click('#f-style [data-style="all"]');
await page.$eval('#q', (e) => (e.value = '')); await page.type('#q', 'ranger'); await wait(500);
await at('#vault .vault-ui', '04-vault.png', null, 120);
await page.$eval('#q', (e) => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });
await click('#packs .pack.has'); await wait(500);
// run
await at('#runlist', null, null, 160);
await click('#runlist li:nth-child(8) button'); await wait(500);
await click('#run-next'); await click('#run-prev');
await at('#runview', '05-run.png', async () => { await click('#runlist li:nth-child(8) button'); await wait(500); }, 160);
await click('#run-play'); await wait(2200); await click('#run-play');
await click('#c-first'); await wait(400);
await at('#compose', '06-compose.png', async () => { await click('#c-fixed'); await wait(3200); }, 140);
for (const k of ['SCHEMA_SCENE', 'SCHEMA_AUDIO', 'SCHEMA_SEARCH']) { await click(`[data-schema="${k}"]`); await wait(150); }
// playtest
await at('#cmp', null, null, 140);
await page.$eval('#cmp input', (e) => { e.value = 35; e.dispatchEvent(new Event('input', { bubbles: true })); });
await at('#playtest .play', '07-playtest.png', async () => {
  const fr = page.frames().find((f) => f.url().includes('meadow-ranger'));
  await fr.click('canvas'); await page.keyboard.press('Enter'); await page.keyboard.down('ArrowUp'); await wait(1200); await page.keyboard.up('ArrowUp');
}, 140);
await click('#g-before'); await wait(1500); await click('#g-after'); await wait(1500); await click('#g-reload'); await wait(1200);
// audio
await at('#pads', '08a-pads.png', null, 140);
await wait(800);
await click('.vbtn:nth-of-type(1)'); await wait(300);
await click('.pad:nth-child(3) .vbtn'); await wait(300);
await click('#m-play'); await wait(1500);
await at('#audio .roll', '08-audio.png', null, 140);
await click('#m-stop');
// safe
for (const m of ['local', 'offline', 'on_demand']) { await click(`[data-m="${m}"]`); await click('#mode-try'); await wait(2200); }
await click('[data-m="offline"]'); await click('#mode-try'); await wait(2200);
await at('#modes', '09-safe.png', null, 140);
// quickstart
await click('#t-pre'); await wait(300);
await at('#qs', '10-quickstart.png', null, 120);
await click('#t-rel');
await page.$eval('.cp button', (b) => b.scrollIntoView({ block: 'center' })); await page.click('.cp button'); await wait(200);
// faq + credits + coins
await page.$$eval('#faq summary', (s) => s.forEach((x, i) => i < 3 && x.click())); await wait(300);
await at('#credits', '11-credits.png', null, 90);
const coinCount = await page.$$eval('[data-coin]', (c) => c.length);
for (let i = 0; i < coinCount; i++) await page.evaluate((i) => document.querySelectorAll('[data-coin]')[i].click(), i);
await wait(500);
notes.push('score after coins: ' + await page.$eval('#score', (e) => e.textContent));
// keyboard on stage select
await at('#select', null, null, 100); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
// mobile
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(url, { waitUntil: 'networkidle0' }); await wait(1500);
await page.screenshot({ path: out + '12-mobile-hero.png' });
for (const [id, name] of [['#vault', '13-mobile-vault.png'], ['#audio', '14-mobile-audio.png']]) {
  await page.evaluate((id) => window.scrollTo(0, document.querySelector(id).offsetTop + 120), id); await wait(1200); await page.screenshot({ path: out + name });
}
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
notes.push('mobile horizontal overflow px: ' + overflow);
console.log(notes.join('\n'));
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'zero console errors, zero 4xx/failed requests');
await browser.close(); process.exit(problems.length ? 1 : 0);
