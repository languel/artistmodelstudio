// Generate the two tours' local Scribe clips with the same runtime used for authored lessons.
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const out = 'public/learn-voice';
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--enable-unsafe-webgpu']
});
try {
  const page = await browser.newPage();
  await page.goto(process.env.AMS_STUDIO_URL || 'http://127.0.0.1:3187/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.ams?.learn);
  const keys = [];
  for (const id of ['flight', 'teach-tour']) {
    const wt = await page.evaluate((id) => ams.learn({ action: 'get', id }), id);
    for (const [i, step] of wt.steps.entries()) {
      const cached = await page.evaluate(
        async (text) => (await import('/src/workbench/learn/voice.js')).lineKey(text),
        step.say
      );
      if (existsSync(out + '/' + cached + '.mp3')) {
        keys.push(cached);
        continue;
      }
      const { audio, key } = await page.evaluate(async (text) => {
        const { renderLine, lineKey } = await import('/src/workbench/learn/voice.js');
        const blob = new Blob([await renderLine(text)]);
        return {
          audio: await new Promise((resolve) => {
            const f = new FileReader();
            f.onload = () => resolve(f.result.split(',')[1]);
            f.readAsDataURL(blob);
          }),
          key: lineKey(text)
        };
      }, step.say);
      execFileSync(
        'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-i',
          'pipe:0',
          '-af',
          'loudnorm=I=-17:TP=-2:LRA=9',
          '-ar',
          '24000',
          '-b:a',
          '80k',
          out + '/' + key + '.mp3'
        ],
        { input: Buffer.from(audio, 'base64') }
      );
      console.log(id, i + 1, key);
      keys.push(key);
    }
  }
  writeFileSync('src/workbench/learn/voiceClips.json', JSON.stringify(keys, null, 2) + '\n');
} finally {
  await browser.close();
}
