import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = path.join(root, 'experiment', 'try-journey-e2e');
const shotDir = path.join(outDir, 'screenshots');
fs.mkdirSync(shotDir, { recursive: true });

const BASE = process.env.E2E_BASE ?? 'http://127.0.0.1:3107';
const results = [];
const ok = (id, desc, pass, detail = '') => {
  results.push({ id, desc, pass, detail: String(detail) });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${desc}${pass ? '' : ` — ${detail}`}`);
};

const CORRECT = 'At fixed voltage, Ohm law says I = V / R, so when resistance doubles from 3 to 6 ohms the current decreases and halves from 2 A to 1 A.';
const WRONG = 'The current increases because more resistance pushes harder.';

async function newPage(browser, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/try`, { waitUntil: 'networkidle' });
  return { ctx, page };
}

async function stageIndicator(page) {
  return (await page.locator('.stageNav .monoDim').innerText()).trim();
}

async function assertNoOverflow(page, id, label) {
  const m = await page.evaluate(() => ({
    sw: document.scrollingElement.scrollWidth,
    cw: document.scrollingElement.clientWidth,
  }));
  ok(id, `${label}: no horizontal overflow`, m.sw <= m.cw, `scrollWidth=${m.sw} clientWidth=${m.cw}`);
}

async function noFalseRewards(page, id) {
  const body = await page.locator('body').innerText();
  const awardPatterns = [/congratulations/i, /you earned/i, /badge earned/i, /\bstreak\b/i, /\bXP\b/, /level up/i, /score:\s*\d/i];
  const hits = awardPatterns.filter((r) => r.test(body));
  const disclaimer = body.includes('No badge, score or verified achievement is issued.');
  ok(id, 'no badges/verified scores/achievements awarded (disclaimer present)', hits.length === 0 && disclaimer,
    hits.length ? `award-like text found: ${hits.map(String).join(', ')}` : (disclaimer ? '' : 'disclaimer missing'));
}

async function runJourney(browser, width, tag) {
  const { ctx, page } = await newPage(browser, width, 900);
  const L = `${tag}`;

  // 01 load + headline + disclaimer
  const h1 = (await page.locator('h1').innerText()).trim();
  ok(`${L}01`, `${L}: /try loads with sample lesson headline`, h1.includes('Why does a lamp get dimmer'), h1);
  await noFalseRewards(page, `${L}02`);
  await assertNoOverflow(page, `${L}03`, `${L} initial load`);

  // 04 stage track shows all four stages, current = Understand
  const track = (await page.locator('ol.stageTrack').innerText()).toLowerCase();
  ok(`${L}04`, `${L}: stage track lists Understand/Explore/Check/Review`,
    ['understand', 'explore', 'check', 'review'].every((s) => track.includes(s)), track.replace(/\s+/g, ' '));
  ok(`${L}05`, `${L}: starts at stage 1/4`, (await stageIndicator(page)) === '1 / 4', await stageIndicator(page));
  ok(`${L}06`, `${L}: Back disabled at first stage`, await page.getByRole('button', { name: '← Back' }).isDisabled());

  // screenshots
  await page.screenshot({ path: path.join(shotDir, `${L}-1-understand.png`), fullPage: true });

  // 07 stage content: Understand text present
  ok(`${L}07`, `${L}: Understand card shows lesson prose`, (await page.locator('#understand-h').innerText()) === 'Understand' &&
    (await page.locator('.stageCard').innerText()).includes('potential difference'));

  // 08 forward to Explore
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.waitForTimeout(120);
  ok(`${L}08`, `${L}: Next advances to Explore (2/4)`, (await stageIndicator(page)) === '2 / 4' &&
    (await page.locator('#explore-h').innerText()) === 'Explore');
  ok(`${L}09`, `${L}: Explore shows worked example`, (await page.locator('.stageCard').innerText()).includes('6 / 3 = 2 A'));
  await page.screenshot({ path: path.join(shotDir, `${L}-2-explore.png`), fullPage: true });

  // 10 back returns to Understand (content preserved navigation)
  await page.getByRole('button', { name: '← Back' }).click();
  await page.waitForTimeout(120);
  ok(`${L}10`, `${L}: Back returns to Understand (1/4)`, (await stageIndicator(page)) === '1 / 4');
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.waitForTimeout(120);

  // 11-13 keyboard-only: fresh-load tab walk — first Tab reaches brand link, controls show :focus-visible
  await page.reload({ waitUntil: 'networkidle' });
  const tabWalk = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      return {
        text: (el.textContent ?? '').trim().slice(0, 25) || el.id || el.tagName,
        focusVisible: el.matches(':focus-visible'),
        visible: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none',
      };
    });
    if (info === null) break;
    tabWalk.push(info);
  }
  ok(`${L}11`, `${L}: keyboard Tab walks page controls`, tabWalk.length >= 2, JSON.stringify(tabWalk));
  ok(`${L}12`, `${L}: brand link is first in tab order`, tabWalk[0]?.text.includes('PHYSI Learn'), JSON.stringify(tabWalk[0]));
  const allVisible = tabWalk.every((t) => t.visible);
  ok(`${L}12b`, `${L}: every focused control shows visible focus indicator`, allVisible,
    JSON.stringify(tabWalk.filter((t) => !t.visible)));
  const nextIdx = tabWalk.findIndex((t) => t.text.includes('Next'));
  ok(`${L}13`, `${L}: Next reachable by keyboard`, nextIdx !== -1, JSON.stringify(tabWalk));

  // navigate to Check stage
  while ((await stageIndicator(page)) !== '3 / 4') {
    if (!(await page.getByRole('button', { name: 'Next →' }).isDisabled())) {
      await page.getByRole('button', { name: 'Next →' }).click();
      await page.waitForTimeout(120);
    } else break;
  }
  ok(`${L}14`, `${L}: reached Check (3/4)`, (await stageIndicator(page)) === '3 / 4');
  await page.screenshot({ path: path.join(shotDir, `${L}-3-check-empty.png`), fullPage: true });

  // 15 accessible name of answer field
  const accName = await page.locator('#answer').evaluate((el) => {
    const label = el.labels && el.labels[0] ? el.labels[0].textContent.trim() : '';
    return el.getAttribute('aria-label') ?? (label || el.getAttribute('placeholder') || '');
  });
  ok(`${L}15`, `${L}: answer textarea has accessible name`, accName.length > 0, `accName="${accName}"`);

  // 16 submit disabled while empty
  ok(`${L}16`, `${L}: Check button disabled on empty answer`, await page.getByRole('button', { name: 'Check my answer' }).isDisabled());

  // 17 wrong answer → retry feedback, no reward
  await page.locator('#answer').fill(WRONG);
  await page.getByRole('button', { name: 'Check my answer' }).click();
  await page.locator('[role="status"].retryText').waitFor({ timeout: 3000 });
  const retry = await page.locator('[role="status"].retryText').innerText();
  ok(`${L}17`, `${L}: incorrect answer → retry feedback (role=status)`, retry.includes('Not quite there yet'), retry);
  await noFalseRewards(page, `${L}18`);
  await page.screenshot({ path: path.join(shotDir, `${L}-3-check-wrong.png`), fullPage: true });

  // 19 correct answer → ok feedback
  await page.locator('#answer').fill(CORRECT);
  await page.getByRole('button', { name: 'Check my answer' }).click();
  await page.locator('[role="status"].okText').waitFor({ timeout: 3000 });
  const good = await page.locator('[role="status"].okText').innerText();
  ok(`${L}19`, `${L}: correct answer → positive feedback`, good.includes('Good'), good);
  await noFalseRewards(page, `${L}20`);
  await page.screenshot({ path: path.join(shotDir, `${L}-3-check-right.png`), fullPage: true });

  // 21 to Review; Next disabled at last stage
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.waitForTimeout(120);
  ok(`${L}21`, `${L}: reached Review (4/4)`, (await stageIndicator(page)) === '4 / 4');
  ok(`${L}22`, `${L}: Next disabled at last stage`, await page.getByRole('button', { name: 'Next →' }).isDisabled());
  ok(`${L}23`, `${L}: Review shows key idea + reflection framing`, (await page.locator('.stageCard').innerText()).includes('reflection prompt, not a proof of understanding'));
  await page.screenshot({ path: path.join(shotDir, `${L}-4-review.png`), fullPage: true });
  await assertNoOverflow(page, `${L}24`, `${L} at Review`);
  await noFalseRewards(page, `${L}25`);

  // 26 restart/retry: reload returns to stage 1 with empty answer
  await page.reload({ waitUntil: 'networkidle' });
  ok(`${L}26`, `${L}: restart — reload returns to 1/4 with empty answer`,
    (await stageIndicator(page)) === '1 / 4' && (await page.locator('#answer').count() === 0 || (await page.locator('#answer').inputValue()) === ''));

  // 27 in-app back navigation across all stages keeps app functional and stateful
  while ((await stageIndicator(page)) !== '3 / 4') {
    await page.getByRole('button', { name: 'Next →' }).click();
    await page.waitForTimeout(100);
  }
  await page.locator('#answer').fill(CORRECT);
  await page.getByRole('button', { name: 'Check my answer' }).click();
  await page.locator('[role="status"].okText').waitFor({ timeout: 3000 });
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.waitForTimeout(120);
  await page.getByRole('button', { name: '← Back' }).click();
  await page.waitForTimeout(120);
  ok(`${L}27`, `${L}: Back to Check keeps submitted state (result preserved)`,
    (await stageIndicator(page)) === '3 / 4' && (await page.locator('[role="status"].okText').count()) === 1);
  for (let i = 0; i < 4 && (await stageIndicator(page)) !== '1 / 4'; i++) {
    await page.getByRole('button', { name: '← Back' }).click();
    await page.waitForTimeout(100);
  }
  ok(`${L}27b`, `${L}: Back walks all the way to 1/4`, (await stageIndicator(page)) === '1 / 4');

  // 28 keyboard Enter actually activates Next (activation, not just focusability)
  await page.locator('button', { hasText: 'Next →' }).first().focus();
  const enterBefore = await stageIndicator(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const enterAfter = await stageIndicator(page);
  ok(`${L}28`, `${L}: Enter on focused Next advances the stage`,
    Number(enterAfter[0]) === Number(enterBefore[0]) + 1, `before=${enterBefore} after=${enterAfter}`);

  // 29 keyboard at Check: Tab to textarea, type via keyboard, Tab to submit, Enter
  while ((await stageIndicator(page)) !== '3 / 4') {
    const nextBtn = page.getByRole('button', { name: 'Next →' });
    if (await nextBtn.isDisabled()) break;
    await nextBtn.click();
    await page.waitForTimeout(100);
  }
  const taFocus = await page.locator('#answer').focus().then(() =>
    page.evaluate(() => {
      const el = document.activeElement;
      const cs = getComputedStyle(el);
      return { isAnswer: el?.id === 'answer', fv: el?.matches(':focus-visible'),
        visible: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' };
    }));
  ok(`${L}29`, `${L}: textarea focusable with visible indicator`, taFocus.isAnswer && taFocus.visible, JSON.stringify(taFocus));
  await page.locator('#answer').fill('');
  await page.locator('#answer').focus();
  await page.keyboard.type(WRONG);
  const typed = await page.locator('#answer').inputValue();
  ok(`${L}30`, `${L}: keyboard typing lands in the answer field`, typed === WRONG, `len=${typed.length}`);
  await page.getByRole('button', { name: 'Check my answer' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('[role="status"].retryText').waitFor({ timeout: 3000 });
  const kbResult = await page.locator('[role="status"].retryText').innerText();
  ok(`${L}31`, `${L}: Enter on Check submits via keyboard`, kbResult.includes('Not quite there yet'), kbResult);

  await ctx.close();
}

async function runNarrow(browser) {
  const { ctx, page } = await newPage(browser, 320, 700);
  const L = 'N';
  ok(`${L}01`, 'N 320px: loads with headline', (await page.locator('h1').innerText()).includes('Why does a lamp get dimmer'));
  await assertNoOverflow(page, `${L}02`, 'N 320px initial load');
  for (let i = 1; i <= 4; i++) {
    ok(`${L}0${i + 2}`, `N 320px: stage ${i}/4 renders without overflow`,
      (await stageIndicator(page)) === `${i} / 4`, await stageIndicator(page));
    await assertNoOverflow(page, `${L}0${i + 2}b`, `N 320px stage ${i}`);
    if (i < 4) {
      await page.getByRole('button', { name: 'Next →' }).click();
      await page.waitForTimeout(120);
    }
  }
  await page.screenshot({ path: path.join(shotDir, 'N-4-review.png'), fullPage: true });
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await runJourney(browser, 1280, 'D');
  await runJourney(browser, 375, 'M');
  await runNarrow(browser);
} finally {
  await browser.close();
}

const passed = results.filter((r) => r.pass).length;
const failed = results.length - passed;
fs.writeFileSync(path.join(outDir, `journey-results${process.env.E2E_TAG ? '-' + process.env.E2E_TAG : ''}.json`),
  JSON.stringify({ base: BASE, passed, failed, results }, null, 2));
console.log(`\n${passed}/${results.length} passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
