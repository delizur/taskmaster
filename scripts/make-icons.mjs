// Makes the installable app's PNG icons in public/icons/ from the logo's sticky note
// (design/logo/taskmaster-icon.svg). Run again if the logo changes: node scripts/make-icons.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const source = readFileSync('design/logo/taskmaster-icon.svg', 'utf8');
// the note itself, without the dark square around it or the file's metadata
const note = source.match(/<g transform="[^"]*">([\s\S]*?)<\/g>/)[1];

/** The note on the dark square: rounded corners for most icons, edge to edge where the device rounds them. */
function icon({ rounded, scale }) {
  const square = rounded
    ? '<rect width="512" height="512" rx="112" fill="#1C1917"/>'
    : '<rect width="512" height="512" fill="#1C1917"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${square}<g transform="translate(256 256) scale(${scale}) translate(-80 -80)">${note}</g></svg>`;
}

const ICONS = [
  // browsers and desktop: as in the logo
  { file: 'icon-192.png', size: 192, rounded: true, scale: 2.6 },
  { file: 'icon-512.png', size: 512, rounded: true, scale: 2.6 },
  // Android cuts these to its own shape (circle, squircle…): the note stays inside the middle 80%
  { file: 'maskable-512.png', size: 512, rounded: false, scale: 2.1 },
  // iPhone home screen: iOS rounds the corners itself
  { file: 'apple-touch-icon.png', size: 180, rounded: false, scale: 2.4 },
];

mkdirSync('public/icons', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, ...look } of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${icon(look)}`,
  );
  await page.screenshot({ path: `public/icons/${file}`, omitBackground: true });
  console.log(`public/icons/${file}`);
}
await browser.close();
