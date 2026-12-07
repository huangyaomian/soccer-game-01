// Take the Golden Boot Derby screenshots.
// Serves entry/game/ from disk through Playwright request interception
// (the sandboxed Chrome has no network and cannot see file:// or localhost),
// loads ?shot=start|play|goal|end, waits for window.__shotReady, and writes
// JPEGs into entry/screenshots/ at 1280x720.
//
//   node tools/shot.mjs            (all four shots)
//   node tools/shot.mjs goal       (one shot)

import { createRequire } from 'node:module';
// playwright-core lives in the shared test install, not in this repo.
const { chromium } = createRequire(import.meta.url)('/tmp/pwtest/node_modules/playwright-core');
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, '..');
const root = join(entry, 'game');
const outDir = join(entry, 'screenshots');

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start' },
  { name: '2-play.jpg', query: '?shot=play' },
  { name: '3-goal.jpg', query: '?shot=goal' },
  { name: '4-end.jpg', query: '?shot=end' },
];

const wanted = process.argv[2];
const jobs = wanted ? SHOTS.filter((s) => s.name.startsWith(wanted)) : SHOTS;
if (jobs.length === 0) {
  console.error(`unknown shot: ${wanted} (want 1, 2, 3 or 4)`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/tmp/pwtest/launch.sh',
  args: ['--no-sandbox', '--disable-gpu'],
});

let failed = 0;
try {
  for (const job of jobs) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const requests = [];
    const errors = [];
    page.on('request', (req) => requests.push(req.url()));
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      const p = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = join(root, p);
      if (existsSync(file) && statSync(file).isFile()) {
        await route.fulfill({
          contentType: MIME[extname(file)] ?? 'application/octet-stream',
          body: readFileSync(file),
        });
      } else {
        await route.abort();
      }
    });

    await page.goto(`http://game.local/${job.query}`, { timeout: 20000 });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    // Let the crowd, confetti and overlays settle for a frame-perfect shot.
    await page.waitForTimeout(600);
    const out = join(outDir, job.name);
    await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
    const bytes = statSync(out).size;
    const state = await page.evaluate(() => ({
      screen: window.__game.screen,
      score: `${window.__game.homeScore}-${window.__game.awayScore}`,
      clock: Math.round(window.__game.clock),
    }));
    const external = requests.filter((u) => !u.startsWith('http://game.local/'));
    console.log(`${job.name}: ${bytes} bytes (${(bytes / 1024).toFixed(1)} KiB), state=${JSON.stringify(state)}, ${requests.length} requests, ${errors.length} page errors`);
    if (external.length > 0) {
      console.log('  !! non-local request seen:', external);
      failed += 1;
    }
    if (errors.length > 0) {
      console.log('  !! errors:', errors);
      failed += 1;
    }
    if (bytes === 0 || bytes >= 262144) {
      console.log('  !! bad screenshot size');
      failed += 1;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? 'SHOTS OK' : `SHOTS FAILED (${failed} problems)`);
process.exit(failed === 0 ? 0 : 1);
