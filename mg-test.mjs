import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const shot = (p, n) => p.screenshot({ path: `mg-${n}.png` });
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-gl=angle'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.locator('#play-btn').dispatchEvent('click');
await page.waitForTimeout(1200);
ok('game starts', await page.locator('#hud').isVisible().catch(() => true));

// add carrot (tap)
await page.locator('#ing-bar .ing-btn').first().dispatchEvent('click');
await page.waitForTimeout(400);

// ---- CHOP: overlay opens, swipe to slice ----
await page.locator('.act-btn[data-act="chop"]').dispatchEvent('click');
await page.waitForTimeout(400);
ok('chop overlay opens', await page.locator('.mg-overlay').isVisible());
ok('done starts disabled', await page.locator('.mg-done').isDisabled());
const box = await page.locator('.mg-canvas').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height * 0.52;
// three swipes across the log at different x positions → 3 cuts
for (const off of [-50, 0, 50]) {
  await page.mouse.move(cx + off - 70, cy);
  await page.mouse.down();
  await page.mouse.move(cx + off + 70, cy - 6, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
}
await shot(page, 'chop');
ok('chop done enables after cuts', !(await page.locator('.mg-done').isDisabled()));
await page.locator('.mg-done').dispatchEvent('click');
await page.waitForTimeout(900);
ok('chop overlay closes', !(await page.locator('.mg-overlay').count()));
ok('chop floater', (await page.locator('#floaters').textContent()).includes('Chopped'));

// ---- STIR: circular drags around bowl ----
await page.locator('.act-btn[data-act="stir"]').dispatchEvent('click');
await page.waitForTimeout(400);
ok('stir overlay opens', await page.locator('.mg-overlay').isVisible());
const sb = await page.locator('.mg-canvas').boundingBox();
const scx = sb.x + sb.width / 2, scy = sb.y + sb.height * 0.45;
const RX = 100, RY = 64; // world r≈1.0 circle, perspective-foreshortened
await page.mouse.move(scx + RX, scy);
await page.mouse.down();
for (let i = 1; i <= 120; i++) {
  const a = (i / 120) * Math.PI * 4.6; // ~2.3 turns
  await page.mouse.move(scx + Math.cos(a) * RX, scy + Math.sin(a) * RY);
  await page.waitForTimeout(14);
}
await page.mouse.up();
await shot(page, 'stir');
ok('stir done enables after turns', !(await page.locator('.mg-done').isDisabled()));
await page.locator('.mg-done').dispatchEvent('click');
await page.waitForTimeout(900);

// ---- BOIL: set burner dial into the simmer band, hold ~6s ----
await page.locator('.act-btn[data-act="boil"]').dispatchEvent('click');
await page.waitForTimeout(400);
ok('boil overlay opens', await page.locator('.mg-overlay').isVisible());
const bb = await page.locator('.mg-canvas').boundingBox();
const dialX = bb.x + bb.width * 0.8;
const dialY0 = bb.y + bb.height * 0.18, dialY1 = bb.y + bb.height * 0.74;
await page.mouse.move(dialX, dialY1 - 0.65 * (dialY1 - dialY0));
await page.mouse.down();
await page.waitForTimeout(250);
await page.mouse.up(); // dial stays where you set it
await page.waitForTimeout(6500);
await shot(page, 'boil');
ok('boil done enables after simmer', !(await page.locator('.mg-done').isDisabled()));
await page.locator('.mg-done').dispatchEvent('click');
await page.waitForTimeout(900);
ok('boil overlay closes', !(await page.locator('.mg-overlay').count()));

// ---- COOK: lift in the golden zone (~4.5s in) ----
await page.locator('.act-btn[data-act="cook"]').dispatchEvent('click');
await page.waitForTimeout(400);
ok('cook overlay opens', await page.locator('.mg-overlay').isVisible());
ok('lift button ready', !(await page.locator('.mg-done').isDisabled()));
await page.waitForTimeout(4500);
await shot(page, 'cook');
await page.locator('.mg-done').dispatchEvent('click');
await page.waitForTimeout(900);
ok('cook floater', (await page.locator('#floaters').textContent()).includes('Cooked'));

// ---- PLATE ----
await page.locator('.act-btn[data-act="plate"]').dispatchEvent('click');
await page.waitForTimeout(1200);
const dishes = await page.locator('#dishes-count').textContent();
ok('dish served (count=1)', dishes.trim() === '1');
await shot(page, 'served');

ok('zero page errors', errors.length === 0);
if (errors.length) console.log(errors.slice(0, 6).join('\n'));
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail ? 1 : 0);
