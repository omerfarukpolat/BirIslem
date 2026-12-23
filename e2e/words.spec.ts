import { expect, test } from '@playwright/test';
import { finish, op, tile } from './helpers';

const rack = '/kelime?harfler=KELMEABR';

test('home offers the two-round game, word practice and a daily word', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Yarışmaya başla' }).click();
  await expect(page.locator('.topbar__title')).toContainText('1/2 · Bir Kelime');
  await expect(page.locator('.word-rack button')).toHaveCount(9);
  await page.goBack();
  await page.getByRole('link', { name: 'Bir Kelime', exact: true }).click();
  await expect(page).toHaveURL(/\/kelime$/);
  await page.goBack();
  await page.getByRole('link', { name: 'Günün kelimesi' }).click();
  await expect(page.locator('.daily-intro')).toBeVisible();
});

test('tile identities survive shuffles, the joker is reusable after undo and the best survives clearing', async ({
  page,
}) => {
  await page.goto(rack);
  const pick = (name: string) => page.locator('.word-rack').getByRole('button', { name, exact: true });
  for (const ch of 'KEL') await pick(ch).first().click();
  await pick('Joker').click();
  await page.getByRole('dialog').getByRole('button', { name: 'İ', exact: true }).click();
  await expect(pick('Joker')).toBeDisabled();
  await page.getByRole('button', { name: 'Geri al' }).click();
  await expect(pick('Joker')).toBeEnabled();
  await page.keyboard.type('ime');
  await expect(page.locator('.word-best')).toContainText('KELİME');
  await page.getByRole('button', { name: 'Karıştır' }).click();
  await expect(page.locator('.word-rack :disabled')).toHaveCount(6);
  await page.getByRole('button', { name: 'Temizle' }).click();
  await page.keyboard.type('bbb');
  await expect(page.locator('.hint')).toContainText('jokeri kullandın');
  await finish(page);
  await expect(page.locator('.word-facts')).toContainText('KELİME');
  await expect(page.locator('.word-solution')).toBeVisible();
  await page.getByRole('button', { name: 'Yeni harfler' }).click();
  await expect(page).toHaveURL(/\/kelime$/);
  await expect(page.locator('.word-rack :enabled')).toHaveCount(9);
});

test('plays a shared competition, adds the scores and starts a fresh competition', async ({ page }) => {
  await page.goto('/yarisma?harfler=TELEFERİ&soru=2-5-6-8-9-45-354&puan=200');
  await expect(page.locator('.word-rack')).toBeVisible();
  await page.keyboard.type('teleferik');
  await expect(page.locator('.word-best')).toContainText('TELEFERİK');
  await finish(page);
  await expect(page.locator('.scorecard__score')).toContainText('125');
  await page.getByRole('button', { name: 'İşlem turuna geç' }).click();
  await expect(page.locator('.topbar__title')).toContainText('2/2 · Bir İşlem');
  await tile(page, 5);
  await op(page, '×');
  await tile(page, 3);
  await op(page, '−');
  await tile(page, 2);
  await expect(page.locator('.challenge-verdict')).toContainText('Toplam 250 / 250 puan');
  await expect(page.locator('.challenge-note')).toContainText('Kazandın');
  await page.getByRole('button', { name: 'Yeni yarışma' }).click();
  await expect(page.locator('.word-rack')).toBeVisible();
  await expect(page).toHaveURL(/\/yarisma$/);
});

test('daily word survives reload, expires once and leaves daily arithmetic available', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T10:00:00Z') });
  await page.goto('/gunun-kelimesi');
  await page.getByRole('button', { name: 'Başla' }).click();
  await expect(page.locator('.board__count')).toBeVisible();
  await page.clock.fastForward(4000);
  await expect(page.locator('.joker')).toBeEnabled();
  const letters = await page.locator('.word-rack button').allTextContents();
  await page.keyboard.type('nar');
  await expect(page.locator('.word-best')).toContainText('NAR');
  await page.reload();
  await expect(page.locator('.word-rack button')).toHaveText(letters);
  await expect(page.locator('.word-best')).toContainText('NAR');
  await page.clock.fastForward(121000);
  await expect(page.locator('.word-facts')).toContainText('NAR');
  await page.reload();
  await expect(page.locator('.word-facts')).toContainText('NAR');
  await page.getByRole('link', { name: 'Günün işlemi' }).click();
  await expect(page.getByRole('button', { name: 'Başla' })).toBeVisible();
});

test('word dictionary and a full round work offline after visiting home', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  await context.setOffline(true);
  await page.goto(rack);
  await expect(page.locator('.word-rack')).toBeVisible();
  await page.keyboard.type('kelime');
  await finish(page);
  await expect(page.locator('.word-facts')).toContainText('KELİME');
});

test('same-device mixed game hands off the same letters before switching to arithmetic', async ({ page }) => {
  await page.goto('/karsilikli');
  await page.getByRole('radio', { name: 'Karışık' }).click();
  await page.getByRole('button', { name: 'Başlat' }).click();
  let letters = '';
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Hazırım' }).click();
    await expect(page.locator('.joker')).toBeEnabled({ timeout: 8000 });
    if (i === 0) letters = await page.locator('.word-rack').innerText();
    else expect(await page.locator('.word-rack').innerText()).toBe(letters);
    await finish(page);
  }
  await expect(page.locator('.summary__solution')).toContainText('En uzun kelime');
  await page.getByRole('button', { name: 'Sonraki tur' }).click();
  await expect(page.locator('.handoff')).toContainText('Bir İşlem');
});

test('rejects nonwords and does not give points for them', async ({ page }) => {
  await page.goto('/kelime?harfler=KELMEABR');
  await expect(page.locator('.word-rack')).toBeVisible();
  await page.keyboard.type('brk');
  await expect(page.locator('.hint')).toContainText('geçerli değil');
  await finish(page);
  await expect(page.locator('.scorecard__score')).toContainText('0');
  await expect(page.locator('.scorecard__verdict')).toHaveText('Geçerli kelime yok');
});
