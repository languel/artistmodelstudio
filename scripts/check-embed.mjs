// Run against a served build with node scripts/check-embed.mjs http://localhost:8374/
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const chrome = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync);
if (!chrome) throw Error('Set CHROME to the path of Chrome or Chromium.');
const browser = await puppeteer.launch({ executablePath: chrome });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(new URL('ams-editor.js', process.argv[2]).href);
  for (const dock of ['top', 'left']) {
    await page.evaluate(async dock => {
      document.body.innerHTML = '<main style="position:fixed;inset:0"></main>';
      const { createEditor } = await import('./ams-editor.js');
      window.editor = await createEditor(document.querySelector('main'), { src: './embed.html', ns: dock, dock });
    }, dock);
    const frame = await (await page.$('iframe')).contentFrame();
    for (const id of ['pcomp', 'modular', 'physics']) {
      const toggle = `[data-guide="tool:${id}"]`;
      await frame.click(toggle);
      const button = await frame.waitForSelector(`[data-guide="${id}"] .wb-phys-row button`, { visible: true });
      if (id === 'physics') await button.click();
      else await frame.click(toggle);
    }
    for (const tool of ['Rope', 'Chain']) {
      await frame.waitForSelector(`button[title^="${tool}:"]`, { visible: true });
    }
    assert.ok(await frame.evaluate(() => {
      const bar = document.querySelector('[data-guide="physics"]').getBoundingClientRect();
      const top = document.querySelector('.wb-topbar').getBoundingClientRect();
      return bar.top >= top.bottom || bar.left >= top.right;
    }), 'Floating tools should clear the drawing toolbar');
    assert.ok(await page.evaluate(async () => (await editor.getDocument()).document.artboard.physics.on));
    await page.evaluate(() => editor.setUI({ tools: false }));
    await frame.waitForSelector('.wb-toolbar-stack', { hidden: true });
    await page.evaluate(() => editor.destroy());
  }
  assert.deepEqual(errors, []);
  console.log('Embedded toolbars passed in both layouts');
} finally {
  await browser.close();
}
