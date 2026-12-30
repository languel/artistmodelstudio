// Verify the two built-in tours without network access to model providers.
import { strict as assert } from 'node:assert';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const base = new URL(process.env.AMS_STUDIO_URL || 'http://127.0.0.1:3187/');
const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME ||
    [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium'
    ].find(existsSync),
  args: ['--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage();
  const errors = [],
    clips = new Set(),
    models = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.pathname.includes('/learn-voice/')) clips.add(url.pathname);
    if (url.hostname === 'huggingface.co') models.push(url.pathname);
    if (url.protocol.startsWith('http') && url.origin !== base.origin) void r.abort();
    else void r.continue();
  });
  await page.goto(new URL('?test=voices', base).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.ams?.learn);
  const act = (action, args = {}) => page.evaluate((a) => ams.learn(a), { action, ...args });
  const audioState = (state) =>
    page.waitForFunction((state) => ams.app.walkthroughs.reader.ctx?.state === state, { timeout: 5000 }, state);
  for (const id of ['flight', 'teach-tour']) {
    const info = await act('start', { id, manual: true, mode: 'show', pace: 0.5 });
    for (let step = 1; step <= info.steps; step++) {
      if (step > 1) assert.equal((await act('next')).step, step);
      if (step === 1) await page.select('[data-lesson-voice]', 'scribe');
      await page.waitForFunction(() => ams.app.walkthroughs.run.voiceStatus === 'Scribe', { timeout: 5000 });
      await audioState('running');
      if (step === 1) {
        await act('pause');
        await audioState('suspended');
        await act('resume');
        await audioState('running');
      }
    }
    await page.select('[data-lesson-voice]', 'off');
    assert.equal(await page.evaluate(() => !!ams.app.walkthroughs.run.speaking), false);
    assert.equal((await act('next')).status, 'finished');
    await act('restore');
    console.log(id, info.steps, 'clips played');
  }
  // A browser with only an online voice must stay silent, even on explicit System selection.
  await page.evaluate(() => {
    window.onlineCalls = 0;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ name: 'Online English', lang: 'en-US', localService: false }],
        speak: () => {
          window.onlineCalls++;
        },
        cancel: () => {}
      }
    });
  });
  await act('start', { id: 'flight', manual: true, mode: 'show', pace: 1 });
  await page.select('[data-lesson-voice]', 'system');
  assert.deepEqual(await page.evaluate(() => [window.onlineCalls, !!ams.app.walkthroughs.run.speaking]), [0, false]);
  await act('stop');
  await act('restore');
  assert.equal(clips.size, 25);
  assert.deepEqual(models, []);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
