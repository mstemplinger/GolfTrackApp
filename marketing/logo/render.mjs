// SVG -> PNG (2x) über Puppeteer aus marketing/flyer
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
const require = createRequire(new URL('../flyer/package.json', import.meta.url));
const puppeteer = require('puppeteer');
const files = process.argv.slice(2);
const browser = await puppeteer.launch();
const page = await browser.newPage();
for (const f of files) {
  const svg = fs.readFileSync(f, 'utf8');
  const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/);
  await page.setViewport({ width: +w, height: +h, deviceScaleFactor: 2 });
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.screenshot({ path: f.replace(/\.svg$/, '.png'), clip: { x: 0, y: 0, width: +w, height: +h }, omitBackground: true });
}
await browser.close();
