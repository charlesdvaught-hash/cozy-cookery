import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-gl=angle'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.locator('#play-btn').dispatchEvent('click');
await page.waitForTimeout(1200);
// add 6 different ingredients incl. previously-invisible ones
for (const i of [0, 1, 4, 5, 12, 13]) { // broth, potato, mushroom, herb, chicken, tofu
  await page.locator('.ing-btn').nth(i).dispatchEvent('click');
  await page.waitForTimeout(300);
}
await page.waitForTimeout(600);
await page.screenshot({ path: 'pile.png' });
console.log('errors:', errors.length, errors.slice(0, 3));
await browser.close();
