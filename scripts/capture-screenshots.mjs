#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DEFAULT_OUT_DIR =
  'C:\\Users\\Asmit\\.gemini\\antigravity\\scratch\\teamwork_tmp\\1f09d352-79d7-4898-9960-1c33d90f5638\\screenshots';
const OUT_DIR = process.env.SCREENSHOT_DIR || DEFAULT_OUT_DIR;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/') relPath = '/index.html';

      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(rootDir, safePath);

      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }

      if (!fs.existsSync(filePath)) {
        // SPA fallback for extensionless Expo Router paths
        if (!path.extname(safePath)) {
          filePath = path.join(rootDir, 'index.html');
        } else {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function settle(page, ms = 350) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function verifyFontsAndGlyphs(page) {
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const loadedFaces = [];
    for (const face of document.fonts) {
      if (face.status === 'loaded') {
        loadedFaces.push(face.family);
      }
    }

    // Verify Devanagari & Hanzi glyphs render with distinct non-zero metrics
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let devanagariWidth = 0;
    let hanziWidth = 0;
    if (ctx) {
      ctx.font = '16px NotoSansDevanagari, sans-serif';
      devanagariWidth = ctx.measureText('वैशाख पूर्णिमा').width;
      ctx.font = '16px NotoSansSC, sans-serif';
      hanziWidth = ctx.measureText('春节正月').width;
    }

    const bodyText = document.body?.innerText || '';
    const hasDevanagariInDom = /[\u0900-\u097F]/.test(bodyText);
    const hasHanziInDom = /[\u4E00-\u9FFF]/.test(bodyText);

    return {
      loadedFaces: Array.from(new Set(loadedFaces)),
      devanagariWidth,
      hanziWidth,
      hasDevanagariInDom,
      hasHanziInDom,
    };
  });

  if (result.devanagariWidth <= 0 || result.hanziWidth <= 0) {
    throw new Error(
      `Glyph measurement failed: devanagariWidth=${result.devanagariWidth}, hanziWidth=${result.hanziWidth}`,
    );
  }
  if (!result.hasDevanagariInDom || !result.hasHanziInDom) {
    throw new Error(
      `Expected native script glyphs in DOM when Native Script is enabled: hasDevanagari=${result.hasDevanagariInDom}, hasHanzi=${result.hasHanziInDom}`,
    );
  }
  return result;
}

async function openFestivalDayDetail(page) {
  for (let step = 0; step < 6; step += 1) {
    const festivalCell = page.locator('[role="button"][aria-label*="festival"]').first();
    if ((await festivalCell.count()) > 0) {
      await festivalCell.click();
      await page.getByRole('button', { name: 'Close day details' }).waitFor({ state: 'visible' });
      await settle(page, 400);
      return;
    }
    const nextBtn = page.getByRole('button', { name: 'Next month' });
    if ((await nextBtn.count()) > 0) {
      await nextBtn.click();
      await settle(page, 250);
    }
  }
  // Fallback: open currently selected day's details
  await page.getByRole('button', { name: 'Open full day details' }).click();
  await page.getByRole('button', { name: 'Close day details' }).waitFor({ state: 'visible' });
  await settle(page, 400);
}

async function capture(page, fileName) {
  const target = path.join(OUT_DIR, fileName);
  await page.screenshot({ path: target, fullPage: false });
  console.log(`Captured: ${target}`);
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error(
      `Static web export not found at ${DIST_DIR}. Run "npx expo export -p web" first.`,
    );
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Serving ${DIST_DIR} at ${baseUrl}`);

  const consoleErrors = [];
  const pageErrors = [];
  let browser;

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      colorScheme: 'light',
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message || String(err));
    });

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'English calendar' }).waitFor({ state: 'visible' });
    await settle(page, 500);

    // 1. English Light
    await capture(page, '01-english-light.png');

    // 2. Nepali Light
    await page.getByRole('tab', { name: 'Nepali calendar' }).click();
    await settle(page);
    await capture(page, '02-nepali-light.png');

    // 3. Indian Light
    await page.getByRole('tab', { name: 'Indian calendar' }).click();
    await settle(page);
    await capture(page, '03-indian-light.png');

    // 4. Chinese Light
    await page.getByRole('tab', { name: 'Chinese calendar' }).click();
    await settle(page);
    await capture(page, '04-chinese-light.png');

    // 5. DayDetailSheet Light (open on a festival/date, then close)
    await page.getByRole('tab', { name: 'English calendar' }).click();
    await settle(page, 250);
    await openFestivalDayDetail(page);
    await capture(page, '05-day-detail-light.png');
    await page.getByRole('button', { name: 'Close day details' }).click();
    await settle(page, 300);

    // 6. Convert tab Light
    await page.getByRole('tab', { name: /Convert/i }).click();
    await settle(page);
    await capture(page, '06-convert-light.png');

    // 7. Events tab Light
    await page.getByRole('tab', { name: /Events/i }).click();
    await settle(page);
    await capture(page, '07-events-light.png');

    // 8. Settings tab Light
    await page.getByRole('tab', { name: /Settings/i }).click();
    await settle(page);
    await capture(page, '08-settings-light.png');

    // 9. Enable Native Script + Dark Theme in Settings
    const nativeSwitch = page.locator('[aria-label="Native Script Labels"]').first();
    await nativeSwitch.scrollIntoViewIfNeeded();
    const isChecked = await nativeSwitch.evaluate((el) => {
      if (el instanceof HTMLInputElement) return el.checked;
      return el.getAttribute('aria-checked') === 'true';
    });
    if (!isChecked) {
      await nativeSwitch.click();
      await settle(page, 250);
    }

    const darkBtn = page.getByRole('button', { name: 'Dark', exact: true });
    await darkBtn.scrollIntoViewIfNeeded();
    await darkBtn.click();
    await settle(page, 400);
    await capture(page, '09-settings-dark-native.png');

    // 10. Nepali Dark + Native
    await page.getByRole('tab', { name: /Calendars/i }).click();
    await settle(page, 300);
    await page.getByRole('tab', { name: 'Nepali calendar' }).click();
    await settle(page, 350);
    await capture(page, '10-nepali-dark-native.png');

    // 11. Chinese Dark + Native
    await page.getByRole('tab', { name: 'Chinese calendar' }).click();
    await settle(page, 350);
    await capture(page, '11-chinese-dark-native.png');

    // 12. DayDetailSheet Dark + Native (and verify Devanagari & Hanzi glyph rendering)
    await openFestivalDayDetail(page);
    const glyphCheck = await verifyFontsAndGlyphs(page);
    console.log('Glyph & font verification:', JSON.stringify(glyphCheck));
    await capture(page, '12-day-detail-dark-native.png');

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `Runtime errors detected:\nconsole.error: ${JSON.stringify(consoleErrors)}\npageerror: ${JSON.stringify(pageErrors)}`,
      );
    }

    console.log('All 12 screenshots captured with 0 console/page errors.');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
